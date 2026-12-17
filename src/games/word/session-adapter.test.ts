import { describe, expect, it } from "vitest";
import type { Player } from "@/domain/types";
import type { WordState, WordView } from "./engine";
import {
  advanceWordTurn,
  createWordSession,
  getWordSessionView,
  resolveWordTurn,
  restoreWordSession,
  startWordRound,
} from "./session-adapter";

function readWordSessionView(state: WordState): WordView {
  const projected = getWordSessionView(state);
  if (!projected.ok) throw new Error(projected.error.message);
  return projected.value;
}

function makePlayers(count: number): Pick<Player, "id">[] {
  return Array.from({ length: count }, (_, index) => ({ id: "player-" + (index + 1) }));
}

describe("Guess the Word session adapter", () => {
  it("creates the local Pass & Play seats and preserves the existing team totals", () => {
    const created = createWordSession(makePlayers(4), [2, 5]);
    expect(created).toMatchObject({
      ok: true,
      value: { phase: "ready", currentSeatIndex: 0, teamScores: [2, 5] },
    });
    if (!created.ok) return;
    expect(readWordSessionView(created.value)).toMatchObject({
      currentSeatId: "player-1",
      currentTeamIndex: 0,
      teamScores: [2, 5],
    });
  });

  it("rejects a corrupted state before projecting a view", () => {
    expect(getWordSessionView({
      schema: 1,
      gameId: "word",
      seats: [],
      currentSeatIndex: 0,
      phase: "ready",
      teamScores: [0, 0],
      lastTurnResult: null,
      lastActionAt: null,
    } as unknown as WordState)).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("restores the previous player index, team scores, and in-progress turn", () => {
    const restored = restoreWordSession(makePlayers(4), [3, 4], 2, "playing");
    expect(restored).toMatchObject({
      ok: true,
      value: { phase: "playing", currentSeatIndex: 2, teamScores: [3, 4] },
    });
    if (!restored.ok) return;
    expect(readWordSessionView(restored.value)).toMatchObject({
      currentSeatId: "player-3",
      currentTeamIndex: 0,
      teamScores: [3, 4],
    });
  });

  it("maps a saved final turn result to the ended phase for the round actions screen", () => {
    expect(restoreWordSession(makePlayers(4), [1, 2], 3, "turn-result")).toMatchObject({
      ok: true,
      value: { phase: "ended", currentSeatIndex: 3 },
    });
  });

  it("starts a fresh round at player one without resetting the team scores", () => {
    const created = createWordSession(makePlayers(4), [4, 6]);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const started = startWordRound(created.value, "player-1", 100);
    expect(started).toMatchObject({
      ok: true,
      value: { phase: "playing", currentSeatIndex: 0, teamScores: [4, 6] },
    });
  });

  it("rejects invalid legacy checkpoints and players who do not own the current turn", () => {
    expect(restoreWordSession(makePlayers(4), [-1, 0], 0, "playing")).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
    const created = createWordSession(makePlayers(4));
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const started = startWordRound(created.value, "player-1", 100);
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(resolveWordTurn(started.value, "player-2", "correct", 200)).toMatchObject({
      ok: false,
      error: { code: "not-authorized" },
    });
    const result = resolveWordTurn(started.value, "player-1", "correct", 200);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(resolveWordTurn(result.value, "player-1", "correct", 300)).toMatchObject({
      ok: false,
      error: { code: "conflict" },
    });
  });

  it("advances the authorized player and preserves the team assignment", () => {
    const created = createWordSession(makePlayers(4));
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const started = startWordRound(created.value, "player-1", 100);
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const finished = resolveWordTurn(started.value, "player-1", "correct", 200);
    expect(finished.ok).toBe(true);
    if (!finished.ok) return;
    const advanced = advanceWordTurn(finished.value, "player-1", 300);
    expect(advanced).toMatchObject({
      ok: true,
      value: { currentSeatIndex: 1, phase: "playing", teamScores: [1, 0] },
    });
  });
});
