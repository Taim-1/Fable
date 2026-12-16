import { describe, expect, it } from "vitest";
import { cloneGameValue } from "@/core/game-engine";
import { createViewerForDevice, type Seat } from "@/core/seat";
import { mostLikelyEngine, type MostLikelyState } from "./engine";

function makeSeats(count: number, deviceId = "device-1"): Seat[] {
  return Array.from({ length: count }, (_, index) => ({
    id: "seat-" + (index + 1),
    playerId: "player-" + (index + 1),
    deviceId,
  }));
}

function initialize(seats: readonly Seat[]): MostLikelyState {
  const result = mostLikelyEngine.init({ seats }, () => 0.5);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function castVote(
  state: MostLikelyState,
  targetSeatId: string,
  now: number,
): MostLikelyState {
  const currentSeat = state.seats[state.currentSeatIndex]!;
  const result = mostLikelyEngine.reduce(state, {
    type: "cast-vote",
    targetSeatId,
  }, {
    seat: currentSeat,
    now,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("Most Likely engine", () => {
  it("initializes the existing three-to-eighteen-player roster range", () => {
    expect(mostLikelyEngine.init({ seats: makeSeats(3) }, () => 0.5).ok).toBe(true);
    expect(mostLikelyEngine.init({ seats: makeSeats(18) }, () => 0.5).ok).toBe(true);
  });

  it("rejects rosters outside the supported player range and duplicate identities", () => {
    expect(mostLikelyEngine.init({ seats: makeSeats(2) }, () => 0.5).ok).toBe(false);
    expect(mostLikelyEngine.init({ seats: makeSeats(19) }, () => 0.5).ok).toBe(false);

    const duplicate = makeSeats(3);
    duplicate[2] = { ...duplicate[2]!, playerId: duplicate[0]!.playerId };
    expect(mostLikelyEngine.init({ seats: duplicate }, () => 0.5).ok).toBe(false);
  });

  it("accepts each player's vote, rotates the turn, and resolves a unique winner", () => {
    const seats = makeSeats(3);
    let state = initialize(seats);

    state = castVote(state, "seat-1", 100);
    expect(state.currentSeatIndex).toBe(1);
    expect(state.phase).toBe("voting");

    state = castVote(state, "seat-1", 200);
    expect(state.currentSeatIndex).toBe(2);
    expect(state.phase).toBe("voting");

    state = castVote(state, "seat-2", 300);
    expect(state).toMatchObject({
      phase: "ended",
      votes: ["seat-1", "seat-1", "seat-2"],
      winnerSeatIds: ["seat-1"],
      votesForWinner: 2,
      lastActionAt: 300,
    });
  });

  it("allows self-voting without a special-case rejection", () => {
    const state = initialize(makeSeats(3));
    const result = mostLikelyEngine.reduce(state, {
      type: "cast-vote",
      targetSeatId: "seat-1",
    }, {
      seat: state.seats[0]!,
      now: 100,
    });

    expect(result).toMatchObject({
      ok: true,
      value: {
        votes: ["seat-1"],
        currentSeatIndex: 1,
        phase: "voting",
      },
    });
  });

  it("reports all tied winners without awarding a unique winner", () => {
    let state = initialize(makeSeats(3));
    state = castVote(state, "seat-1", 100);
    state = castVote(state, "seat-2", 200);
    state = castVote(state, "seat-3", 300);

    const view = mostLikelyEngine.view(state, {
      deviceId: "device-1",
      seatIds: state.seats.map(seat => seat.id),
    });

    expect(view).toMatchObject({
      phase: "ended",
      currentSeatId: null,
      winnerSeatIds: ["seat-1", "seat-2", "seat-3"],
      votesForWinner: 1,
      isTie: true,
    });
  });

  it("rejects a vote from a seat that does not own the current turn", () => {
    const state = initialize(makeSeats(3));
    const result = mostLikelyEngine.reduce(state, {
      type: "cast-vote",
      targetSeatId: "seat-1",
    }, {
      seat: state.seats[1]!,
      now: 100,
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "not-authorized" },
    });
  });

  it("rejects an unknown target and leaves the ballot unchanged", () => {
    const state = initialize(makeSeats(3));
    const result = mostLikelyEngine.reduce(state, {
      type: "cast-vote",
      targetSeatId: "unknown-seat",
    }, {
      seat: state.seats[0]!,
      now: 100,
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "invalid-action" },
    });
    expect(state.votes).toEqual([]);
    expect(state.currentSeatIndex).toBe(0);
  });

  it("does not expose individual ballots in the viewer projection", () => {
    let state = initialize(makeSeats(3));
    state = castVote(state, "seat-1", 100);

    const view = mostLikelyEngine.view(state, {
      deviceId: "device-1",
      seatIds: state.seats.map(seat => seat.id),
      activeSeatId: "seat-2",
    });

    expect(view).toMatchObject({
      phase: "voting",
      currentSeatId: "seat-2",
      isYourTurn: true,
      votesCast: 1,
    });
    expect(view).not.toHaveProperty("votes");
    expect(view).not.toHaveProperty("ballots");
  });

  it("rejects actions after voting ends", () => {
    let state = initialize(makeSeats(3));
    state = castVote(state, "seat-1", 100);
    state = castVote(state, "seat-1", 200);
    state = castVote(state, "seat-2", 300);

    const result = mostLikelyEngine.reduce(state, {
      type: "cast-vote",
      targetSeatId: "seat-3",
    }, {
      seat: state.seats[2]!,
      now: 400,
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("restores as the same state after JSON cloning", () => {
    let state = initialize(makeSeats(3));
    state = castVote(state, "seat-2", 100);

    const cloned = cloneGameValue(state);
    expect(cloned.ok).toBe(true);
    if (!cloned.ok) return;

    expect(mostLikelyEngine.reduce(cloned.value, {
      type: "cast-vote",
      targetSeatId: "seat-2",
    }, {
      seat: cloned.value.seats[1]!,
      now: 200,
    })).toEqual(mostLikelyEngine.reduce(state, {
      type: "cast-vote",
      targetSeatId: "seat-2",
    }, {
      seat: state.seats[1]!,
      now: 200,
    }));
  });
});
