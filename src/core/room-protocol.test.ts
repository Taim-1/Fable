import { describe, expect, it, vi } from "vitest";
import {
  MAX_ROOM_MESSAGE_BYTES,
  ROOM_PROTOCOL_VERSION,
  RoomIntentSequencer,
  RoomViewReplica,
  parseRoomMessage,
  serializeRoomMessage,
  validateRoomMessage,
  type RoomIntentMessage,
  type RoomWireMessage,
} from "./room-protocol";

type Action = { readonly type: "advance"; readonly targetId: string };
type View = { readonly phase: string; readonly privateTarget?: string };

function makeIntent(overrides: Partial<RoomIntentMessage<Action>> = {}): RoomIntentMessage<Action> {
  return {
    type: "intent",
    protocolVersion: ROOM_PROTOCOL_VERSION,
    roomId: "room-abc123",
    connectionId: "connection-a",
    messageId: "message-1",
    sequence: 1,
    baseRevision: 0,
    seatId: "seat-player-1",
    action: { type: "advance", targetId: "player-2" },
    ...overrides,
  };
}

describe("platform-neutral room protocol", () => {
  it("round-trips intents, resync requests, private snapshots, updates and receipts", () => {
    const messages: RoomWireMessage<Action, View>[] = [
      makeIntent(),
      {
        type: "resync-request" as const,
        protocolVersion: ROOM_PROTOCOL_VERSION,
        roomId: "room-abc123",
        connectionId: "connection-a",
        messageId: "message-2",
        lastRevision: 3,
      },
      {
        type: "snapshot" as const,
        protocolVersion: ROOM_PROTOCOL_VERSION,
        roomId: "room-abc123",
        messageId: "message-3",
        revision: 3,
        view: { phase: "role-card", privateTarget: "لاعب-خاص" },
      },
      {
        type: "update" as const,
        protocolVersion: ROOM_PROTOCOL_VERSION,
        roomId: "room-abc123",
        messageId: "message-4",
        revision: 4,
        view: { phase: "waiting-role" },
      },
      {
        type: "intent-receipt" as const,
        protocolVersion: ROOM_PROTOCOL_VERSION,
        roomId: "room-abc123",
        connectionId: "connection-a",
        messageId: "message-1",
        status: "accepted" as const,
        revision: 4,
      },
    ];

    for (const message of messages) {
      const encoded = serializeRoomMessage(message);
      expect(encoded.ok).toBe(true);
      if (!encoded.ok) continue;
      expect(parseRoomMessage(encoded.value)).toEqual({ ok: true, value: message });
    }
  });

  it("rejects unsupported versions, unknown fields, malformed identifiers and malformed JSON", () => {
    expect(validateRoomMessage({ ...makeIntent(), protocolVersion: 2 })).toMatchObject({
      ok: false,
      error: { code: "unsupported-version" },
    });
    expect(validateRoomMessage({ ...makeIntent(), hiddenEngineState: { roles: [] } })).toMatchObject({
      ok: false,
      error: { code: "invalid-message" },
    });
    expect(validateRoomMessage({ ...makeIntent(), connectionId: "bad connection id" })).toMatchObject({
      ok: false,
      error: { code: "invalid-message" },
    });
    expect(parseRoomMessage("{not-json")).toMatchObject({
      ok: false,
      error: { code: "invalid-message" },
    });
    expect(validateRoomMessage({ type: "unknown", protocolVersion: 1 })).toMatchObject({
      ok: false,
      error: { code: "invalid-message" },
    });
  });

  it("enforces the shared message size limit using UTF-8 bytes", () => {
    const hugeSnapshot = {
      type: "snapshot" as const,
      protocolVersion: ROOM_PROTOCOL_VERSION,
      roomId: "room-abc123",
      messageId: "snapshot-large",
      revision: 0,
      view: { text: "😀".repeat(MAX_ROOM_MESSAGE_BYTES) },
    };
    expect(serializeRoomMessage(hugeSnapshot)).toMatchObject({
      ok: false,
      error: { code: "message-too-large" },
    });
    expect(parseRoomMessage(" ".repeat(MAX_ROOM_MESSAGE_BYTES + 1))).toMatchObject({
      ok: false,
      error: { code: "message-too-large" },
    });
  });

  it("applies an accepted intent once and identifies a retransmitted duplicate", () => {
    const sequencer = new RoomIntentSequencer();
    const apply = vi.fn(() => ({ accepted: true, revision: 1 }));
    const first = makeIntent();

    expect(sequencer.process(first, 0, apply)).toEqual({ status: "accepted", revision: 1 });
    expect(sequencer.process(first, 1, apply)).toEqual({ status: "duplicate", revision: 1 });
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it("rejects out-of-order packets, then accepts the missing sequence and its successor", () => {
    const sequencer = new RoomIntentSequencer();
    const apply = vi.fn((intent: RoomIntentMessage<Action>) => ({
      accepted: true,
      revision: intent.baseRevision + 1,
    }));
    const second = makeIntent({ messageId: "message-2", sequence: 2, baseRevision: 1 });

    expect(sequencer.process(second, 1, apply)).toEqual({ status: "out-of-order", revision: 1 });
    expect(apply).not.toHaveBeenCalled();
    expect(sequencer.process(makeIntent(), 0, apply)).toEqual({ status: "accepted", revision: 1 });
    expect(sequencer.process(second, 1, apply)).toEqual({ status: "accepted", revision: 2 });
    expect(apply).toHaveBeenCalledTimes(2);
  });

  it("does not consume a sequence on stale revisions or rejected engine actions", () => {
    const sequencer = new RoomIntentSequencer();
    const stale = makeIntent({ baseRevision: 4 });
    expect(sequencer.process(stale, 3, () => ({ accepted: true, revision: 4 }))).toEqual({
      status: "stale-revision",
      revision: 3,
    });

    const current = makeIntent({ messageId: "message-current", baseRevision: 3 });
    expect(sequencer.process(current, 3, () => ({ accepted: false, revision: 3 }))).toEqual({
      status: "rejected",
      revision: 3,
    });
    expect(sequencer.process(current, 3, () => ({ accepted: true, revision: 4 }))).toEqual({
      status: "accepted",
      revision: 4,
    });
  });

  it("isolates sequence cursors per connection and rejects conflicting replays", () => {
    const sequencer = new RoomIntentSequencer();
    const accept = (intent: RoomIntentMessage<Action>) => ({
      accepted: true,
      revision: intent.baseRevision + 1,
    });
    const first = makeIntent();
    expect(sequencer.process(first, 0, accept).status).toBe("accepted");
    expect(sequencer.process(makeIntent({
      connectionId: "connection-b",
      messageId: "other-device-message",
      baseRevision: 1,
    }), 1, accept).status).toBe("accepted");

    expect(sequencer.process(makeIntent({
      messageId: "forged-replay",
      sequence: 1,
      baseRevision: 2,
    }), 2, accept).status).toBe("replay");
  });

  it("supports bounded connections and explicit release after membership revocation", () => {
    const sequencer = new RoomIntentSequencer(1);
    const accept = (intent: RoomIntentMessage<Action>) => ({
      accepted: true,
      revision: intent.baseRevision + 1,
    });
    expect(sequencer.process(makeIntent(), 0, accept).status).toBe("accepted");
    expect(sequencer.process(makeIntent({
      connectionId: "connection-b",
      messageId: "message-b",
      baseRevision: 1,
    }), 1, accept).status).toBe("connection-limit");

    sequencer.release("connection-a");
    expect(sequencer.process(makeIntent({
      connectionId: "connection-b",
      messageId: "message-b",
      baseRevision: 1,
    }), 1, accept).status).toBe("accepted");
  });

  it("rejects an apply callback that reports success without advancing the host revision", () => {
    const sequencer = new RoomIntentSequencer();
    const message = makeIntent();
    expect(sequencer.process(message, 0, () => ({ accepted: true, revision: 0 }))).toEqual({
      status: "invalid-commit",
      revision: 0,
    });
    expect(sequencer.process(message, 1, () => ({ accepted: true, revision: 2 })).status).toBe("duplicate");
  });
});


describe("RoomViewReplica", () => {
  const snapshot = (revision: number, view: View) => ({
    type: "snapshot" as const,
    protocolVersion: ROOM_PROTOCOL_VERSION,
    roomId: "room-abc123",
    messageId: "snapshot-" + revision,
    revision,
    view,
  });
  const update = (revision: number, view: View) => ({
    type: "update" as const,
    protocolVersion: ROOM_PROTOCOL_VERSION,
    roomId: "room-abc123",
    messageId: "update-" + revision,
    revision,
    view,
  });

  it("requires a snapshot before applying updates and requests one after a gap", () => {
    const replica = new RoomViewReplica<View>("room-abc123");
    expect(replica.apply(update(1, { phase: "day" }))).toEqual({
      status: "gap",
      revision: null,
      requestSnapshot: true,
    });
    expect(replica.apply(update(2, { phase: "night" }))).toEqual({
      status: "awaiting-snapshot",
      revision: null,
      requestSnapshot: false,
    });
    expect(replica.apply(snapshot(2, { phase: "night" }))).toEqual({
      status: "applied",
      revision: 2,
      requestSnapshot: false,
    });
    expect(replica.isAwaitingSnapshot).toBe(false);
    expect(replica.getView()).toEqual({ phase: "night" });
  });

  it("freezes incremental changes on a revision gap until a new snapshot arrives", () => {
    const replica = new RoomViewReplica<View>("room-abc123");
    replica.apply(snapshot(3, { phase: "role-card", privateTarget: "seat-a-only" }));
    expect(replica.apply(update(4, { phase: "night" })).status).toBe("applied");
    expect(replica.apply(update(6, { phase: "vote" })).status).toBe("gap");
    expect(replica.isAwaitingSnapshot).toBe(true);
    expect(replica.getView()).toEqual({ phase: "night" });
    expect(replica.apply(update(5, { phase: "day" })).status).toBe("awaiting-snapshot");
    expect(replica.apply(snapshot(6, { phase: "vote" })).status).toBe("applied");
    expect(replica.revision).toBe(6);
    expect(replica.getView()).toEqual({ phase: "vote" });
  });

  it("never rolls back to an older snapshot or reapplies an old update", () => {
    const replica = new RoomViewReplica<View>("room-abc123");
    replica.apply(snapshot(4, { phase: "night" }));
    replica.apply(update(5, { phase: "day" }));
    expect(replica.apply(snapshot(4, { phase: "old-role" })).status).toBe("stale");
    expect(replica.apply(update(5, { phase: "duplicate-day" })).status).toBe("stale");
    expect(replica.revision).toBe(5);
    expect(replica.getView()).toEqual({ phase: "day" });
  });

  it("isolates incoming and returned view objects from caller mutation", () => {
    const replica = new RoomViewReplica<View>("room-abc123");
    const incoming = { phase: "private-role", privateTarget: "player-a" };
    replica.apply(snapshot(1, incoming));
    incoming.privateTarget = "tampered-source";

    const returned = replica.getView()!;
    Reflect.set(returned, "privateTarget", "tampered-reader");
    expect(replica.getView()).toEqual({
      phase: "private-role",
      privateTarget: "player-a",
    });
  });

  it("rejects messages for another room and invalid room identifiers", () => {
    const replica = new RoomViewReplica<View>("room-abc123");
    expect(replica.apply({
      ...snapshot(1, { phase: "day" }),
      roomId: "another-room",
    })).toMatchObject({
      status: "invalid-message",
      requestSnapshot: false,
    });
    expect(() => new RoomViewReplica<View>("bad room id")).toThrow(TypeError);
  });
});
