import { describe, expect, it } from "vitest";
import { cloneGameValue } from "@/core/game-engine";
import type { Seat } from "@/core/seat";
import { wordEngine, type WordState } from "./engine";

function makeSeats(count: number, deviceId = "device-1"): Seat[] {
  return Array.from({ length: count }, (_, index) => ({
    id: "seat-" + (index + 1),
    playerId: "player-" + (index + 1),
    deviceId,
  }));
}

function initialize(seats: readonly Seat[], teamScores: readonly [number, number] = [0, 0]): WordState {
  const result = wordEngine.init({ seats, initialTeamScores: teamScores }, () => 0.5);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function transition(
  state: WordState,
  action: Parameters<typeof wordEngine.reduce>[1],
  seat: Seat,
  now: number,
): WordState {
  const result = wordEngine.reduce(state, action, { seat, now });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("Guess the Word engine", () => {
  it("initializes the existing four-to-twenty-player roster range", () => {
    expect(wordEngine.init({ seats: makeSeats(4) }, () => 0.5).ok).toBe(true);
    expect(wordEngine.init({ seats: makeSeats(20) }, () => 0.5).ok).toBe(true);
  });

  it("rejects unsupported rosters, duplicate identities, and invalid team scores", () => {
    expect(wordEngine.init({ seats: makeSeats(3) }, () => 0.5).ok).toBe(false);
    expect(wordEngine.init({ seats: makeSeats(21) }, () => 0.5).ok).toBe(false);
    const duplicate = makeSeats(4);
    duplicate[3] = { ...duplicate[3]!, playerId: duplicate[0]!.playerId };
    expect(wordEngine.init({ seats: duplicate }, () => 0.5).ok).toBe(false);
    expect(wordEngine.init({ seats: makeSeats(4), initialTeamScores: [-1, 0] }, () => 0.5).ok).toBe(false);
  });

  it("assigns alternating players to the same two teams and awards one point for a correct result", () => {
    const seats = makeSeats(4);
    let state = transition(initialize(seats), { type: "start-round" }, seats[0]!, 1);
    state = transition(state, { type: "resolve-turn", outcome: "correct" }, seats[0]!, 2);
    expect(state).toMatchObject({
      phase: "turn-result",
      currentSeatIndex: 0,
      teamScores: [1, 0],
      lastTurnResult: { outcome: "correct", teamIndex: 0, points: 1 },
    });

    state = transition(state, { type: "advance-turn" }, seats[0]!, 3);
    state = transition(state, { type: "resolve-turn", outcome: "correct" }, seats[1]!, 4);
    expect(state.teamScores).toEqual([1, 1]);
    expect(state.lastTurnResult).toEqual({ outcome: "correct", teamIndex: 1, points: 1 });
  });

  it.each(["incorrect", "timeout"] as const)("awards no points after %s", outcome => {
    const seats = makeSeats(4);
    let state = transition(initialize(seats), { type: "start-round" }, seats[0]!, 1);
    state = transition(state, { type: "resolve-turn", outcome }, seats[0]!, 2);
    expect(state.teamScores).toEqual([0, 0]);
    expect(state.lastTurnResult).toEqual({ outcome, teamIndex: 0, points: 0 });
  });

  it("ends after the final player's turn and retains both totals when the next round starts", () => {
    const seats = makeSeats(4);
    let state = transition(initialize(seats, [4, 7]), { type: "start-round" }, seats[0]!, 1);
    for (let index = 0; index < seats.length; index += 1) {
      state = transition(state, { type: "resolve-turn", outcome: "correct" }, seats[index]!, index * 10 + 2);
      if (index < seats.length - 1) {
        state = transition(state, { type: "advance-turn" }, seats[index]!, index * 10 + 3);
      }
    }
    expect(state).toMatchObject({ phase: "ended", currentSeatIndex: 3, teamScores: [6, 9] });

    state = transition(state, { type: "start-round" }, seats[0]!, 100);
    expect(state).toMatchObject({
      phase: "playing",
      currentSeatIndex: 0,
      teamScores: [6, 9],
      lastTurnResult: null,
    });
  });

  it("rejects actions from other players, duplicate results, and invalid turn changes", () => {
    const seats = makeSeats(4);
    const state = transition(initialize(seats), { type: "start-round" }, seats[0]!, 1);
    expect(wordEngine.reduce(state, { type: "resolve-turn", outcome: "correct" }, {
      seat: seats[1]!, now: 2,
    })).toMatchObject({ ok: false, error: { code: "not-authorized" } });

    const completed = transition(state, { type: "resolve-turn", outcome: "correct" }, seats[0]!, 3);
    expect(wordEngine.reduce(completed, { type: "resolve-turn", outcome: "correct" }, {
      seat: seats[0]!, now: 4,
    })).toMatchObject({ ok: false, error: { code: "conflict" } });
    expect(wordEngine.reduce(state, { type: "advance-turn" }, {
      seat: seats[0]!, now: 5,
    })).toMatchObject({ ok: false, error: { code: "conflict" } });
  });

  it("restores JSON-cloned state and rejects malformed checkpoints", () => {
    const seats = makeSeats(4);
    const state = transition(initialize(seats), { type: "start-round" }, seats[0]!, 1);
    const cloned = cloneGameValue(state);
    expect(cloned.ok).toBe(true);
    if (!cloned.ok) return;
    expect(wordEngine.reduce(cloned.value, { type: "resolve-turn", outcome: "correct" }, {
      seat: cloned.value.seats[0]!, now: 2,
    })).toEqual(wordEngine.reduce(state, { type: "resolve-turn", outcome: "correct" }, {
      seat: state.seats[0]!, now: 2,
    }));

    expect(wordEngine.reduce(
      { seats: null, currentSeatIndex: 0 } as unknown as WordState,
      { type: "start-round" },
      { seat: seats[0]!, now: 3 },
    )).toMatchObject({ ok: false, error: { code: "invalid-state" } });
  });
});
