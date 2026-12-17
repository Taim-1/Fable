import { describe, expect, it } from "vitest";
import type { Player } from "@/domain/types";
import type { DrawState, DrawView } from "./engine";
import {
  createDrawSession,
  finishDrawDrawing,
  getDrawSessionView,
  resolveDrawResult,
  restoreDrawSession,
  startDrawDrawing,
} from "./session-adapter";

function readDrawSessionView(state: DrawState, activeSeatIndex = state.artistSeatIndex): DrawView {
  const projected = getDrawSessionView(state, activeSeatIndex);
  if (!projected.ok) throw new Error(projected.error.message);
  return projected.value;
}

const makePlayers = (count = 3): readonly Player[] => Array.from({ length: count }, (_, index) => ({
  id: "player-" + (index + 1),
  name: "Player " + (index + 1),
}));

describe("Draw & Guess session adapter", () => {
  it("creates a fresh round without repeating the previous artist", () => {
    const created = createDrawSession(makePlayers(4), 0, () => 0);
    expect(created).toMatchObject({ ok: true, value: { phase: "ready", artistSeatIndex: 1 } });
  });

  it("rejects corrupted state and invalid viewer indexes before projecting a view", () => {
    const invalid = {
      schema: 1,
      gameId: "draw",
      seats: [],
      artistSeatIndex: 0,
      phase: "ready",
      score: 0,
      lastResult: null,
      lastActionAt: null,
    } as unknown as DrawState;
    expect(getDrawSessionView(invalid)).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });

    const created = createDrawSession(makePlayers(), null, () => 0);
    if (!created.ok) return;
    expect(getDrawSessionView(created.value, 99)).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("runs the private artist handoff, drawing, review, and result phases", () => {
    const created = createDrawSession(makePlayers(), null, () => 0);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const started = startDrawDrawing(created.value, "player-1", 100);
    expect(started).toMatchObject({ ok: true, value: { phase: "drawing" } });
    if (!started.ok) return;
    const finished = finishDrawDrawing(started.value, "player-1", 200);
    expect(finished).toMatchObject({ ok: true, value: { phase: "review" } });
    if (!finished.ok) return;
    const resolved = resolveDrawResult(finished.value, "player-1", true, 300);
    expect(resolved).toMatchObject({
      ok: true,
      value: { phase: "ended", score: 1, lastResult: { guessed: true, points: 1 } },
    });
  });

  it("restores each previous session phase with the selected artist and result score", () => {
    const players = makePlayers(3);
    expect(restoreDrawSession(players, 1, "handoff", 0))
      .toMatchObject({ ok: true, value: { phase: "ready", artistSeatIndex: 1 } });
    expect(restoreDrawSession(players, 1, "reveal-confirm", 0))
      .toMatchObject({ ok: true, value: { phase: "ready", artistSeatIndex: 1 } });
    expect(restoreDrawSession(players, 1, "reveal", 0))
      .toMatchObject({ ok: true, value: { phase: "ready", artistSeatIndex: 1 } });
    expect(restoreDrawSession(players, 1, "drawing", 0))
      .toMatchObject({ ok: true, value: { phase: "drawing", artistSeatIndex: 1 } });
    expect(restoreDrawSession(players, 1, "draw-review", 0))
      .toMatchObject({ ok: true, value: { phase: "review", artistSeatIndex: 1 } });
    expect(restoreDrawSession(players, 1, "result", 1))
      .toMatchObject({ ok: true, value: { phase: "ended", artistSeatIndex: 1, score: 1, lastResult: { guessed: true } } });
    expect(restoreDrawSession(players, 1, "result", 0))
      .toMatchObject({ ok: true, value: { phase: "ended", score: 0, lastResult: { guessed: false } } });
  });

  it("rejects malformed checkpoints and non-artist actions", () => {
    expect(restoreDrawSession(makePlayers(3), 9, "drawing", 0)).toMatchObject({
      ok: false, error: { code: "invalid-state" },
    });
    expect(restoreDrawSession(makePlayers(3), 0, "drawing", 2)).toMatchObject({
      ok: false, error: { code: "invalid-state" },
    });
    const created = createDrawSession(makePlayers(), null, () => 0);
    if (!created.ok) return;
    expect(startDrawDrawing(created.value, "player-2", 100)).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
  });

  it("projects controls only to the active artist seat", () => {
    const created = createDrawSession(makePlayers(), null, () => 0);
    if (!created.ok) return;
    expect(readDrawSessionView(created.value, 0).canStart).toBe(true);
    expect(readDrawSessionView(created.value, 1).canStart).toBe(false);
  });
});
