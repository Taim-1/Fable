import { describe, expect, it, vi } from "vitest";
import type { EngineContext, GameEngine } from "@/core/game-engine";
import { DevTransport } from "@/core/dev-transport";
import { createViewerForDevice } from "@/core/seat";
import type { GameViewer, Seat } from "@/core/seat";

interface State {
  readonly count: number;
  readonly secrets: Readonly<Record<string, string>>;
}

type Action = { readonly type: "increment" } | { readonly type: "reject" };

interface View {
  readonly count: number;
  readonly ownSecret?: string;
}

const seats: readonly Seat[] = [
  { id: "seat-a", playerId: "player-a", deviceId: "android-device" },
  { id: "seat-b", playerId: "player-b", deviceId: "ios-device" },
  { id: "seat-c", playerId: "player-c", deviceId: "ios-device" },
];

const engine: GameEngine<null, State, Action, GameViewer, View> = {
  init: () => ({
    ok: true,
    value: {
      count: 0,
      secrets: {
        "seat-a": "android-private",
        "seat-b": "ios-private-b",
        "seat-c": "ios-private-c",
      },
    },
  }),
  reduce: (state, action, _context: EngineContext) => action.type === "reject"
    ? { ok: false, error: { code: "invalid-action", message: "Rejected." } }
    : { ok: true, value: { ...state, count: state.count + 1 } },
  view: (state, viewer) => ({
    count: state.count,
    ...(viewer.activeSeatId && state.secrets[viewer.activeSeatId]
      ? { ownSecret: state.secrets[viewer.activeSeatId] }
      : {}),
  }),
};

function makeTransport(): DevTransport<null, State, Action, GameViewer, View> {
  return new DevTransport(engine, null, () => 0.5, seats);
}

describe("DevTransport", () => {
  it("simulates multiple device endpoints over one authoritative state", () => {
    const transport = makeTransport();
    const android = transport.createEndpoint("android-device");
    const ios = transport.createEndpoint("ios-device");
    const androidViewer = createViewerForDevice(seats, "android-device", "seat-a");
    const iosViewer = createViewerForDevice(seats, "ios-device", "seat-b");

    expect(android.getView(androidViewer)).toEqual({
      ok: true,
      value: { count: 0, ownSecret: "android-private" },
    });
    expect(ios.getView(iosViewer)).toEqual({
      ok: true,
      value: { count: 0, ownSecret: "ios-private-b" },
    });
    expect(JSON.stringify(ios.getView(iosViewer))).not.toContain("android-private");
    expect(JSON.stringify(android.getView(androidViewer))).not.toContain("ios-private-b");
    expect(android.getSeat("seat-a")).toEqual(seats[0]);
    expect(android.getSeat("seat-b")).toBeUndefined();
    expect(ios.getSeat("seat-a")).toBeUndefined();
  });

  it("accepts actions only from the endpoint that owns the seat and shares revisions", () => {
    const transport = makeTransport();
    const android = transport.createEndpoint("android-device");
    const ios = transport.createEndpoint("ios-device");
    const androidListener = vi.fn();
    const iosListener = vi.fn();
    android.subscribe(androidListener);
    ios.subscribe(iosListener);

    expect(android.dispatch("seat-b", { type: "increment" }, 10).ok).toBe(false);
    expect(ios.dispatch("seat-b", { type: "increment" }, 11)).toEqual({
      ok: true,
      value: undefined,
    });
    expect(transport.revision).toBe(1);
    expect(android.revision).toBe(1);
    expect(ios.revision).toBe(1);
    expect(androidListener).toHaveBeenCalledWith(1);
    expect(iosListener).toHaveBeenCalledWith(1);
    expect(android.getView(createViewerForDevice(seats, "android-device", "seat-a"))).toEqual({
      ok: true,
      value: { count: 1, ownSecret: "android-private" },
    });
  });

  it("rejects forged viewers, unassigned devices, and invalid timestamps", () => {
    const transport = makeTransport();
    const android = transport.createEndpoint("android-device");
    const stranger = transport.createEndpoint("unknown-device");

    expect(android.getView({
      deviceId: "android-device",
      seatIds: ["seat-a", "seat-b", "seat-c"],
      activeSeatId: "seat-a",
    }).ok).toBe(false);
    expect(stranger.getView({
      deviceId: "unknown-device",
      seatIds: [],
    }).ok).toBe(false);
    expect(android.dispatch("seat-a", { type: "increment" }, Number.NaN).ok).toBe(false);
    expect(transport.revision).toBe(0);
  });

  it("does not publish revisions for rejected actions and isolates subscriber errors", () => {
    const transport = makeTransport();
    const ios = transport.createEndpoint("ios-device");
    const listener = vi.fn();
    ios.subscribe(listener);
    ios.subscribe(() => {
      throw new Error("subscriber failure");
    });

    expect(ios.dispatch("seat-b", { type: "reject" }, 20).ok).toBe(false);
    expect(transport.revision).toBe(0);
    expect(listener).not.toHaveBeenCalled();

    expect(ios.dispatch("seat-b", { type: "increment" }, 21).ok).toBe(true);
    expect(transport.revision).toBe(1);
    expect(listener).toHaveBeenCalledWith(1);
  });
});
