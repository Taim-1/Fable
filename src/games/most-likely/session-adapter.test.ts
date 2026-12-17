import { describe, expect, it } from "vitest";
import type { Player } from "@/domain/types";
import type { MostLikelyState, MostLikelyView } from "./engine";
import {
  createMostLikelySession,
  getMostLikelySessionView,
  restoreMostLikelySession,
  submitMostLikelyVote,
} from "./session-adapter";

function readMostLikelyView(state: MostLikelyState): MostLikelyView {
  const projected = getMostLikelySessionView(state);
  if (!projected.ok) throw new Error(projected.error.message);
  return projected.value;
}

function makePlayers(count: number): Pick<Player, "id">[] {
  return Array.from({ length: count }, (_, index) => ({
    id: "player-" + (index + 1),
  }));
}

describe("Most Likely session adapter", () => {
  it("creates a local pass-and-play seat for each player", () => {
    const created = createMostLikelySession(makePlayers(3));

    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(created.value.seats).toEqual([
      { id: "player-1", playerId: "player-1", deviceId: "fable-pass-and-play" },
      { id: "player-2", playerId: "player-2", deviceId: "fable-pass-and-play" },
      { id: "player-3", playerId: "player-3", deviceId: "fable-pass-and-play" },
    ]);
    expect(readMostLikelyView(created.value)).toMatchObject({
      phase: "voting",
      currentSeatId: "player-1",
      isYourTurn: true,
      votesCast: 0,
    });
  });

  it("uses the engine as the sole authority for votes and turn rotation", () => {
    const created = createMostLikelySession(makePlayers(3));
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const first = submitMostLikelyVote(created.value, "player-1", "player-2", 100);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(readMostLikelyView(first.value)).toMatchObject({
      phase: "voting",
      currentSeatId: "player-2",
      votesCast: 1,
    });

    const second = submitMostLikelyVote(first.value, "player-2", "player-2", 200);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(readMostLikelyView(second.value)).toMatchObject({
      phase: "voting",
      currentSeatId: "player-3",
      votesCast: 2,
    });

    const third = submitMostLikelyVote(second.value, "player-3", "player-2", 300);
    expect(third.ok).toBe(true);
    if (!third.ok) return;
    expect(readMostLikelyView(third.value)).toMatchObject({
      phase: "ended",
      currentSeatId: null,
      winnerSeatIds: ["player-2"],
      votesForWinner: 3,
      isTie: false,
    });
  });

  it("preserves self-voting in the one-phone session", () => {
    const created = createMostLikelySession(makePlayers(3));
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const result = submitMostLikelyVote(created.value, "player-1", "player-1", 100);
    expect(result).toMatchObject({
      ok: true,
      value: { votes: ["player-1"], currentSeatIndex: 1, phase: "voting" },
    });
  });

  it("preserves tied outcomes without selecting an arbitrary winner", () => {
    const created = createMostLikelySession(makePlayers(3));
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    let state = created.value;
    for (let index = 0; index < 3; index += 1) {
      const result = submitMostLikelyVote(
        state,
        "player-" + (index + 1),
        "player-" + (index + 1),
        (index + 1) * 100,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      state = result.value;
    }

    expect(readMostLikelyView(state)).toMatchObject({
      phase: "ended",
      winnerSeatIds: ["player-1", "player-2", "player-3"],
      votesForWinner: 1,
      isTie: true,
    });
  });

  it("rejects a player who does not own the current voting turn", () => {
    const created = createMostLikelySession(makePlayers(3));
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(submitMostLikelyVote(
      created.value,
      "player-2",
      "player-1",
      100,
    )).toMatchObject({
      ok: false,
      error: { code: "not-authorized" },
    });
  });

  it("rejects a corrupted engine checkpoint without throwing", () => {
    expect(submitMostLikelyVote(
      { seats: null, currentSeatIndex: 0 } as unknown as import("./engine").MostLikelyState,
      "player-1",
      "player-2",
      100,
    )).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("rejects corrupted saved state before projecting a view", () => {
    expect(getMostLikelySessionView({
      schema: 1,
      gameId: "most-likely",
      seats: [],
      votes: [],
      currentSeatIndex: 0,
      phase: "voting",
      winnerSeatIds: [],
      votesForWinner: 0,
      lastActionAt: null,
    } as unknown as MostLikelyState)).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("restores an old index-based ballot checkpoint", () => {
    const restored = restoreMostLikelySession(
      makePlayers(3),
      [1, 1],
    );

    expect(restored.ok).toBe(true);
    if (!restored.ok) return;

    expect(restored.value.votes).toEqual(["player-2", "player-2"]);
    expect(restored.value.currentSeatIndex).toBe(2);
    expect(readMostLikelyView(restored.value)).toMatchObject({
      phase: "voting",
      currentSeatId: "player-3",
      votesCast: 2,
    });
  });

  it("rejects an impossible old ballot checkpoint", () => {
    expect(restoreMostLikelySession(makePlayers(3), [0, 9])).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
    expect(restoreMostLikelySession(makePlayers(3), [0, 1, 2, 0])).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });
});
