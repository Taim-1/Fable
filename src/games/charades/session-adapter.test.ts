import { describe, expect, it } from "vitest";
import type { Player } from "@/domain/types";
import type { CharadesState, CharadesView } from "./engine";
import {
  advanceCharadesTurn,
  createCharadesSession,
  getCharadesSessionView,
  resolveCharadesTurn,
  restoreCharadesSession,
} from "./session-adapter";

function readCharadesView(state: CharadesState): CharadesView {
  const projected = getCharadesSessionView(state);
  if (!projected.ok) throw new Error(projected.error.message);
  return projected.value;
}

function makePlayers(count: number): Pick<Player, "id">[] {
  return Array.from({ length: count }, (_, index) => ({ id: "player-" + (index + 1) }));
}

describe("Charades session adapter", () => {
  it("creates one Pass & Play seat per player and exposes the active turn", () => {
    const created = createCharadesSession(makePlayers(3));
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.value.seats).toEqual([
      { id: "player-1", playerId: "player-1", deviceId: "fable-pass-and-play" },
      { id: "player-2", playerId: "player-2", deviceId: "fable-pass-and-play" },
      { id: "player-3", playerId: "player-3", deviceId: "fable-pass-and-play" },
    ]);
    expect(readCharadesView(created.value)).toMatchObject({
      phase: "playing",
      currentSeatId: "player-1",
      currentSeatIndex: 0,
      isYourTurn: true,
      score: 0,
      currentStreak: 0,
    });
  });

  it("rejects a corrupted state before exposing a view", () => {
    expect(getCharadesSessionView({
      schema: 1,
      gameId: "charades",
      seats: [],
      currentSeatIndex: 0,
      phase: "playing",
      score: 0,
      streaks: {},
      lastTurnResult: null,
      lastActionAt: null,
    } as unknown as CharadesState)).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("uses the engine as the sole authority for scoring, streaks, and turn rotation", () => {
    const created = createCharadesSession(makePlayers(3));
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const first = resolveCharadesTurn(created.value, "player-1", "correct", 100);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(readCharadesView(first.value)).toMatchObject({
      phase: "turn-result",
      currentSeatId: "player-1",
      score: 1,
      currentStreak: 1,
      turnResult: { outcome: "correct", points: 1, nextStreak: 1 },
      canAdvance: true,
    });
    const second = advanceCharadesTurn(first.value, "player-1", 200);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(readCharadesView(second.value)).toMatchObject({
      phase: "playing",
      currentSeatId: "player-2",
      currentSeatIndex: 1,
      score: 1,
    });
  });

  it("carries streaks between rounds without carrying the current round score", () => {
    const created = createCharadesSession(makePlayers(3), { "player-1": 3 });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.value.score).toBe(0);
    const resolved = resolveCharadesTurn(created.value, "player-1", "correct", 100);
    expect(resolved).toMatchObject({
      ok: true,
      value: { score: 3, streaks: { "player-1": 4 } },
    });
  });

  it("restores a legacy in-progress checkpoint including score, streaks, and player index", () => {
    const restored = restoreCharadesSession(
      makePlayers(3),
      { "player-1": 2, "player-2": 1 },
      4,
      1,
      "turn-result",
    );
    expect(restored).toMatchObject({
      ok: true,
      value: {
        currentSeatIndex: 1,
        phase: "turn-result",
        score: 4,
        streaks: { "player-1": 2, "player-2": 1, "player-3": 0 },
        lastTurnResult: { outcome: "legacy", points: 0, nextStreak: 1 },
      },
    });
  });

  it("resets invalid legacy streak values and rejects impossible saved indexes", () => {
    const restored = restoreCharadesSession(
      makePlayers(3),
      { "player-1": -3, "player-2": Number.NaN },
      0,
      0,
      "playing",
    );
    expect(restored).toMatchObject({
      ok: true,
      value: { streaks: { "player-1": 0, "player-2": 0, "player-3": 0 } },
    });
    expect(restoreCharadesSession(makePlayers(3), {}, 0, 3, "playing")).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("rejects non-current players and duplicate turn submissions", () => {
    const created = createCharadesSession(makePlayers(3));
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(resolveCharadesTurn(created.value, "player-2", "correct", 100)).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
    const result = resolveCharadesTurn(created.value, "player-1", "timeout", 100);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(resolveCharadesTurn(result.value, "player-1", "correct", 200)).toMatchObject({
      ok: false, error: { code: "conflict" },
    });
  });

  it("never advances past the final player", () => {
    let state = createCharadesSession(makePlayers(3));
    expect(state.ok).toBe(true);
    if (!state.ok) return;
    let first = resolveCharadesTurn(state.value, "player-1", "incorrect", 100);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    let second = advanceCharadesTurn(first.value, "player-1", 110);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    first = resolveCharadesTurn(second.value, "player-2", "incorrect", 200);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    second = advanceCharadesTurn(first.value, "player-2", 210);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    first = resolveCharadesTurn(second.value, "player-3", "timeout", 300);
    expect(first).toMatchObject({ ok: true, value: { phase: "ended", currentSeatIndex: 2 } });
  });
});
