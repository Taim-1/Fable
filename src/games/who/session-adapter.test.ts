import { describe, expect, it } from "vitest";
import type { Player } from "@/domain/types";
import type { WhoState, WhoView } from "./engine";
import {
  advanceWhoHandoff,
  askWhoQuestion,
  createWhoSession,
  getWhoSessionView,
  restoreWhoSession,
  startWhoRound,
} from "./session-adapter";

function readWhoSessionView(state: WhoState, activeSeatIndex = state.currentSeatIndex): WhoView {
  const projected = getWhoSessionView(state, activeSeatIndex);
  if (!projected.ok) throw new Error(projected.error.message);
  return projected.value;
}

const makePlayers = (count = 4): readonly Player[] => Array.from({ length: count }, (_, index) => ({
  id: "player-" + (index + 1),
  name: "Player " + (index + 1),
}));

describe("Who Am I? session adapter", () => {
  it("creates the engine using a seeded random source and skips the previous identity player", () => {
    const created = createWhoSession(makePlayers(), "Café", "en", 0, () => 0);
    expect(created).toMatchObject({ ok: true, value: { identitySeatIndex: 1, phase: "ready" } });
  });

  it("starts and advances the old pass-and-play handoff sequence", () => {
    const created = createWhoSession(makePlayers(3), "planet", "en", null, () => 0);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const started = startWhoRound(created.value, "player-1", 100);
    expect(started).toMatchObject({ ok: true, value: { phase: "private-handoff", currentSeatIndex: 1 } });
    if (!started.ok) return;
    const firstView = readWhoSessionView(started.value);
    expect(firstView.privateIdentity).toBe("planet");
    const first = advanceWhoHandoff(started.value, "player-2", 200);
    expect(first).toMatchObject({ ok: true, value: { phase: "private-handoff", currentSeatIndex: 2, completedHandoffs: 1 } });
    if (!first.ok) return;
    const second = advanceWhoHandoff(first.value, "player-3", 300);
    expect(second).toMatchObject({ ok: true, value: { phase: "question", currentSeatIndex: 0, completedHandoffs: 2 } });
    if (!second.ok) return;
    const asked = askWhoQuestion(second.value, "player-1", "Is it a planet?", 400);
    expect(asked).toMatchObject({ ok: true, value: { phase: "answer", currentQuestion: "Is it a planet?" } });
  });

  it("restores checkpoints from each old Who Am I? phase", () => {
    const base = {
      identitySeatIndex: 0,
      currentSeatIndex: 1,
      privatePassCount: 0,
      questionCount: 0,
      score: 0,
      currentQuestion: "",
      response: null,
    };
    expect(restoreWhoSession(makePlayers(3), "planet", "en", { ...base, phase: "intro" }))
      .toMatchObject({ ok: true, value: { phase: "ready", identitySeatIndex: 0 } });
    expect(restoreWhoSession(makePlayers(3), "planet", "en", { ...base, phase: "reveal" }))
      .toMatchObject({ ok: true, value: { phase: "private-handoff", currentSeatIndex: 1 } });
    expect(restoreWhoSession(makePlayers(3), "planet", "en", { ...base, phase: "who-question", privatePassCount: 2 }))
      .toMatchObject({ ok: true, value: { phase: "question", currentSeatIndex: 0 } });
    expect(restoreWhoSession(makePlayers(3), "planet", "en", {
      ...base, phase: "who-answer", privatePassCount: 2, questionCount: 2, currentQuestion: "Is it alive?",
    })).toMatchObject({ ok: true, value: { phase: "answer", questionCount: 2, currentQuestion: "Is it alive?" } });
    expect(restoreWhoSession(makePlayers(3), "planet", "en", {
      ...base, phase: "who-response", privatePassCount: 2, questionCount: 1, currentQuestion: "Is it alive?", response: false,
    })).toMatchObject({ ok: true, value: { phase: "response", questionCount: 1, lastResponse: false } });
    expect(restoreWhoSession(makePlayers(3), "planet", "en", {
      ...base, phase: "who-guess", privatePassCount: 2, questionCount: 5,
    })).toMatchObject({ ok: true, value: { phase: "final-guess", questionCount: 5 } });
    expect(restoreWhoSession(makePlayers(3), "planet", "en", {
      ...base, phase: "result", privatePassCount: 2, questionCount: 5, score: 3, guess: "planet",
    })).toMatchObject({ ok: true, value: { phase: "ended", score: 3, lastGuessResult: { correct: true, points: 3 } } });
  });

  it("rejects malformed saved progress and unauthorized player actions", () => {
    expect(restoreWhoSession(makePlayers(3), "planet", "en", {
      identitySeatIndex: 0, currentSeatIndex: 2, privatePassCount: 0,
      questionCount: 0, phase: "reveal", score: 0,
    })).toMatchObject({ ok: false, error: { code: "invalid-state" } });
    const created = createWhoSession(makePlayers(3), "planet", "en", null, () => 0);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const started = startWhoRound(created.value, "player-1", 100);
    if (!started.ok) return;
    expect(advanceWhoHandoff(started.value, "player-3", 200)).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
    expect(startWhoRound(started.value, "player-2", 300)).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
  });

  it("rejects corrupted state before returning a view", () => {
    expect(getWhoSessionView({
      schema: 1,
      gameId: "who",
      seats: [],
      identity: "planet",
      language: "en",
      identitySeatIndex: 0,
      currentSeatIndex: 0,
      phase: "ready",
      completedHandoffs: 0,
      questionCount: 0,
      currentQuestion: null,
      lastResponse: null,
      score: 0,
      lastGuessResult: null,
      lastActionAt: null,
    } as unknown as WhoState)).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("allows only the active authorized seat to receive a private identity projection", () => {
    const created = createWhoSession(makePlayers(3), "planet", "en", null, () => 0);
    if (!created.ok) return;
    const started = startWhoRound(created.value, "player-1", 100);
    if (!started.ok) return;
    expect(readWhoSessionView(started.value, 1).privateIdentity).toBe("planet");
    expect(readWhoSessionView(started.value, 0).privateIdentity).toBeNull();
    expect(readWhoSessionView(started.value, 2).privateIdentity).toBeNull();
  });
});
