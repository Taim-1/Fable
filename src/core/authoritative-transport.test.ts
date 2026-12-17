import { describe, expect, it, vi } from "vitest";
import type { EngineContext, GameEngine } from "./game-engine";
import { AuthoritativeTransport } from "./authoritative-transport";
import type { GameViewer, Seat } from "./seat";

interface State {
  readonly count: number;
  readonly privateValues: Readonly<Record<string, string>>;
}
type Action = { readonly type: "increment" } | { readonly type: "reject" };
interface View {
  readonly count: number;
  readonly ownPrivateValue?: string;
}

const seats: readonly Seat[] = [
  { id: "host-seat", playerId: "host-player", deviceId: "ios-host" },
  { id: "android-seat", playerId: "android-player", deviceId: "android-device" },
  { id: "ios-seat", playerId: "ios-player", deviceId: "ios-device" },
];

const engine: GameEngine<null, State, Action, GameViewer, View> = {
  init: () => ({
    ok: true,
    value: {
      count: 0,
      privateValues: {
        "host-seat": "host-private",
        "android-seat": "android-private",
        "ios-seat": "ios-private",
      },
    },
  }),
  reduce: (state, action, _context: EngineContext) => action.type === "reject"
    ? { ok: false, error: { code: "invalid-action", message: "Action rejected." } }
    : { ok: true, value: { ...state, count: state.count + 1 } },
  view: (state, viewer) => ({
    count: state.count,
    ...(viewer.activeSeatId && state.privateValues[viewer.activeSeatId]
      ? { ownPrivateValue: state.privateValues[viewer.activeSeatId] }
      : {}),
  }),
};

function makeTransport(
  onCommit?: (state: State) => void,
  assignedSeats: readonly Seat[] = seats,
): AuthoritativeTransport<null, State, Action, GameViewer, View> {
  return new AuthoritativeTransport(engine, null, () => 0.5, assignedSeats, undefined, onCommit);
}

function viewerFor(seat: Seat): GameViewer {
  return {
    deviceId: seat.deviceId,
    seatIds: seats.filter(item => item.deviceId === seat.deviceId).map(item => item.id),
    activeSeatId: seat.id,
  };
}

describe("AuthoritativeTransport", () => {
  it("keeps one authoritative state while projecting private data per Android and iOS device", () => {
    const transport = makeTransport();
    const hostView = transport.getView(viewerFor(seats[0]!));
    const androidView = transport.getView(viewerFor(seats[1]!));
    const iosView = transport.getView(viewerFor(seats[2]!));

    expect(hostView).toEqual({ ok: true, value: { count: 0, ownPrivateValue: "host-private" } });
    expect(androidView).toEqual({ ok: true, value: { count: 0, ownPrivateValue: "android-private" } });
    expect(iosView).toEqual({ ok: true, value: { count: 0, ownPrivateValue: "ios-private" } });
    expect(JSON.stringify(androidView)).not.toContain("ios-private");
    expect(JSON.stringify(androidView)).not.toContain("host-private");
    expect(JSON.stringify(iosView)).not.toContain("android-private");
    expect(JSON.stringify(iosView)).not.toContain("host-private");
  });

  it("accepts actions from assigned seats on either platform and broadcasts revision changes", () => {
    const transport = makeTransport();
    const listener = vi.fn();
    transport.subscribe(listener);

    expect(transport.dispatch("android-seat", { type: "increment" }, 100)).toEqual({
      ok: true,
      value: undefined,
    });
    expect(transport.dispatch("ios-seat", { type: "increment" }, 101)).toEqual({
      ok: true,
      value: undefined,
    });
    expect(transport.revision).toBe(2);
    expect(listener).toHaveBeenNthCalledWith(1, 1);
    expect(listener).toHaveBeenNthCalledWith(2, 2);
    expect(transport.getView(viewerFor(seats[0]!))).toMatchObject({
      ok: true,
      value: { count: 2, ownPrivateValue: "host-private" },
    });
  });

  it("rejects foreign viewer assignments, missing seats, invalid times and rejected actions", () => {
    const transport = makeTransport();
    expect(transport.getView({
      deviceId: "android-device",
      seatIds: ["android-seat", "ios-seat"],
      activeSeatId: "android-seat",
    }).ok).toBe(false);
    expect(transport.getView({ deviceId: "unknown-device", seatIds: [] }).ok).toBe(false);
    expect(transport.dispatch("unknown-seat", { type: "increment" }, 10).ok).toBe(false);
    expect(transport.dispatch("android-seat", { type: "increment" }, Number.NaN).ok).toBe(false);
    expect(transport.dispatch("android-seat", { type: "reject" }, 10).ok).toBe(false);
    expect(transport.revision).toBe(0);
  });

  it("persists cloned snapshots without allowing the persistence callback to mutate live state", () => {
    let saved: State | null = null;
    const transport = makeTransport(state => {
      saved = state;
    });
    expect(transport.dispatch("android-seat", { type: "increment" }, 10).ok).toBe(true);
    if (!saved) throw new Error("The accepted state was not persisted.");
    expect(saved).toMatchObject({ count: 1 });
    Reflect.set(saved, "count", 500);
    expect(transport.getView(viewerFor(seats[1]!))).toMatchObject({
      ok: true,
      value: { count: 1, ownPrivateValue: "android-private" },
    });
  });

  it("isolates engine, persistence and subscriber failures from the authoritative action", () => {
    const onCommit = vi.fn(() => {
      throw new Error("storage unavailable");
    });
    const transport = makeTransport(onCommit);
    transport.subscribe(() => {
      throw new Error("subscriber failed");
    });
    expect(transport.dispatch("ios-seat", { type: "increment" }, 10).ok).toBe(true);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(transport.revision).toBe(1);
    expect(transport.getView(viewerFor(seats[2]!))).toMatchObject({
      ok: true,
      value: { count: 1, ownPrivateValue: "ios-private" },
    });
  });

  it("rejects duplicate or invalid seat assignments during initialization", () => {
    const invalidSeats = [
      { id: "duplicate", playerId: "player-a", deviceId: "android-device" },
      { id: "duplicate", playerId: "player-b", deviceId: "ios-device" },
    ];
    const transport = makeTransport(undefined, invalidSeats);
    expect(transport.getView(viewerFor(seats[1]!))).toMatchObject({
      ok: false,
      error: { code: "invalid-config" },
    });
    expect(transport.dispatch("android-seat", { type: "increment" }, 10)).toMatchObject({
      ok: false,
      error: { code: "invalid-config" },
    });
  });
});
