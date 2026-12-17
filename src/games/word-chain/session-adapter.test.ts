import { describe, expect, it } from "vitest";
import type { Player } from "@/domain/types";
import type { WordChainState, WordChainView } from "./engine";
import {
  createWordChainSession,
  getWordChainRetryableValidation,
  getWordChainSessionView,
  restoreWordChainSession,
  submitWordChainSession,
} from "./session-adapter";

function readWordChainView(state: WordChainState): WordChainView {
  const projected = getWordChainSessionView(state);
  if (!projected.ok) throw new Error(projected.error.message);
  return projected.value;
}

function makePlayers(count: number): Pick<Player, "id">[] {
  return Array.from({ length: count }, (_, index) => ({
    id: "player-" + (index + 1),
  }));
}

describe("Word Chain session adapter", () => {
  it("creates an engine session with one local seat per player", () => {
    const created = createWordChainSession(makePlayers(3), "en", "apple");

    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(created.value.seats).toEqual([
      { id: "player-1", playerId: "player-1", deviceId: "fable-pass-and-play" },
      { id: "player-2", playerId: "player-2", deviceId: "fable-pass-and-play" },
      { id: "player-3", playerId: "player-3", deviceId: "fable-pass-and-play" },
    ]);
    expect(readWordChainView(created.value)).toMatchObject({
      currentSeatId: "player-1",
      isYourTurn: true,
      words: ["apple"],
    });
  });

  it("uses the engine as the sole authority for accepted words and turn rotation", () => {
    const created = createWordChainSession(makePlayers(3), "en", "apple");
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const first = submitWordChainSession(created.value, "player-1", "elephant", 100);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(readWordChainView(first.value)).toMatchObject({
      words: ["apple", "elephant"],
      currentSeatId: "player-2",
      phase: "playing",
    });

    const second = submitWordChainSession(first.value, "player-2", "tree", 200);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(readWordChainView(second.value)).toMatchObject({
      words: ["apple", "elephant", "tree"],
      currentSeatId: "player-3",
      phase: "playing",
    });
  });

  it("does not consume a turn for retryable input errors", () => {
    const created = createWordChainSession(makePlayers(2), "en", "apple");
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const result = submitWordChainSession(created.value, "player-1", "ice cream", 100);
    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "invalid-action",
        details: { validation: "multiple-words" },
      },
    });
    if (result.ok) return;

    expect(getWordChainRetryableValidation(result.error)).toBe("multiple-words");
    expect(created.value.currentSeatIndex).toBe(0);
    expect(created.value.words).toEqual(["apple"]);
  });

  it("does not allow a different player to submit for the current seat", () => {
    const created = createWordChainSession(makePlayers(2), "en", "apple");
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(submitWordChainSession(created.value, "player-2", "elephant", 100)).toMatchObject({
      ok: false,
      error: { code: "not-authorized" },
    });
  });

  it("rejects a corrupted saved state before reading the active seat", () => {
    expect(submitWordChainSession(
      {
        schema: 1,
        gameId: "word-chain",
        language: "en",
        seats: [],
        words: [],
        currentSeatIndex: 0,
        phase: "playing",
        endedBySeatId: null,
        endReason: null,
        lastActionAt: null,
      } as unknown as WordChainState,
      "player-1",
      "elephant",
      100,
    )).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("preserves the existing wrong-letter and duplicate end conditions", () => {
    const wrongLetterSession = createWordChainSession(makePlayers(2), "en", "apple");
    expect(wrongLetterSession.ok).toBe(true);
    if (!wrongLetterSession.ok) return;

    const wrongLetter = submitWordChainSession(
      wrongLetterSession.value,
      "player-1",
      "house",
      100,
    );
    expect(wrongLetter).toMatchObject({
      ok: true,
      value: {
        phase: "ended",
        endReason: "wrong-letter",
        endedBySeatId: "player-1",
      },
    });

    const duplicateSession = createWordChainSession(makePlayers(2), "en", "elephant");
    expect(duplicateSession.ok).toBe(true);
    if (!duplicateSession.ok) return;

    const first = submitWordChainSession(
      duplicateSession.value,
      "player-1",
      "tree",
      100,
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const duplicate = submitWordChainSession(
      first.value,
      "player-2",
      "ELEPHANT",
      200,
    );
    expect(duplicate).toMatchObject({
      ok: true,
      value: {
        phase: "ended",
        endReason: "duplicate",
        endedBySeatId: "player-2",
      },
    });
  });

  it("rejects invalid state before exposing a view projection", () => {
    expect(getWordChainSessionView({
      schema: 1,
      gameId: "word-chain",
      language: "en",
      seats: [],
      words: [],
      currentSeatIndex: 0,
      phase: "playing",
      endedBySeatId: null,
      endReason: null,
      lastActionAt: null,
    } as unknown as WordChainState)).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });

  it("restores a legacy saved word list by replaying the accepted history", () => {
    const restored = restoreWordChainSession(
      makePlayers(3),
      "en",
      ["apple", "elephant", "tree"],
    );

    expect(restored.ok).toBe(true);
    if (!restored.ok) return;

    expect(restored.value.words).toEqual(["apple", "elephant", "tree"]);
    expect(restored.value.currentSeatIndex).toBe(2);
    expect(readWordChainView(restored.value)).toMatchObject({
      currentSeatId: "player-3",
      phase: "playing",
    });
  });

  it("rejects a corrupted or impossible legacy word history", () => {
    expect(restoreWordChainSession(
      makePlayers(2),
      "en",
      ["apple", "house"],
    )).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });

    expect(restoreWordChainSession(
      makePlayers(2),
      "en",
      [],
    )).toMatchObject({
      ok: false,
      error: { code: "invalid-state" },
    });
  });
});
