import { describe, expect, it } from "vitest";
import { cloneGameValue } from "@/core/game-engine";
import { createViewerForDevice, type Seat } from "@/core/seat";
import { charadesEngine, type CharadesState } from "./engine";

function makeSeats(count: number, deviceId = "device-1"): Seat[] {
  return Array.from({ length: count }, (_, index) => ({
    id: "seat-" + (index + 1),
    playerId: "player-" + (index + 1),
    deviceId,
  }));
}

function initialize(seats: readonly Seat[], initialStreaks: Record<string, number> = {}): CharadesState {
  const result = charadesEngine.init({ seats, initialStreaks }, () => 0.5);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function resolve(state: CharadesState, outcome: "correct" | "incorrect" | "timeout", now: number): CharadesState {
  const seat = state.seats[state.currentSeatIndex]!;
  const result = charadesEngine.reduce(state, { type: "resolve-turn", outcome }, { seat, now });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("Charades engine", () => {
  it("initializes the existing three-to-eighteen-player roster range", () => {
    expect(charadesEngine.init({ seats: makeSeats(3) }, () => 0.5).ok).toBe(true);
    expect(charadesEngine.init({ seats: makeSeats(18) }, () => 0.5).ok).toBe(true);
  });

  it("rejects rosters outside the supported range and duplicate identities", () => {
    expect(charadesEngine.init({ seats: makeSeats(2) }, () => 0.5).ok).toBe(false);
    expect(charadesEngine.init({ seats: makeSeats(19) }, () => 0.5).ok).toBe(false);
    const duplicate = makeSeats(3);
    duplicate[2] = { ...duplicate[2]!, playerId: duplicate[0]!.playerId };
    expect(charadesEngine.init({ seats: duplicate }, () => 0.5).ok).toBe(false);
  });

  it("awards the existing one-to-three points and preserves the growing streak", () => {
    let state = initialize(makeSeats(3));
    state = resolve(state, "correct", 100);
    expect(state).toMatchObject({
      score: 1,
      streaks: { "player-1": 1, "player-2": 0, "player-3": 0 },
      phase: "turn-result",
      lastTurnResult: { outcome: "correct", points: 1, nextStreak: 1 },
      lastActionAt: 100,
    });
  });

  it("caps the streak bonus at two extra points", () => {
    const state = initialize(makeSeats(3), { "player-1": 8 });
    const result = resolve(state, "correct", 123);
    expect(result.score).toBe(3);
    expect(result.streaks["player-1"]).toBe(9);
    expect(result.lastTurnResult).toEqual({ outcome: "correct", points: 3, nextStreak: 9 });
  });

  it.each(["incorrect", "timeout"] as const)("resets the streak and awards no points on %s", outcome => {
    const state = initialize(makeSeats(3), { "player-1": 4 });
    const result = resolve(state, outcome, 200);
    expect(result.score).toBe(0);
    expect(result.streaks["player-1"]).toBe(0);
    expect(result.lastTurnResult).toEqual({ outcome, points: 0, nextStreak: 0 });
  });

  it("authorizes the active seat and advances only after the turn result", () => {
    const seats = makeSeats(3);
    const state = initialize(seats);
    const unauthorized = charadesEngine.reduce(state, { type: "resolve-turn", outcome: "correct" }, {
      seat: seats[1]!,
      now: 100,
    });
    expect(unauthorized).toMatchObject({ ok: false, error: { code: "not-authorized" } });

    const completed = resolve(state, "correct", 101);
    const advanced = charadesEngine.reduce(completed, { type: "advance-turn" }, {
      seat: seats[0]!,
      now: 102,
    });
    expect(advanced).toMatchObject({
      ok: true,
      value: { currentSeatIndex: 1, phase: "playing", lastTurnResult: null, score: 1 },
    });
  });

  it("ends after the last player's result and rejects further actions", () => {
    const seats = makeSeats(3);
    let state = initialize(seats);
    state = resolve(state, "correct", 100);
    const firstAdvance = charadesEngine.reduce(state, { type: "advance-turn" }, { seat: seats[0]!, now: 110 });
    expect(firstAdvance.ok).toBe(true);
    if (!firstAdvance.ok) return;
    state = resolve(firstAdvance.value, "correct", 200);
    const secondAdvance = charadesEngine.reduce(state, { type: "advance-turn" }, { seat: seats[1]!, now: 210 });
    expect(secondAdvance.ok).toBe(true);
    if (!secondAdvance.ok) return;
    state = resolve(secondAdvance.value, "timeout", 300);
    expect(state).toMatchObject({ phase: "ended", currentSeatIndex: 2, score: 2 });
    expect(charadesEngine.reduce(state, { type: "advance-turn" }, { seat: seats[2]!, now: 310 })).toMatchObject({
      ok: false,
      error: { code: "conflict" },
    });
  });

  it("projects one active-player streak without exposing the per-player streak map", () => {
    const seats = makeSeats(3);
    const state = initialize(seats, {
      "player-1": 5,
      "player-2": 11,
      "player-3": 2,
    });
    const viewer = {
      ...createViewerForDevice(seats, "device-1"),
      activeSeatId: "seat-1",
    };
    const view = charadesEngine.view(state, viewer);

    expect(view.currentStreak).toBe(5);
    expect(view).not.toHaveProperty("streaks");
    expect(JSON.stringify(view)).not.toContain('"player-2":11');
  });

  it("restores identically after JSON cloning", () => {
    const state = resolve(initialize(makeSeats(3)), "correct", 100);
    const cloned = cloneGameValue(state);
    expect(cloned.ok).toBe(true);
    if (!cloned.ok) return;
    expect(charadesEngine.reduce(cloned.value, { type: "advance-turn" }, {
      seat: cloned.value.seats[0]!,
      now: 200,
    })).toEqual(charadesEngine.reduce(state, { type: "advance-turn" }, {
      seat: state.seats[0]!,
      now: 200,
    }));
  });

  it("rejects malformed or internally inconsistent saved states", () => {
    expect(charadesEngine.reduce(
      { seats: null, currentSeatIndex: 0 } as unknown as CharadesState,
      { type: "resolve-turn", outcome: "correct" },
      { seat: makeSeats(3)[0]!, now: 1 },
    )).toMatchObject({ ok: false, error: { code: "invalid-state" } });

    const state = initialize(makeSeats(3));
    const corrupted = { ...state, score: -1 };
    expect(charadesEngine.reduce(corrupted, { type: "resolve-turn", outcome: "correct" }, {
      seat: state.seats[0]!, now: 2,
    })).toMatchObject({ ok: false, error: { code: "invalid-state" } });
  });
});
