import { describe, expect, it } from "vitest";
import type { EngineResult } from "./game-engine";
import type { GameTransport } from "./game-transport";
import type { GameViewer, Seat } from "./seat";
import { RoomHostSession } from "./room-session";
import {
  ROOM_PROTOCOL_VERSION,
  parseRoomMessage,
  serializeRoomMessage,
  type RoomIntentMessage,
  type RoomWireMessage,
} from "./room-protocol";

type Action = { readonly type: "increment" } | { readonly type: "reject" };
interface State {
  readonly count: number;
  readonly secrets: Readonly<Record<string, string>>;
}
interface View {
  readonly count: number;
  readonly ownSecret?: string;
}

const seats: readonly Seat[] = [
  { id: "host-seat", playerId: "host-player", deviceId: "ios-host" },
  { id: "android-seat", playerId: "android-player", deviceId: "android-device" },
  { id: "ios-seat", playerId: "ios-player", deviceId: "ios-device" },
];

function createMemoryTransport(): GameTransport<Action, GameViewer, View> {
  let state: State = {
    count: 0,
    secrets: {
      "host-seat": "host-only-secret",
      "android-seat": "android-only-secret",
      "ios-seat": "ios-only-secret",
    },
  };
  let revision = 0;
  const listeners = new Set<(revision: number) => void>();
  const seatMap = new Map(seats.map(seat => [seat.id, seat]));

  const getView = (viewer: GameViewer): EngineResult<View> => {
    const assigned = seats.filter(seat => seat.deviceId === viewer.deviceId).map(seat => seat.id).sort();
    const actual = [...viewer.seatIds].sort();
    if (
      assigned.length !== actual.length ||
      assigned.some((seatId, index) => seatId !== actual[index]) ||
      (viewer.activeSeatId !== undefined && !actual.includes(viewer.activeSeatId))
    ) {
      return { ok: false, error: { code: "not-authorized", message: "Invalid viewer." } };
    }

    return {
      ok: true,
      value: {
        count: state.count,
        ...(viewer.activeSeatId && state.secrets[viewer.activeSeatId]
          ? { ownSecret: state.secrets[viewer.activeSeatId] }
          : {}),
      },
    };
  };

  return {
    get revision() {
      return revision;
    },
    getView,
    getSeat: seatId => {
      const seat = seatMap.get(seatId);
      return seat ? { ...seat } : undefined;
    },
    dispatch: (seatId, action, now) => {
      const seat = seatMap.get(seatId);
      if (!seat || !Number.isFinite(now) || now < 0) {
        return { ok: false, error: { code: "not-authorized", message: "Invalid seat." } };
      }
      if (action.type === "reject") {
        return { ok: false, error: { code: "invalid-action", message: "Rejected." } };
      }
      state = { ...state, count: state.count + 1 };
      revision += 1;
      for (const listener of listeners) listener(revision);
      return { ok: true, value: undefined };
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function viewerFor(seat: Seat): GameViewer {
  return {
    deviceId: seat.deviceId,
    seatIds: seats.filter(item => item.deviceId === seat.deviceId).map(item => item.id),
    activeSeatId: seat.id,
  };
}

function decode(serialized: string[]): RoomWireMessage<Action, View>[] {
  return serialized.flatMap(value => {
    const parsed = parseRoomMessage<Action, View>(value);
    return parsed.ok ? [parsed.value] : [];
  });
}

function makeIntent(
  connectionId: string,
  overrides: Partial<RoomIntentMessage<Action>> = {},
): RoomIntentMessage<Action> {
  return {
    type: "intent",
    protocolVersion: ROOM_PROTOCOL_VERSION,
    roomId: "fable-room",
    connectionId,
    messageId: "message-1",
    sequence: 1,
    baseRevision: 0,
    seatId: "android-seat",
    action: { type: "increment" },
    ...overrides,
  };
}

describe("RoomHostSession", () => {
  it("sends a private initial snapshot for Android and iOS peers without exposing other seats", () => {
    const transport = createMemoryTransport();
    const host = new RoomHostSession<Action, GameViewer, View>("fable-room", transport, () => 10);
    const androidWire: string[] = [];
    const iosWire: string[] = [];

    expect(host.connectPeer("android-connection", viewerFor(seats[1]!), value => androidWire.push(value)))
      .toEqual({ ok: true, revision: 0 });
    expect(host.connectPeer("ios-connection", viewerFor(seats[2]!), value => iosWire.push(value)))
      .toEqual({ ok: true, revision: 0 });

    const androidMessages = decode(androidWire);
    const iosMessages = decode(iosWire);
    expect(androidMessages[0]).toMatchObject({
      type: "snapshot",
      view: { count: 0, ownSecret: "android-only-secret" },
    });
    expect(iosMessages[0]).toMatchObject({
      type: "snapshot",
      view: { count: 0, ownSecret: "ios-only-secret" },
    });
    expect(androidWire.join(" ")).not.toContain("ios-only-secret");
    expect(androidWire.join(" ")).not.toContain("host-only-secret");
    expect(iosWire.join(" ")).not.toContain("android-only-secret");
    expect(iosWire.join(" ")).not.toContain("host-only-secret");
    host.dispose();
  });

  it("accepts a peer intent once, broadcasts viewer-scoped updates and acknowledges duplicates", () => {
    const transport = createMemoryTransport();
    const host = new RoomHostSession<Action, GameViewer, View>("fable-room", transport, () => 100);
    const androidWire: string[] = [];
    const iosWire: string[] = [];
    host.connectPeer("android-connection", viewerFor(seats[1]!), value => androidWire.push(value));
    host.connectPeer("ios-connection", viewerFor(seats[2]!), value => iosWire.push(value));

    const encoded = serializeRoomMessage<Action, View>(makeIntent("android-connection"));
    if (!encoded.ok) throw new Error(encoded.error.message);
    expect(host.receive("android-connection", encoded.value)).toEqual({
      status: "accepted",
      revision: 1,
    });

    expect(decode(androidWire)).toContainEqual(expect.objectContaining({
      type: "update",
      revision: 1,
      view: { count: 1, ownSecret: "android-only-secret" },
    }));
    expect(decode(iosWire)).toContainEqual(expect.objectContaining({
      type: "update",
      revision: 1,
      view: { count: 1, ownSecret: "ios-only-secret" },
    }));
    expect(androidWire.join(" ")).not.toContain("ios-only-secret");
    expect(iosWire.join(" ")).not.toContain("android-only-secret");

    expect(host.receive("android-connection", encoded.value)).toEqual({
      status: "duplicate",
      revision: 1,
    });
    expect(transport.revision).toBe(1);
    expect(decode(androidWire)).toContainEqual(expect.objectContaining({
      type: "intent-receipt",
      status: "duplicate",
      messageId: "message-1",
      revision: 1,
    }));
    host.dispose();
  });

  it("rejects foreign-seat actions, mismatched connection ids and unknown viewers", () => {
    const transport = createMemoryTransport();
    const host = new RoomHostSession<Action, GameViewer, View>("fable-room", transport, () => 100);
    const wire: string[] = [];
    expect(host.connectPeer("android-connection", viewerFor(seats[1]!), value => wire.push(value)).ok).toBe(true);

    const forgedSeat = serializeRoomMessage<Action, View>(
      makeIntent("android-connection", { seatId: "ios-seat" }),
    );
    if (!forgedSeat.ok) throw new Error(forgedSeat.error.message);
    expect(host.receive("android-connection", forgedSeat.value)).toEqual({
      status: "rejected",
      revision: 0,
    });

    const mismatchedConnection = serializeRoomMessage<Action, View>(
      makeIntent("ios-connection", { messageId: "spoofed" }),
    );
    if (!mismatchedConnection.ok) throw new Error(mismatchedConnection.error.message);
    expect(host.receive("android-connection", mismatchedConnection.value).status).toBe("invalid-message");

    expect(host.connectPeer(
      "unknown-connection",
      { deviceId: "unknown-device", seatIds: ["android-seat"] },
      () => undefined,
    )).toEqual({ ok: false, reason: "invalid-viewer" });
    expect(transport.revision).toBe(0);

    const validAfterRejectedSeat = serializeRoomMessage<Action, View>(
      makeIntent("android-connection", {
        messageId: "valid-after-rejected-seat",
        seatId: "android-seat",
      }),
    );
    if (!validAfterRejectedSeat.ok) throw new Error(validAfterRejectedSeat.error.message);
    expect(host.receive("android-connection", validAfterRejectedSeat.value).status).toBe("accepted");
    expect(transport.revision).toBe(1);
    host.dispose();
  });

  it("enforces message sequence order and base revisions before dispatch", () => {
    const transport = createMemoryTransport();
    const host = new RoomHostSession<Action, GameViewer, View>("fable-room", transport, () => 100);
    const wire: string[] = [];
    host.connectPeer("android-connection", viewerFor(seats[1]!), value => wire.push(value));

    const second = serializeRoomMessage<Action, View>(
      makeIntent("android-connection", { messageId: "message-2", sequence: 2, baseRevision: 1 }),
    );
    if (!second.ok) throw new Error(second.error.message);
    expect(host.receive("android-connection", second.value).status).toBe("rejected");
    expect(transport.revision).toBe(0);

    const firstStale = serializeRoomMessage<Action, View>(
      makeIntent("android-connection", { messageId: "message-1-stale", baseRevision: 3 }),
    );
    if (!firstStale.ok) throw new Error(firstStale.error.message);
    expect(host.receive("android-connection", firstStale.value).status).toBe("rejected");
    expect(transport.revision).toBe(0);

    const first = serializeRoomMessage<Action, View>(makeIntent("android-connection"));
    if (!first.ok) throw new Error(first.error.message);
    expect(host.receive("android-connection", first.value).status).toBe("accepted");
    expect(host.receive("android-connection", second.value)).toEqual({
      status: "accepted",
      revision: 2,
    });
    expect(transport.revision).toBe(2);
    host.dispose();
  });

  it("sends a current viewer-scoped snapshot when the client requests resynchronization", () => {
    const transport = createMemoryTransport();
    const host = new RoomHostSession<Action, GameViewer, View>("fable-room", transport, () => 100);
    const wire: string[] = [];
    host.connectPeer("android-connection", viewerFor(seats[1]!), value => wire.push(value));
    expect(transport.dispatch("host-seat", { type: "increment" }, 101).ok).toBe(true);

    const request = {
      type: "resync-request" as const,
      protocolVersion: ROOM_PROTOCOL_VERSION,
      roomId: "fable-room",
      connectionId: "android-connection",
      messageId: "resync-1",
      lastRevision: 0,
    };
    const encoded = serializeRoomMessage<Action, View>(request);
    if (!encoded.ok) throw new Error(encoded.error.message);
    expect(host.receive("android-connection", encoded.value)).toEqual({
      status: "snapshot-sent",
      revision: 1,
    });
    const snapshots = decode(wire).filter(message => message.type === "snapshot");
    expect(snapshots[snapshots.length - 1]).toMatchObject({
      type: "snapshot",
      revision: 1,
      view: { count: 1, ownSecret: "android-only-secret" },
    });
    host.dispose();
  });

  it("retains sequence state through disconnect and reconnect, and resumes from a fresh snapshot", () => {
    const transport = createMemoryTransport();
    const host = new RoomHostSession<Action, GameViewer, View>("fable-room", transport, () => 100);
    const firstWire: string[] = [];
    const resumedWire: string[] = [];
    const viewer = viewerFor(seats[1]!);
    host.connectPeer("android-connection", viewer, value => firstWire.push(value));

    const first = serializeRoomMessage<Action, View>(makeIntent("android-connection"));
    if (!first.ok) throw new Error(first.error.message);
    expect(host.receive("android-connection", first.value).status).toBe("accepted");
    expect(host.disconnectPeer("android-connection")).toBe(true);
    expect(host.receive("android-connection", first.value).status).toBe("not-connected");

    expect(transport.dispatch("host-seat", { type: "increment" }, 101).ok).toBe(true);
    expect(host.reconnectPeer("android-connection", viewer, value => resumedWire.push(value))).toEqual({
      ok: true,
      revision: 2,
    });
    expect(decode(resumedWire)[0]).toMatchObject({
      type: "snapshot",
      revision: 2,
      view: { count: 2, ownSecret: "android-only-secret" },
    });

    const second = serializeRoomMessage<Action, View>(makeIntent("android-connection", {
      messageId: "message-2",
      sequence: 2,
      baseRevision: 2,
    }));
    if (!second.ok) throw new Error(second.error.message);
    expect(host.receive("android-connection", second.value)).toEqual({
      status: "accepted",
      revision: 3,
    });
    expect(decode(resumedWire)).toContainEqual(expect.objectContaining({
      type: "update",
      revision: 3,
    }));
    host.dispose();
  });

  it("changes only the active seat within a previously authenticated device assignment", () => {
    const base = createMemoryTransport();
    const multiSeatTransport: GameTransport<Action, GameViewer, View> = {
      get revision() {
        return base.revision;
      },
      dispatch: base.dispatch,
      subscribe: base.subscribe,
      getSeat: seatId => {
        if (seatId === "android-seat" || seatId === "android-seat-2") {
          return { id: seatId, playerId: seatId + "-player", deviceId: "android-device" };
        }
        return base.getSeat(seatId);
      },
      getView: viewer => {
        if (viewer.deviceId === "android-device" &&
          viewer.seatIds.includes("android-seat") &&
          viewer.seatIds.includes("android-seat-2")) {
          return {
            ok: true,
            value: {
              count: base.revision,
              ...(viewer.activeSeatId ? { ownSecret: viewer.activeSeatId + "-secret" } : {}),
            },
          };
        }
        return base.getView(viewer);
      },
    };
    const host = new RoomHostSession<Action, GameViewer, View>("fable-room", multiSeatTransport, () => 100);
    const wire: string[] = [];
    const originalViewer: GameViewer = {
      deviceId: "android-device",
      seatIds: ["android-seat", "android-seat-2"],
      activeSeatId: "android-seat",
    };
    expect(host.connectPeer("android-connection", originalViewer, value => wire.push(value)).ok).toBe(true);
    expect(host.updatePeerViewer("android-connection", {
      ...originalViewer,
      activeSeatId: "android-seat-2",
    })).toMatchObject({ ok: true });
    const lastMessage = decode(wire)[decode(wire).length - 1];
    expect(lastMessage).toMatchObject({
      type: "snapshot",
      view: { ownSecret: "android-seat-2-secret" },
    });
    expect(host.updatePeerViewer("android-connection", {
      deviceId: "ios-device",
      seatIds: ["ios-seat"],
      activeSeatId: "ios-seat",
    })).toEqual({ ok: false, reason: "not-authorized" });
    host.dispose();
  });

  it("does not deliver to disconnected peers and removes replay state when membership is revoked", () => {
    const transport = createMemoryTransport();
    const host = new RoomHostSession<Action, GameViewer, View>("fable-room", transport, () => 100);
    const wire: string[] = [];
    host.connectPeer("android-connection", viewerFor(seats[1]!), value => wire.push(value));
    const message = serializeRoomMessage<Action, View>(makeIntent("android-connection"));
    if (!message.ok) throw new Error(message.error.message);
    expect(host.receive("android-connection", message.value).status).toBe("accepted");

    expect(host.disconnectPeer("android-connection")).toBe(true);
    const countBefore = wire.length;
    expect(transport.dispatch("host-seat", { type: "increment" }, 101).ok).toBe(true);
    expect(wire).toHaveLength(countBefore);

    expect(host.removePeer("android-connection")).toBe(true);
    expect(host.connectionCount).toBe(0);
    host.dispose();
  });

  it("handles send failures per peer without interrupting other peers", () => {
    const transport = createMemoryTransport();
    const host = new RoomHostSession<Action, GameViewer, View>("fable-room", transport, () => 100);
    const iosWire: string[] = [];
    expect(host.connectPeer("android-connection", viewerFor(seats[1]!), () => {
      throw new Error("socket closed");
    })).toEqual({ ok: false, reason: "send-failed" });
    expect(host.connectPeer("ios-connection", viewerFor(seats[2]!), value => iosWire.push(value)).ok).toBe(true);
    expect(transport.dispatch("host-seat", { type: "increment" }, 101).ok).toBe(true);
    expect(host.activeConnectionCount).toBe(1);
    expect(decode(iosWire)).toContainEqual(expect.objectContaining({
      type: "update",
      revision: 1,
      view: { count: 1, ownSecret: "ios-only-secret" },
    }));
    host.dispose();
  });

  it("sends no updates after disposal", () => {
    const transport = createMemoryTransport();
    const host = new RoomHostSession<Action, GameViewer, View>("fable-room", transport, () => 100);
    const wire: string[] = [];
    host.connectPeer("android-connection", viewerFor(seats[1]!), value => wire.push(value));
    host.dispose();
    const before = wire.length;
    expect(transport.dispatch("host-seat", { type: "increment" }, 101).ok).toBe(true);
    expect(wire).toHaveLength(before);
    expect(host.receive("android-connection", "not-json").status).toBe("not-connected");
  });
});
