import { describe, expect, it, vi } from "vitest";
import type { GameEngine } from "@/core/game-engine";
import { dispatchLocalSnapshotAction, getLocalSnapshotView, LocalTransport } from "@/core/local-transport";
import { createViewerForDevice } from "@/core/seat";
import type { GameViewer, Seat } from "@/core/seat";

interface State {
  readonly count: number;
  readonly secret: string;
}

type Action = { readonly type: "increment" } | { readonly type: "reject" };
interface View {
  readonly count: number;
  readonly ownSecret?: string;
}

const seats: readonly Seat[] = [
  { id: "seat-a", playerId: "player-a", deviceId: "device-1" },
  { id: "seat-b", playerId: "player-b", deviceId: "device-1" },
];

const engine: GameEngine<null, State, Action, GameViewer, View> = {
  init: () => ({ ok: true, value: { count: 0, secret: "private-value" } }),
  reduce: (state, action, context) => {
    if (action.type === "reject") {
      return { ok: false, error: { code: "invalid-action", message: "Rejected." } };
    }
    if (context.seat.id !== "seat-a") {
      return { ok: false, error: { code: "not-authorized", message: "Not this seat." } };
    }
    return { ok: true, value: { ...state, count: state.count + 1 } };
  },
  view: (state, viewer) => ({
    count: state.count,
    ...(viewer.activeSeatId === "seat-a" ? { ownSecret: state.secret } : {}),
  }),
};

function makeTransport(): LocalTransport<null, State, Action, GameViewer, View> {
  return new LocalTransport(engine, null, () => 0.5, "device-1", seats);
}

describe("LocalTransport", () => {

  it("dispatches persisted snapshots through the LocalTransport authorization and commit boundary", () => {
    const savedState = { count: 4, secret: "snapshot-secret" };
    const accepted = dispatchLocalSnapshotAction(
      engine,
      null,
      "device-1",
      seats,
      savedState,
      "seat-a",
      { type: "increment" },
      123,
    );

    expect(accepted).toEqual({
      ok: true,
      value: { count: 5, secret: "snapshot-secret" },
    });
    expect(savedState).toEqual({ count: 4, secret: "snapshot-secret" });
  });

  it("projects a saved snapshot through LocalTransport with viewer-scoped data", () => {
    const savedState = { count: 6, secret: "projection-secret" };
    const projected = getLocalSnapshotView(
      engine,
      null,
      "device-1",
      seats,
      savedState,
      {
        ...createViewerForDevice(seats, "device-1"),
        activeSeatId: "seat-b",
      },
    );

    expect(projected).toEqual({ ok: true, value: { count: 6 } });
    expect(savedState).toEqual({ count: 6, secret: "projection-secret" });
    expect(JSON.stringify(projected)).not.toContain("projection-secret");
  });

  it("rejects invalid saved state before projecting it", () => {
    const projected = getLocalSnapshotView(
      engine,
      null,
      "device-1",
      seats,
      { count: -1, secret: "invalid" },
      {
        ...createViewerForDevice(seats, "device-1"),
        activeSeatId: "seat-a",
      },
      (value: unknown) => {
        const candidate = value as State;
        return candidate.count >= 0
          ? { ok: true, value: candidate }
          : { ok: false, error: { code: "invalid-state", message: "Invalid saved count." } };
      },
    );

    expect(projected).toMatchObject({
      ok: false,
      error: { code: "invalid-state", message: "Invalid saved count." },
    });
  });

  it("does not commit or mutate a persisted snapshot when LocalTransport rejects an action", () => {
    const savedState = { count: 4, secret: "snapshot-secret" };
    const rejected = dispatchLocalSnapshotAction(
      engine,
      null,
      "device-1",
      seats,
      savedState,
      "seat-b",
      { type: "increment" },
      123,
    );

    expect(rejected).toMatchObject({
      ok: false,
      error: { code: "not-authorized" },
    });
    expect(savedState).toEqual({ count: 4, secret: "snapshot-secret" });
  });

  it("preserves engine validation errors through the snapshot transport bridge", () => {
    const rejected = dispatchLocalSnapshotAction(
      engine,
      null,
      "device-1",
      seats,
      { count: 0, secret: "private" },
      "seat-a",
      { type: "reject" },
      123,
    );

    expect(rejected).toMatchObject({
      ok: false,
      error: { code: "invalid-action", message: "Rejected." },
    });
  });

  it("keeps raw state private and returns active-seat-specific projections", () => {
    const transport = makeTransport();
    const viewerA = {
      ...createViewerForDevice(seats, "device-1"),
      activeSeatId: "seat-a",
    };
    const viewerB = {
      ...createViewerForDevice(seats, "device-1"),
      activeSeatId: "seat-b",
    };

    expect(transport.getView(viewerA)).toEqual({
      ok: true,
      value: { count: 0, ownSecret: "private-value" },
    });
    expect(transport.getView(viewerB)).toEqual({
      ok: true,
      value: { count: 0 },
    });
    expect(JSON.stringify(transport.getView(viewerB))).not.toContain("private-value");
    expect("state" in transport).toBe(false);
  });

  it("hydrates a saved state and reports isolated snapshots after accepted actions", () => {
    const savedState = { count: 7, secret: "restored-private-value" };
    const onCommit = vi.fn();
    const transport = new LocalTransport(engine, null, () => 0.5, "device-1", seats, savedState, onCommit);
    const viewer = {
      ...createViewerForDevice(seats, "device-1"),
      activeSeatId: "seat-a",
    };

    expect(transport.getView(viewer)).toEqual({
      ok: true,
      value: { count: 7, ownSecret: "restored-private-value" },
    });

    expect(transport.dispatch("seat-a", { type: "increment" }, 101)).toEqual({
      ok: true,
      value: undefined,
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith({
      count: 8,
      secret: "restored-private-value",
    });

    savedState.count = 99;
    expect(transport.getView(viewer)).toEqual({
      ok: true,
      value: { count: 8, ownSecret: "restored-private-value" },
    });
  });

  it("rejects a persisted snapshot when the supplied engine validator fails", () => {
    const invalidSnapshot: State = { count: -1, secret: "invalid" };
    const transport = new LocalTransport(
      engine,
      null,
      () => 0.5,
      "device-1",
      seats,
      invalidSnapshot,
      undefined,
      (value: unknown) => {
        const candidate = value as State;
        return candidate.count >= 0
          ? { ok: true, value: candidate }
          : { ok: false, error: { code: "invalid-state", message: "Invalid saved count." } };
      },
    );
    expect(transport.getView({
      ...createViewerForDevice(seats, "device-1"),
      activeSeatId: "seat-a",
    })).toMatchObject({
      ok: false,
      error: { code: "invalid-state", message: "Invalid saved count." },
    });
    expect(transport.dispatch("seat-a", { type: "increment" }, 100).ok).toBe(false);
  });

  it("rejects a viewer that claims another device or another device's seats", () => {
    const transport = makeTransport();
    expect(transport.getView({
      deviceId: "device-2",
      seatIds: ["seat-a", "seat-b"],
      activeSeatId: "seat-a",
    }).ok).toBe(false);
    expect(transport.getView({
      deviceId: "device-1",
      seatIds: ["seat-a"],
      activeSeatId: "seat-a",
    }).ok).toBe(false);
  });

  it("accepts a valid action and publishes a revision without exposing state", () => {
    const transport = makeTransport();
    const listener = vi.fn();
    transport.subscribe(listener);

    expect(transport.dispatch("seat-a", { type: "increment" }, 100)).toEqual({
      ok: true,
      value: undefined,
    });
    expect(transport.revision).toBe(1);
    expect(listener).toHaveBeenCalledWith(1);

    const view = transport.getView({
      ...createViewerForDevice(seats, "device-1"),
      activeSeatId: "seat-a",
    });
    expect(view).toEqual({ ok: true, value: { count: 1, ownSecret: "private-value" } });
  });

  it("rejects unknown seats and invalid timestamps without changing state", () => {
    const transport = makeTransport();
    expect(transport.dispatch("missing", { type: "increment" }, 100).ok).toBe(false);
    expect(transport.dispatch("seat-a", { type: "increment" }, Number.NaN).ok).toBe(false);
    expect(transport.revision).toBe(0);
    expect(transport.getView({
      ...createViewerForDevice(seats, "device-1"),
      activeSeatId: "seat-a",
    })).toEqual({ ok: true, value: { count: 0, ownSecret: "private-value" } });
  });

  it("does not publish revisions for engine-rejected actions", () => {
    const transport = makeTransport();
    const listener = vi.fn();
    transport.subscribe(listener);

    expect(transport.dispatch("seat-a", { type: "reject" }, 100).ok).toBe(false);
    expect(transport.revision).toBe(0);
    expect(listener).not.toHaveBeenCalled();
  });

  it("isolates subscriber failures from accepted actions", () => {
    const transport = makeTransport();
    transport.subscribe(() => {
      throw new Error("subscriber failure");
    });

    expect(transport.dispatch("seat-a", { type: "increment" }, 100).ok).toBe(true);
    expect(transport.revision).toBe(1);
  });

  it("rejects invalid seat assignments and cross-device Pass & Play rosters", () => {
    const duplicateSeats = makeTransport();
    expect(duplicateSeats.getView({
      ...createViewerForDevice(seats, "device-1"),
      activeSeatId: "seat-a",
    }).ok).toBe(true);

    const invalidRoster = new LocalTransport(engine, null, () => 0.5, "device-1", [
      seats[0]!,
      seats[0]!,
    ]);
    expect(invalidRoster.getView({
      ...createViewerForDevice(seats, "device-1"),
      activeSeatId: "seat-a",
    }).ok).toBe(false);

    const crossDeviceRoster = new LocalTransport(engine, null, () => 0.5, "device-1", [
      seats[0]!,
      { id: "seat-c", playerId: "player-c", deviceId: "device-2" },
    ]);
    expect(crossDeviceRoster.dispatch("seat-a", { type: "increment" }, 100).ok).toBe(false);
  });
});
