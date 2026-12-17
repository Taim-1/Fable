import { describe, expect, it } from "vitest";
import type { EngineResult } from "./game-engine";
import type { GameTransport } from "./game-transport";
import type { GameViewer, Seat } from "./seat";
import { RoomClientSession } from "./room-client-session";
import { RoomHostSession } from "./room-session";
import {
  ROOM_PROTOCOL_VERSION,
  parseRoomMessage,
  serializeRoomMessage,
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

function snapshot(revision: number, view: View) {
  return {
    type: "snapshot" as const,
    protocolVersion: ROOM_PROTOCOL_VERSION,
    roomId: "fable-room",
    messageId: "snapshot-" + revision,
    revision,
    view,
  };
}

function update(revision: number, view: View) {
  return {
    type: "update" as const,
    protocolVersion: ROOM_PROTOCOL_VERSION,
    roomId: "fable-room",
    messageId: "update-" + revision,
    revision,
    view,
  };
}

function receipt(
  connectionId: string,
  messageId: string,
  status: "accepted" | "duplicate" | "rejected",
  revision: number,
) {
  return {
    type: "intent-receipt" as const,
    protocolVersion: ROOM_PROTOCOL_VERSION,
    roomId: "fable-room",
    connectionId,
    messageId,
    status,
    revision,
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

describe("RoomClientSession", () => {
  it("waits for the initial snapshot before submitting and then sequences intents", () => {
    const sent: string[] = [];
    const client = new RoomClientSession<Action, View>(
      "fable-room",
      "android-connection",
      ["android-seat"],
      value => sent.push(value),
    );

    expect(client.submit("android-seat", { type: "increment" })).toEqual({
      ok: false,
      reason: "awaiting-snapshot",
    });

    const encodedSnapshot = serializeRoomMessage<Action, View>(
      snapshot(0, { count: 0, ownSecret: "android-only-secret" }),
    );
    if (!encodedSnapshot.ok) throw new Error(encodedSnapshot.error.message);
    expect(client.receive(encodedSnapshot.value)).toBe("snapshot-applied");
    expect(client.view).toEqual({ count: 0, ownSecret: "android-only-secret" });

    expect(client.submit("ios-seat", { type: "increment" })).toEqual({
      ok: false,
      reason: "seat-not-assigned",
    });
    expect(client.submit("android-seat", { type: "increment" })).toMatchObject({
      ok: true,
      sequence: 1,
      baseRevision: 0,
    });
    const parsedIntent = parseRoomMessage<Action, View>(sent[sent.length - 1]!);
    expect(parsedIntent).toMatchObject({
      ok: true,
      value: {
        type: "intent",
        sequence: 1,
        baseRevision: 0,
        seatId: "android-seat",
      },
    });
    expect(client.submit("android-seat", { type: "increment" })).toEqual({
      ok: false,
      reason: "intent-pending",
    });
  });

  it("advances its sequence only after an accepted or duplicate receipt", () => {
    const sent: string[] = [];
    const client = new RoomClientSession<Action, View>(
      "fable-room",
      "android-connection",
      ["android-seat"],
      value => sent.push(value),
    );
    const encodedSnapshot = serializeRoomMessage<Action, View>(snapshot(0, { count: 0 }));
    if (!encodedSnapshot.ok) throw new Error(encodedSnapshot.error.message);
    client.receive(encodedSnapshot.value);

    expect(client.submit("android-seat", { type: "increment" }).ok).toBe(true);
    const intent = parseRoomMessage<Action, View>(sent[0]!);
    if (!intent.ok || intent.value.type !== "intent") throw new Error("Intent was not sent.");
    const accepted = serializeRoomMessage<Action, View>(
      receipt("android-connection", intent.value.messageId, "accepted", 1),
    );
    if (!accepted.ok) throw new Error(accepted.error.message);
    expect(client.receive(accepted.value)).toBe("receipt-accepted");
    expect(client.sequence).toBe(2);
    expect(client.hasPendingIntent).toBe(false);

    expect(client.submit("android-seat", { type: "increment" })).toMatchObject({
      ok: true,
      sequence: 2,
      baseRevision: 0,
    });
    const secondIntent = parseRoomMessage<Action, View>(sent[sent.length - 1]!);
    if (!secondIntent.ok || secondIntent.value.type !== "intent") throw new Error("Second intent missing.");
    const duplicate = serializeRoomMessage<Action, View>(
      receipt("android-connection", secondIntent.value.messageId, "duplicate", 1),
    );
    if (!duplicate.ok) throw new Error(duplicate.error.message);
    expect(client.receive(duplicate.value)).toBe("receipt-duplicate");
    expect(client.sequence).toBe(3);
  });

  it("requests a fresh snapshot automatically when an update revision has a gap", () => {
    const sent: string[] = [];
    const client = new RoomClientSession<Action, View>(
      "fable-room",
      "android-connection",
      ["android-seat"],
      value => sent.push(value),
    );
    const initial = serializeRoomMessage<Action, View>(snapshot(1, { count: 1 }));
    if (!initial.ok) throw new Error(initial.error.message);
    client.receive(initial.value);

    const skipped = serializeRoomMessage<Action, View>(update(3, { count: 3 }));
    if (!skipped.ok) throw new Error(skipped.error.message);
    expect(client.receive(skipped.value)).toBe("gap-resync-sent");
    expect(client.revision).toBe(1);

    const request = parseRoomMessage<Action, View>(sent[sent.length - 1]!);
    expect(request).toMatchObject({
      ok: true,
      value: { type: "resync-request", lastRevision: 1, connectionId: "android-connection" },
    });
    expect(client.submit("android-seat", { type: "increment" })).toEqual({
      ok: false,
      reason: "awaiting-snapshot",
    });

    const recovered = serializeRoomMessage<Action, View>(snapshot(3, { count: 3 }));
    if (!recovered.ok) throw new Error(recovered.error.message);
    expect(client.receive(recovered.value)).toBe("snapshot-applied");
    expect(client.submit("android-seat", { type: "increment" }).ok).toBe(true);
  });

  it("keeps the sequence on a rejection, requests a snapshot and lets the client retry", () => {
    const sent: string[] = [];
    const client = new RoomClientSession<Action, View>(
      "fable-room",
      "android-connection",
      ["android-seat"],
      value => sent.push(value),
    );
    const initial = serializeRoomMessage<Action, View>(snapshot(0, { count: 0 }));
    if (!initial.ok) throw new Error(initial.error.message);
    client.receive(initial.value);
    client.submit("android-seat", { type: "increment" });
    const intent = parseRoomMessage<Action, View>(sent[0]!);
    if (!intent.ok || intent.value.type !== "intent") throw new Error("Intent was not sent.");

    const rejected = serializeRoomMessage<Action, View>(
      receipt("android-connection", intent.value.messageId, "rejected", 0),
    );
    if (!rejected.ok) throw new Error(rejected.error.message);
    expect(client.receive(rejected.value)).toBe("receipt-rejected");
    expect(client.sequence).toBe(1);

    const request = parseRoomMessage<Action, View>(sent[sent.length - 1]!);
    expect(request).toMatchObject({ ok: true, value: { type: "resync-request" } });

    const currentSnapshot = serializeRoomMessage<Action, View>(snapshot(0, { count: 0 }));
    if (!currentSnapshot.ok) throw new Error(currentSnapshot.error.message);
    client.receive(currentSnapshot.value);
    const retry = client.submit("android-seat", { type: "increment" });
    expect(retry).toMatchObject({ ok: true, sequence: 1, baseRevision: 0 });
    const retryIntent = parseRoomMessage<Action, View>(sent[sent.length - 1]!);
    expect(retryIntent).toMatchObject({
      ok: true,
      value: { type: "intent", sequence: 1, messageId: "client-2" },
    });
  });

  it("resends the exact pending intent when a send attempt fails", () => {
    const sent: string[] = [];
    let shouldThrow = true;
    const client = new RoomClientSession<Action, View>(
      "fable-room",
      "android-connection",
      ["android-seat"],
      value => {
        if (shouldThrow) {
          shouldThrow = false;
          throw new Error("temporary channel failure");
        }
        sent.push(value);
      },
    );
    const initial = serializeRoomMessage<Action, View>(snapshot(0, { count: 0 }));
    if (!initial.ok) throw new Error(initial.error.message);
    client.receive(initial.value);

    expect(client.submit("android-seat", { type: "increment" })).toEqual({
      ok: false,
      reason: "send-failed",
    });
    expect(client.hasPendingIntent).toBe(true);
    expect(client.resendPending()).toBe(true);
    expect(client.hasPendingIntent).toBe(true);
    expect(parseRoomMessage<Action, View>(sent[0]!)).toMatchObject({
      ok: true,
      value: { type: "intent", sequence: 1, messageId: "client-1" },
    });
  });

  it("ignores receipts for another connection or an unrelated message", () => {
    const sent: string[] = [];
    const client = new RoomClientSession<Action, View>(
      "fable-room",
      "android-connection",
      ["android-seat"],
      value => sent.push(value),
    );
    const initial = serializeRoomMessage<Action, View>(snapshot(0, { count: 0 }));
    if (!initial.ok) throw new Error(initial.error.message);
    client.receive(initial.value);
    client.submit("android-seat", { type: "increment" });
    const intent = parseRoomMessage<Action, View>(sent[0]!);
    if (!intent.ok || intent.value.type !== "intent") throw new Error("Intent was not sent.");

    const wrongConnection = serializeRoomMessage<Action, View>(
      receipt("ios-connection", intent.value.messageId, "accepted", 1),
    );
    if (!wrongConnection.ok) throw new Error(wrongConnection.error.message);
    expect(client.receive(wrongConnection.value)).toBe("ignored");
    const wrongMessage = serializeRoomMessage<Action, View>(
      receipt("android-connection", "not-the-pending-message", "accepted", 1),
    );
    if (!wrongMessage.ok) throw new Error(wrongMessage.error.message);
    expect(client.receive(wrongMessage.value)).toBe("ignored");
    expect(client.hasPendingIntent).toBe(true);
    expect(client.sequence).toBe(1);
  });

  it("integrates with RoomHostSession for a complete in-memory host-to-client exchange", () => {
    const transport = createMemoryTransport();
    let host: RoomHostSession<Action, GameViewer, View> | null = null;
    const client = new RoomClientSession<Action, View>(
      "fable-room",
      "android-connection",
      ["android-seat"],
      serialized => {
        if (!host) throw new Error("The room host has not been initialized.");
        host.receive("android-connection", serialized);
      },
    );
    host = new RoomHostSession<Action, GameViewer, View>("fable-room", transport, () => 100);
    expect(host.connectPeer(
      "android-connection",
      {
        deviceId: "android-device",
        seatIds: ["android-seat"],
        activeSeatId: "android-seat",
      },
      serialized => {
        client.receive(serialized);
      },
    )).toMatchObject({ ok: true, revision: 0 });

    expect(client.view).toEqual({ count: 0, ownSecret: "android-only-secret" });
    expect(client.submit("android-seat", { type: "increment" }).ok).toBe(true);
    expect(client.view).toEqual({ count: 1, ownSecret: "android-only-secret" });
    expect(client.revision).toBe(1);
    expect(client.sequence).toBe(2);
    expect(client.hasPendingIntent).toBe(false);
    host?.dispose();
  });
});
