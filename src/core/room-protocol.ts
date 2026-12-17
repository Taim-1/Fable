import { cloneGameValue, serializeGameState } from "./game-engine";

export const ROOM_PROTOCOL_VERSION = 1 as const;
export const MAX_ROOM_MESSAGE_BYTES = 64 * 1024;

const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export interface RoomIntentMessage<TAction> {
  readonly type: "intent";
  readonly protocolVersion: typeof ROOM_PROTOCOL_VERSION;
  readonly roomId: string;
  readonly connectionId: string;
  readonly messageId: string;
  /** Monotonically increasing per connection, starting at one. */
  readonly sequence: number;
  /** The authoritative host revision this action was based on. */
  readonly baseRevision: number;
  readonly seatId: string;
  readonly action: TAction;
}

export interface RoomResyncRequestMessage {
  readonly type: "resync-request";
  readonly protocolVersion: typeof ROOM_PROTOCOL_VERSION;
  readonly roomId: string;
  readonly connectionId: string;
  readonly messageId: string;
  readonly lastRevision: number;
}

/**
 * A snapshot or update contains a viewer-scoped projection only.
 * Never place the authoritative engine state or all players' private data here.
 */
export interface RoomSnapshotMessage<TView> {
  readonly type: "snapshot";
  readonly protocolVersion: typeof ROOM_PROTOCOL_VERSION;
  readonly roomId: string;
  readonly messageId: string;
  readonly revision: number;
  readonly view: TView;
}

export interface RoomUpdateMessage<TView> {
  readonly type: "update";
  readonly protocolVersion: typeof ROOM_PROTOCOL_VERSION;
  readonly roomId: string;
  readonly messageId: string;
  readonly revision: number;
  readonly view: TView;
}

export interface RoomIntentReceiptMessage {
  readonly type: "intent-receipt";
  readonly protocolVersion: typeof ROOM_PROTOCOL_VERSION;
  readonly roomId: string;
  readonly connectionId: string;
  /** Correlates with the client's original intent message. */
  readonly messageId: string;
  readonly status: "accepted" | "duplicate" | "rejected";
  readonly revision: number;
  readonly reason?: string;
}

export type RoomClientMessage<TAction> =
  | RoomIntentMessage<TAction>
  | RoomResyncRequestMessage;

export type RoomHostMessage<TView> =
  | RoomSnapshotMessage<TView>
  | RoomUpdateMessage<TView>
  | RoomIntentReceiptMessage;

export type RoomWireMessage<TAction, TView> =
  | RoomClientMessage<TAction>
  | RoomHostMessage<TView>;

export type RoomProtocolErrorCode =
  | "invalid-message"
  | "unsupported-version"
  | "message-too-large"
  | "serialization-failed";

export type RoomProtocolResult<T> =
  | { readonly ok: true; readonly value: T }
  | {
    readonly ok: false;
    readonly error: {
      readonly code: RoomProtocolErrorCode;
      readonly message: string;
    };
  };

function fail<T>(code: RoomProtocolErrorCode, message: string): RoomProtocolResult<T> {
  return { ok: false, error: { code, message } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasExactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
): boolean {
  const keys = Object.keys(value);
  return required.every(key => Object.prototype.hasOwnProperty.call(value, key)) &&
    keys.every(key => required.includes(key) || optional.includes(key));
}

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER_PATTERN.test(value);
}

function isRevision(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function isPositiveSequence(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) > 0;
}

function isJsonPayload(value: unknown): boolean {
  return serializeGameState(value).ok;
}

function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

/** Validate an already parsed, untrusted wire value without trusting its TypeScript type. */
export function validateRoomMessage<TAction = unknown, TView = unknown>(
  value: unknown,
): RoomProtocolResult<RoomWireMessage<TAction, TView>> {
  if (!isRecord(value)) return fail("invalid-message", "A room message must be a plain object.");

  if (!Number.isSafeInteger(value.protocolVersion)) {
    return fail("invalid-message", "The room protocol version is missing or invalid.");
  }
  if (value.protocolVersion !== ROOM_PROTOCOL_VERSION) {
    return fail("unsupported-version", "The room protocol version is not supported.");
  }
  if (!isIdentifier(value.roomId) || !isIdentifier(value.messageId)) {
    return fail("invalid-message", "The room and message identifiers are invalid.");
  }

  switch (value.type) {
    case "intent":
      if (!hasExactKeys(value, [
        "type", "protocolVersion", "roomId", "connectionId", "messageId",
        "sequence", "baseRevision", "seatId", "action",
      ]) || !isIdentifier(value.connectionId) || !isIdentifier(value.seatId) ||
        !isPositiveSequence(value.sequence) || !isRevision(value.baseRevision) ||
        !isRecord(value.action) || !isJsonPayload(value.action)) {
        return fail("invalid-message", "The room intent is malformed.");
      }
      break;

    case "resync-request":
      if (!hasExactKeys(value, [
        "type", "protocolVersion", "roomId", "connectionId", "messageId", "lastRevision",
      ]) || !isIdentifier(value.connectionId) || !isRevision(value.lastRevision)) {
        return fail("invalid-message", "The resynchronization request is malformed.");
      }
      break;

    case "snapshot":
    case "update":
      if (!hasExactKeys(value, [
        "type", "protocolVersion", "roomId", "messageId", "revision", "view",
      ]) || !isRevision(value.revision) || !isRecord(value.view) || !isJsonPayload(value.view)) {
        return fail("invalid-message", "The room view update is malformed.");
      }
      break;

    case "intent-receipt":
      if (!hasExactKeys(value, [
        "type", "protocolVersion", "roomId", "connectionId", "messageId", "status", "revision",
      ], ["reason"]) || !isIdentifier(value.connectionId) ||
        !["accepted", "duplicate", "rejected"].includes(String(value.status)) ||
        !isRevision(value.revision) ||
        (value.reason !== undefined &&
          (typeof value.reason !== "string" || value.reason.length > 128))) {
        return fail("invalid-message", "The intent receipt is malformed.");
      }
      break;

    default:
      return fail("invalid-message", "The room message type is not recognized.");
  }

  return { ok: true, value: value as unknown as RoomWireMessage<TAction, TView> };
}

/** Encode a validated message and enforce the same byte limit used by both platforms. */
export function serializeRoomMessage<TAction, TView>(
  message: RoomWireMessage<TAction, TView>,
): RoomProtocolResult<string> {
  const validation = validateRoomMessage<TAction, TView>(message);
  if (!validation.ok) return validation;

  try {
    const serialized = JSON.stringify(validation.value);
    if (typeof serialized !== "string") {
      return fail("serialization-failed", "The room message could not be serialized.");
    }
    if (utf8ByteLength(serialized) > MAX_ROOM_MESSAGE_BYTES) {
      return fail("message-too-large", "The room message exceeds the configured size limit.");
    }
    return { ok: true, value: serialized };
  } catch {
    return fail("serialization-failed", "The room message could not be serialized.");
  }
}

/** Decode untrusted network text, enforcing size before parsing and schema validation after parsing. */
export function parseRoomMessage<TAction = unknown, TView = unknown>(
  serialized: string,
): RoomProtocolResult<RoomWireMessage<TAction, TView>> {
  if (typeof serialized !== "string") {
    return fail("invalid-message", "A room message must be encoded as text.");
  }
  if (utf8ByteLength(serialized) > MAX_ROOM_MESSAGE_BYTES) {
    return fail("message-too-large", "The room message exceeds the configured size limit.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    return fail("invalid-message", "The room message contains malformed JSON.");
  }
  return validateRoomMessage<TAction, TView>(parsed);
}

export type IntentDecisionStatus =
  | "accepted"
  | "duplicate"
  | "replay"
  | "out-of-order"
  | "stale-revision"
  | "rejected"
  | "invalid-message"
  | "invalid-commit"
  | "connection-limit";

export interface IntentDecision {
  readonly status: IntentDecisionStatus;
  readonly revision: number;
}

export interface IntentApplyResult {
  readonly accepted: boolean;
  /** New authoritative revision after a successful dispatch. */
  readonly revision: number;
}

/**
 * Host-side replay and ordering guard. Instantiate one per room.
 *
 * The host must bind connectionId to an authenticated, paired socket and must
 * still authorize seatId through GameTransport before accepting the action.
 * The apply callback must be synchronous so checking, dispatching and recording
 * the sequence are atomic within the host's event loop.
 */
export class RoomIntentSequencer {
  private readonly cursors = new Map<string, { sequence: number; messageId: string }>();

  constructor(private readonly maxConnections = 128) {
    if (!Number.isSafeInteger(maxConnections) || maxConnections < 1 || maxConnections > 4096) {
      throw new RangeError("The room connection limit must be between 1 and 4096.");
    }
  }

  process<TAction>(
    intent: RoomIntentMessage<TAction>,
    currentRevision: number,
    apply: (intent: RoomIntentMessage<TAction>) => IntentApplyResult,
  ): IntentDecision {
    const validation = validateRoomMessage<TAction, never>(intent);
    if (!validation.ok || validation.value.type !== "intent" ||
      !isRevision(currentRevision)) {
      return { status: "invalid-message", revision: isRevision(currentRevision) ? currentRevision : 0 };
    }

    const cursor = this.cursors.get(intent.connectionId);
    if (cursor && intent.sequence === cursor.sequence && intent.messageId === cursor.messageId) {
      return { status: "duplicate", revision: currentRevision };
    }

    const expectedSequence = (cursor?.sequence ?? 0) + 1;
    if (intent.sequence < expectedSequence) {
      return { status: "replay", revision: currentRevision };
    }
    if (intent.sequence > expectedSequence) {
      return { status: "out-of-order", revision: currentRevision };
    }
    if (intent.baseRevision !== currentRevision) {
      return { status: "stale-revision", revision: currentRevision };
    }
    if (!cursor && this.cursors.size >= this.maxConnections) {
      return { status: "connection-limit", revision: currentRevision };
    }

    let result: IntentApplyResult;
    try {
      result = apply(intent);
    } catch {
      return { status: "rejected", revision: currentRevision };
    }
    if (!result || result.accepted !== true) {
      return { status: "rejected", revision: currentRevision };
    }

    // Reserve the sequence even for a malformed commit result, because the
    // synchronous callback may already have applied the action.
    this.cursors.set(intent.connectionId, {
      sequence: intent.sequence,
      messageId: intent.messageId,
    });

    if (!isRevision(result.revision) || result.revision <= currentRevision) {
      return { status: "invalid-commit", revision: currentRevision };
    }
    return { status: "accepted", revision: result.revision };
  }

  /** Remove a connection after its room membership has been revoked. */
  release(connectionId: string): void {
    this.cursors.delete(connectionId);
  }
}


export type RoomReplicaStatus =
  | "applied"
  | "duplicate"
  | "stale"
  | "gap"
  | "awaiting-snapshot"
  | "invalid-message";

export interface RoomReplicaDecision {
  readonly status: RoomReplicaStatus;
  readonly revision: number | null;
  readonly requestSnapshot: boolean;
}

/**
 * Client-side, viewer-scoped replica.
 *
 * Incremental updates are applied only in revision order. A gap freezes the
 * visible replica until a fresh host snapshot restores a consistent baseline.
 */
export class RoomViewReplica<TView> {
  private currentRevision: number | null = null;
  private currentView: TView | undefined;
  private awaitingSnapshot = false;

  constructor(readonly roomId: string) {
    if (!isIdentifier(roomId)) {
      throw new TypeError("A valid room id is required for a room view replica.");
    }
  }

  get revision(): number | null {
    return this.currentRevision;
  }

  get isAwaitingSnapshot(): boolean {
    return this.awaitingSnapshot;
  }

  /** Freeze incremental updates until a fresh authoritative snapshot is applied. */
  requireSnapshot(): void {
    this.awaitingSnapshot = true;
  }

  /** Return an isolated copy so a UI component cannot mutate replica state. */
  getView(): TView | null {
    if (this.currentView === undefined) return null;
    const clone = cloneGameValue(this.currentView);
    return clone.ok ? clone.value : null;
  }

  apply(message: RoomSnapshotMessage<TView> | RoomUpdateMessage<TView>): RoomReplicaDecision {
    const validation = validateRoomMessage<never, TView>(message);
    if (!validation.ok || validation.value.type === "intent" ||
      validation.value.type === "resync-request" ||
      validation.value.type === "intent-receipt" ||
      validation.value.roomId !== this.roomId) {
      return {
        status: "invalid-message",
        revision: this.currentRevision,
        requestSnapshot: false,
      };
    }

    const incoming = validation.value;
    if (incoming.type === "snapshot") {
      if (this.currentRevision !== null && incoming.revision < this.currentRevision) {
        return { status: "stale", revision: this.currentRevision, requestSnapshot: false };
      }
      if (!this.awaitingSnapshot && incoming.revision === this.currentRevision) {
        return { status: "duplicate", revision: this.currentRevision, requestSnapshot: false };
      }
      const clone = cloneGameValue(incoming.view);
      if (!clone.ok) {
        return { status: "invalid-message", revision: this.currentRevision, requestSnapshot: false };
      }
      this.currentView = clone.value;
      this.currentRevision = incoming.revision;
      this.awaitingSnapshot = false;
      return { status: "applied", revision: this.currentRevision, requestSnapshot: false };
    }

    if (this.currentRevision !== null && incoming.revision <= this.currentRevision) {
      return { status: "stale", revision: this.currentRevision, requestSnapshot: false };
    }
    if (this.awaitingSnapshot) {
      return { status: "awaiting-snapshot", revision: this.currentRevision, requestSnapshot: false };
    }
    if (this.currentRevision === null || incoming.revision !== this.currentRevision + 1) {
      this.awaitingSnapshot = true;
      return { status: "gap", revision: this.currentRevision, requestSnapshot: true };
    }

    const clone = cloneGameValue(incoming.view);
    if (!clone.ok) {
      return { status: "invalid-message", revision: this.currentRevision, requestSnapshot: false };
    }
    this.currentView = clone.value;
    this.currentRevision = incoming.revision;
    return { status: "applied", revision: this.currentRevision, requestSnapshot: false };
  }
}
