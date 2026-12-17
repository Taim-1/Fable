import type { GameViewer } from "./seat";
import {
  ROOM_PROTOCOL_VERSION,
  RoomViewReplica,
  parseRoomMessage,
  serializeRoomMessage,
  type RoomHostMessage,
  type RoomIntentMessage,
} from "./room-protocol";

const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export type RoomClientSubmitFailure =
  | "awaiting-snapshot"
  | "seat-not-assigned"
  | "intent-pending"
  | "send-failed";

export type RoomClientSubmitResult =
  | {
    readonly ok: true;
    readonly messageId: string;
    readonly sequence: number;
    readonly baseRevision: number;
  }
  | { readonly ok: false; readonly reason: RoomClientSubmitFailure };

export type RoomClientReceiveStatus =
  | "snapshot-applied"
  | "update-applied"
  | "duplicate"
  | "stale"
  | "gap-resync-sent"
  | "gap-resync-failed"
  | "awaiting-snapshot"
  | "receipt-accepted"
  | "receipt-duplicate"
  | "receipt-rejected"
  | "receipt-rejected-resync-failed"
  | "ignored"
  | "invalid-message";

interface PendingIntent<TAction> {
  readonly message: RoomIntentMessage<TAction>;
  readonly serialized: string;
}

/**
 * Client-side protocol session for one authenticated room connection.
 *
 * The supplied send callback is normally connected to a future native LAN
 * channel. This class owns protocol sequencing and the viewer-scoped replica;
 * it does not open sockets or authenticate the connection itself.
 */
export class RoomClientSession<TAction, TView> {
  private readonly replica: RoomViewReplica<TView>;
  private readonly assignedSeatIds: ReadonlySet<string>;
  private nextSequence = 1;
  private nextMessageNumber = 0;
  private nextResyncNumber = 0;
  private pendingIntent: PendingIntent<TAction> | null = null;

  constructor(
    readonly roomId: string,
    readonly connectionId: string,
    seatIds: readonly string[],
    private readonly send: (serialized: string) => void,
  ) {
    if (!IDENTIFIER_PATTERN.test(roomId) || !IDENTIFIER_PATTERN.test(connectionId)) {
      throw new TypeError("Valid room and connection identifiers are required.");
    }
    if (
      !Array.isArray(seatIds) ||
      seatIds.length === 0 ||
      !seatIds.every(seatId => IDENTIFIER_PATTERN.test(seatId)) ||
      new Set(seatIds).size !== seatIds.length
    ) {
      throw new TypeError("A client must be assigned one or more unique seat ids.");
    }
    if (typeof send !== "function") throw new TypeError("A room message sender is required.");

    this.replica = new RoomViewReplica<TView>(roomId);
    this.assignedSeatIds = new Set(seatIds);
  }

  get revision(): number | null {
    return this.replica.revision;
  }

  get view(): TView | null {
    return this.replica.getView();
  }

  get hasPendingIntent(): boolean {
    return this.pendingIntent !== null;
  }

  get sequence(): number {
    return this.nextSequence;
  }

  /** Submit one seat-scoped intent against the latest known host revision. */
  submit(seatId: string, action: TAction): RoomClientSubmitResult {
    if (!this.assignedSeatIds.has(seatId)) {
      return { ok: false, reason: "seat-not-assigned" };
    }
    if (this.pendingIntent) return { ok: false, reason: "intent-pending" };

    const baseRevision = this.replica.revision;
    if (baseRevision === null || this.replica.isAwaitingSnapshot) {
      return { ok: false, reason: "awaiting-snapshot" };
    }

    this.nextMessageNumber += 1;
    const message: RoomIntentMessage<TAction> = {
      type: "intent",
      protocolVersion: ROOM_PROTOCOL_VERSION,
      roomId: this.roomId,
      connectionId: this.connectionId,
      messageId: "client-" + this.nextMessageNumber.toString(36),
      sequence: this.nextSequence,
      baseRevision,
      seatId,
      action,
    };

    const serialized = serializeRoomMessage<TAction, TView>(message);
    if (!serialized.ok) return { ok: false, reason: "send-failed" };

    this.pendingIntent = { message, serialized: serialized.value };
    try {
      this.send(serialized.value);
    } catch {
      // Keep the exact message so a retry is idempotent if the host received it.
      return { ok: false, reason: "send-failed" };
    }

    return {
      ok: true,
      messageId: message.messageId,
      sequence: message.sequence,
      baseRevision,
    };
  }

  /** Retransmit the exact pending bytes; the host will identify duplicates safely. */
  resendPending(): boolean {
    if (!this.pendingIntent) return false;
    try {
      this.send(this.pendingIntent.serialized);
      return true;
    } catch {
      return false;
    }
  }

  /** Request a full viewer-scoped snapshot, for example after a failed resync send. */
  requestSnapshot(): boolean {
    this.nextResyncNumber += 1;
    const message = {
      type: "resync-request" as const,
      protocolVersion: ROOM_PROTOCOL_VERSION,
      roomId: this.roomId,
      connectionId: this.connectionId,
      messageId: "resync-" + this.nextResyncNumber.toString(36),
      lastRevision: this.replica.revision ?? 0,
    };
    const serialized = serializeRoomMessage<TAction, TView>(message);
    if (!serialized.ok) return false;
    try {
      this.send(serialized.value);
      return true;
    } catch {
      return false;
    }
  }

  receive(serialized: string): RoomClientReceiveStatus {
    const parsed = parseRoomMessage<TAction, TView>(serialized);
    if (!parsed.ok || parsed.value.roomId !== this.roomId) return "invalid-message";

    const message = parsed.value;
    if (message.type === "snapshot" || message.type === "update") {
      const decision = this.replica.apply(message);
      switch (decision.status) {
        case "applied":
          return message.type === "snapshot" ? "snapshot-applied" : "update-applied";
        case "duplicate":
          return "duplicate";
        case "stale":
          return "stale";
        case "gap":
          return this.requestSnapshot() ? "gap-resync-sent" : "gap-resync-failed";
        case "awaiting-snapshot":
          return "awaiting-snapshot";
        default:
          return "invalid-message";
      }
    }

    if (message.type !== "intent-receipt" || message.connectionId !== this.connectionId) {
      return "ignored";
    }
    if (!this.pendingIntent || this.pendingIntent.message.messageId !== message.messageId) {
      return "ignored";
    }

    this.pendingIntent = null;
    if (message.status === "accepted" || message.status === "duplicate") {
      this.nextSequence += 1;
      return message.status === "accepted" ? "receipt-accepted" : "receipt-duplicate";
    }

    return this.requestSnapshot()
      ? "receipt-rejected"
      : "receipt-rejected-resync-failed";
  }
}
