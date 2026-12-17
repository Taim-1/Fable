import { describe, expect, it } from "vitest";
import type { Player } from "@/domain/types";
import type { OutsideState, OutsideView } from "./engine";
import {
  advanceOutsideHandoff,
  createOutsideSession,
  getOutsideSessionView,
  restoreOutsideSession,
  startOutsideRound,
  startOutsideVoting,
  submitOutsideGuess,
  submitOutsideVote,
} from "./session-adapter";

function readOutsideSessionView(state: OutsideState, activeSeatIndex = state.currentSeatIndex): OutsideView {
  const projected = getOutsideSessionView(state, activeSeatIndex);
  if (!projected.ok) throw new Error(projected.error.message);
  return projected.value;
}

function makePlayers(count = 4): readonly Pick<Player, "id">[] {
  return Array.from({ length: count }, (_, index) => ({ id: "player-" + (index + 1) }));
}

function completeHandoffs(players: readonly Pick<Player, "id">[], initial: OutsideState): OutsideState {
  const started = startOutsideRound(initial, players[0]!.id, 100);
  if (!started.ok) throw new Error(started.error.message);
  let state = started.value;
  for (let index = 0; index < players.length; index += 1) {
    const result = advanceOutsideHandoff(state, players[index]!.id, 200 + index);
    if (!result.ok) throw new Error(result.error.message);
    state = result.value;
  }
  return state;
}

describe("Outside the Story session adapter", () => {
  it("creates Pass & Play seats and exposes only the active player's card", () => {
    const players = makePlayers(4);
    const created = createOutsideSession(players, "Moon Lantern", "en", null, () => 0);
    expect(created).toMatchObject({ ok: true, value: { outsiderSeatIndex: 0, phase: "ready" } });
    if (!created.ok) return;

    const started = startOutsideRound(created.value, "player-1", 100);
    expect(started).toMatchObject({ ok: true, value: { phase: "private-handoff" } });
    if (!started.ok) return;
    expect(readOutsideSessionView(started.value)).toMatchObject({
      privateWord: null, isOutsider: true, isYourTurn: true,
    });

    const next = advanceOutsideHandoff(started.value, "player-1", 200);
    if (!next.ok) return;
    expect(readOutsideSessionView(next.value)).toMatchObject({
      privateWord: "Moon Lantern", isOutsider: false, currentSeatId: "player-2",
    });
  });

  it("rejects corrupted checkpoints before action or view processing", () => {
    const invalid = {
      schema: 1,
      gameId: "outside",
      seats: [],
      secretWord: "Moon Lantern",
      language: "en",
      outsiderSeatIndex: 0,
      currentSeatIndex: 0,
      phase: "ready",
      completedHandoffs: 0,
      votes: [],
      voteOutcome: null,
      guessResult: null,
      score: 0,
      lastActionAt: null,
    } as unknown as OutsideState;
    expect(getOutsideSessionView(invalid)).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
    expect(startOutsideRound(invalid, "player-1", 100)).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("uses the engine for the entire handoff, vote, and final-guess flow", () => {
    const players = makePlayers(4);
    const created = createOutsideSession(players, "Moon Lantern", "en", 0, () => 0);
    if (!created.ok) return;
    const discussion = completeHandoffs(players, created.value);
    const voting = startOutsideVoting(discussion, "player-1", 300);
    if (!voting.ok) return;

    let state = voting.value;
    for (const [voter, target] of [
      ["player-1", "player-2"],
      ["player-2", "player-1"],
      ["player-3", "player-2"],
      ["player-4", "player-2"],
    ] as const) {
      const result = submitOutsideVote(state, voter, target, 400);
      if (!result.ok) return;
      state = result.value;
    }

    expect(state.phase).toBe("final-guess");
    expect(submitOutsideGuess(state, "player-2", "moon lantern", 500)).toMatchObject({
      ok: true,
      value: { phase: "ended", score: 9, guessResult: { correct: true, points: 3 } },
    });
  });

  it("restores legacy intro, handoff, reveal, discussion, voting, guess, and result checkpoints", () => {
    const players = makePlayers(4);
    const base = {
      outsiderIndex: 1,
      currentSeatIndex: 0,
      votes: [] as number[],
      voteIndex: 0,
      score: 0,
      guess: "",
    };
    expect(restoreOutsideSession(players, "Moon Lantern", "en", { ...base, phase: "intro" }))
      .toMatchObject({ ok: true, value: { phase: "ready", outsiderSeatIndex: 1 } });
    expect(restoreOutsideSession(players, "Moon Lantern", "en", { ...base, phase: "handoff" }))
      .toMatchObject({ ok: true, value: { phase: "private-handoff", currentSeatIndex: 0 } });
    expect(restoreOutsideSession(players, "Moon Lantern", "en", {
      ...base, phase: "reveal", currentSeatIndex: 1,
    })).toMatchObject({ ok: true, value: { phase: "private-handoff", currentSeatIndex: 1, completedHandoffs: 1 } });
    expect(restoreOutsideSession(players, "Moon Lantern", "en", { ...base, phase: "discussion" }))
      .toMatchObject({ ok: true, value: { phase: "discussion", completedHandoffs: 4 } });
    expect(restoreOutsideSession(players, "Moon Lantern", "en", {
      ...base, phase: "vote-handoff", votes: [1], voteIndex: 1,
    })).toMatchObject({ ok: true, value: { phase: "voting", votes: ["player-2"], currentSeatIndex: 1 } });
    expect(restoreOutsideSession(players, "Moon Lantern", "en", {
      ...base, phase: "vote", votes: [1], voteIndex: 1,
    })).toMatchObject({ ok: true, value: { phase: "voting", currentSeatIndex: 1 } });
    expect(restoreOutsideSession(players, "Moon Lantern", "en", {
      ...base, phase: "guess", votes: [1, 0, 1, 1], voteIndex: 3, score: 6,
    })).toMatchObject({ ok: true, value: { phase: "final-guess", score: 6 } });
    expect(restoreOutsideSession(players, "Moon Lantern", "en", {
      ...base, phase: "result", votes: [1, 0, 1, 1], voteIndex: 3, score: 9, guess: "Moon Lantern",
    })).toMatchObject({
      ok: true, value: { phase: "ended", score: 9, guessResult: { correct: true, points: 3 } },
    });
  });

  it("rejects invalid legacy ballot data and unauthorized player actions", () => {
    const players = makePlayers(4);
    expect(restoreOutsideSession(players, "Moon Lantern", "en", {
      outsiderIndex: 1, currentSeatIndex: 0, votes: [9], voteIndex: 1, phase: "vote-handoff", score: 0,
    })).toMatchObject({ ok: false, error: { code: "invalid-state" } });
    const created = createOutsideSession(players, "Moon Lantern", "en", null, () => 0);
    if (!created.ok) return;
    const started = startOutsideRound(created.value, "player-1", 100);
    if (!started.ok) return;
    expect(advanceOutsideHandoff(started.value, "player-3", 200)).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
  });
});
