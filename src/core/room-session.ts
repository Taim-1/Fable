import type { EngineResult } from "./game-engine";
import { cloneGameValue } from "./game-engine";
import type { GameTransport } from "./game-transport";
import type { GameViewer } from "./seat";
import {
  ROOM_PROTOCOL_VERSION,
  RoomIntentSequencer,
  parseRoomMessage,
  serializeRoomMessage,
  type RoomHostMessage,
  type RoomIntentMessage,
  type RoomSnapshotMessage,
  type RoomUpdateMessage,
} from "./room-protocol";

const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export type RoomPeerRegistrationFailure =
  | "invalid-identity"
  | "invalid-viewer"
  | "not-authorized"
  | "connection-exists"
  | "connection-limit"
  | "send-failed";

export type RoomPeerRegistrationResult =
  | { readonly ok: true; readonly revision: number }
  | { readonly ok: false; readonly reason: RoomPeerRegistrationFailure };

export type RoomHostReceiveStatus =
  | "snapshot-sent"
  | "accepted"
  | "duplicate"
  | "rejected"
  | "invalid-message"
  | "not-connected";

export interface RoomHostReceiveResult {
  readonly status: RoomHostReceiveStatus;
  readonly revision: number;
}

interface Peer<TViewer extends GameViewer> {
  readonly connectionId: string;
  readonly deviceId: string;
  readonly seatIds: readonly string[];
  viewer: TViewer;
  send: (serialized: string) => void;
  active: boolean;
  lastSentRevision: number;
}

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER_PATTERN.test(value);
}

function sameSeatBinding(a: GameViewer, b: GameViewer): boolean {
  if (a.deviceId !== b.deviceId || a.seatIds.length !== b.seatIds.length) return false;
  const left = [...a.seatIds].sort();
  const right = [...b.seatIds].sort();
  return left.every((seatId, index) => seatId === right[index]);
}

/**
 * Host-side protocol coordinator over an authoritative GameTransport.
 *
 * Pairing/authentication happens outside this class. Only call connectPeer after
 * a native adapter has authenticated the connection and assigned its viewer.
 * The wrapped GameTransport must resolve seats across the whole room, preserve
 * one authoritative state, and return a distinct viewer-safe projection.
 *
 * This class does not open sockets or discover devices. It serializes messages
 * for a future Android NSD / iOS Bonjour channel adapter.
 */
export class RoomHostSession<TAction, TViewer extends GameViewer, TView> {
  private readonly peers = new Map<string, Peer<TViewer>>();
  private readonly sequencer: RoomIntentSequencer;
  private readonly unsubscribe: () => void;
  private nextMessageNumber = 0;
  private disposed = false;

  constructor(
    readonly roomId: string,
    private readonly transport: GameTransport<TAction, TViewer, TView>,
    private readonly now: () => number = Date.now,
    private readonly maxConnections = 128,
  ) {
    if (!isIdentifier(roomId)) throw new TypeError("A valid room id is required.");
    if (!Number.isSafeInteger(maxConnections) || maxConnections < 1 || maxConnections > 4096) {
      throw new RangeError("The room connection limit must be between 1 and 4096.");
    }

    this.sequencer = new RoomIntentSequencer(maxConnections);
    this.unsubscribe = transport.subscribe(revision => this.publishRevision(revision));
  }

  get revision(): number {
    return this.transport.revision;
  }

  get connectionCount(): number {
    return this.peers.size;
  }

  get activeConnectionCount(): number {
    return [...this.peers.values()].filter(peer => peer.active).length;
  }

  /**
   * Register a peer only after its connection is authenticated and room seats
   * are assigned by the host. A fresh viewer-scoped snapshot is sent immediately.
   */
  connectPeer(
    connectionId: string,
    viewer: TViewer,
    send: (serialized: string) => void,
  ): RoomPeerRegistrationResult {
    if (this.disposed) return { ok: false, reason: "connection-exists" };
    if (!isIdentifier(connectionId) || typeof send !== "function") {
      return { ok: false, reason: "invalid-identity" };
    }
    if (this.peers.has(connectionId)) {
      return { ok: false, reason: "connection-exists" };
    }
    if (this.peers.size >= this.maxConnections) {
      return { ok: false, reason: "connection-limit" };
    }

    const clonedViewer = this.validateAndCloneViewer(viewer);
    if (!clonedViewer) return { ok: false, reason: "invalid-viewer" };

    const peer: Peer<TViewer> = {
      connectionId,
      deviceId: clonedViewer.deviceId,
      seatIds: [...clonedViewer.seatIds],
      viewer: clonedViewer,
      send,
      active: true,
      lastSentRevision: -1,
    };

    if (!this.sendSnapshot(peer)) {
      return { ok: false, reason: "send-failed" };
    }
    this.peers.set(connectionId, peer);
    return { ok: true, revision: peer.lastSentRevision };
  }

  /** Retain replay state while a temporarily disconnected peer is offline. */
  disconnectPeer(connectionId: string): boolean {
    const peer = this.peers.get(connectionId);
    if (!peer || !peer.active) return false;
    peer.active = false;
    return true;
  }

  reconnectPeer(
    connectionId: string,
    viewer: TViewer,
    send: (serialized: string) => void,
  ): RoomPeerRegistrationResult {
    const peer = this.peers.get(connectionId);
    if (!peer || peer.active) return { ok: false, reason: "invalid-identity" };
    if (typeof send !== "function") return { ok: false, reason: "invalid-identity" };

    const clonedViewer = this.validateAndCloneViewer(viewer);
    if (!clonedViewer) return { ok: false, reason: "invalid-viewer" };
    if (!sameSeatBinding(peer.viewer, clonedViewer)) {
      return { ok: false, reason: "not-authorized" };
    }

    peer.viewer = clonedViewer;
    peer.send = send;
    peer.active = true;
    if (!this.sendSnapshot(peer)) {
      peer.active = false;
      return { ok: false, reason: "send-failed" };
    }
    return { ok: true, revision: peer.lastSentRevision };
  }

  /** Change only the active private seat within the device's assigned seats. */
  updatePeerViewer(connectionId: string, viewer: TViewer): RoomPeerRegistrationResult {
    const peer = this.peers.get(connectionId);
    if (!peer || !peer.active) return { ok: false, reason: "invalid-identity" };

    const clonedViewer = this.validateAndCloneViewer(viewer);
    if (!clonedViewer) return { ok: false, reason: "invalid-viewer" };
    if (!sameSeatBinding(peer.viewer, clonedViewer)) {
      return { ok: false, reason: "not-authorized" };
    }

    peer.viewer = clonedViewer;
    if (!this.sendSnapshot(peer)) return { ok: false, reason: "send-failed" };
    return { ok: true, revision: peer.lastSentRevision };
  }

  /** Revoke room membership and clear the connection's replay sequence. */
  removePeer(connectionId: string): boolean {
    const removed = this.peers.delete(connectionId);
    if (removed) this.sequencer.release(connectionId);
    return removed;
  }

  receive(connectionId: string, serialized: string): RoomHostReceiveResult {
    const peer = this.peers.get(connectionId);
    if (!peer || !peer.active || this.disposed) {
      return { status: "not-connected", revision: this.transport.revision };
    }

    const parsed = parseRoomMessage<TAction, TView>(serialized);
    if (!parsed.ok) {
      return { status: "invalid-message", revision: this.transport.revision };
    }

    const message = parsed.value;
    if (message.roomId !== this.roomId) {
      return { status: "invalid-message", revision: this.transport.revision };
    }

    if (message.type === "resync-request") {
      if (message.connectionId !== connectionId) {
        return { status: "invalid-message", revision: this.transport.revision };
      }
      const sent = this.sendSnapshot(peer);
      return {
        status: sent ? "snapshot-sent" : "not-connected",
        revision: this.transport.revision,
      };
    }

    if (message.type !== "intent" || message.connectionId !== connectionId) {
      return { status: "invalid-message", revision: this.transport.revision };
    }

    const intent = message as RoomIntentMessage<TAction>;
    const decision = this.sequencer.process(
      intent,
      this.transport.revision,
      acceptedIntent => this.applyIntent(peer, acceptedIntent),
    );

    const receiptStatus: "accepted" | "duplicate" | "rejected" = decision.status === "accepted"
      ? "accepted"
      : decision.status === "duplicate"
        ? "duplicate"
        : "rejected";

    const receipt = {
      type: "intent-receipt" as const,
      protocolVersion: ROOM_PROTOCOL_VERSION,
      roomId: this.roomId,
      connectionId,
      messageId: intent.messageId,
      status: receiptStatus,
      revision: this.transport.revision,
      ...(receiptStatus === "rejected" ? { reason: decision.status } : {}),
    };
    this.sendMessage(peer, receipt);

    return {
      status: decision.status === "accepted"
        ? "accepted"
        : decision.status === "duplicate"
          ? "duplicate"
          : "rejected",
      revision: this.transport.revision,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribe();
    for (const connectionId of this.peers.keys()) this.sequencer.release(connectionId);
    this.peers.clear();
  }

  private validateAndCloneViewer(viewer: TViewer): TViewer | null {
    if (
      !viewer ||
      !isIdentifier(viewer.deviceId) ||
      !Array.isArray(viewer.seatIds) ||
      viewer.seatIds.length === 0 ||
      !viewer.seatIds.every(isIdentifier) ||
      new Set(viewer.seatIds).size !== viewer.seatIds.length ||
      (viewer.activeSeatId !== undefined && !viewer.seatIds.includes(viewer.activeSeatId))
    ) {
      return null;
    }

    for (const seatId of viewer.seatIds) {
      const seat = this.transport.getSeat(seatId);
      if (!seat || seat.deviceId !== viewer.deviceId) return null;
    }

    const projection = this.transport.getView(viewer);
    if (!projection.ok) return null;

    const cloned = cloneGameValue(viewer);
    return cloned.ok ? cloned.value : null;
  }

  private applyIntent(
    peer: Peer<TViewer>,
    intent: RoomIntentMessage<TAction>,
  ): { readonly accepted: boolean; readonly revision: number } {
    if (!peer.active || !peer.seatIds.includes(intent.seatId)) {
      return { accepted: false, revision: this.transport.revision };
    }

    const seat = this.transport.getSeat(intent.seatId);
    if (!seat || seat.deviceId !== peer.deviceId) {
      return { accepted: false, revision: this.transport.revision };
    }

    let timestamp: number;
    try {
      timestamp = this.now();
    } catch {
      return { accepted: false, revision: this.transport.revision };
    }
    if (!Number.isFinite(timestamp) || timestamp < 0) {
      return { accepted: false, revision: this.transport.revision };
    }

    const result = this.transport.dispatch(intent.seatId, intent.action, timestamp);
    return { accepted: result.ok, revision: this.transport.revision };
  }

  private publishRevision(revision: number): void {
    if (this.disposed || !Number.isSafeInteger(revision) || revision < 0) return;

    for (const peer of this.peers.values()) {
      if (!peer.active || revision <= peer.lastSentRevision) continue;
      const projection = this.transport.getView(peer.viewer);
      if (!projection.ok) {
        peer.active = false;
        continue;
      }

      const message: RoomUpdateMessage<TView> = {
        type: "update",
        protocolVersion: ROOM_PROTOCOL_VERSION,
        roomId: this.roomId,
        messageId: this.nextMessageId(),
        revision,
        view: projection.value,
      };
      this.sendMessage(peer, message);
      if (peer.active) peer.lastSentRevision = revision;
    }
  }

  private sendSnapshot(peer: Peer<TViewer>): boolean {
    const projection: EngineResult<TView> = this.transport.getView(peer.viewer);
    if (!projection.ok) {
      peer.active = false;
      return false;
    }

    const message: RoomSnapshotMessage<TView> = {
      type: "snapshot",
      protocolVersion: ROOM_PROTOCOL_VERSION,
      roomId: this.roomId,
      messageId: this.nextMessageId(),
      revision: this.transport.revision,
      view: projection.value,
    };
    const sent = this.sendMessage(peer, message);
    if (sent) peer.lastSentRevision = message.revision;
    return sent;
  }

  private sendMessage(peer: Peer<TViewer>, message: RoomHostMessage<TView>): boolean {
    const serialized = serializeRoomMessage<TAction, TView>(message);
    if (!serialized.ok) {
      peer.active = false;
      return false;
    }

    try {
      peer.send(serialized.value);
      return true;
    } catch {
      peer.active = false;
      return false;
    }
  }

  private nextMessageId(): string {
    this.nextMessageNumber += 1;
    return "host-" + this.nextMessageNumber.toString(36);
  }
}
