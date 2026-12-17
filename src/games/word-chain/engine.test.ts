import { describe, expect, it } from "vitest";
import { cloneGameValue } from "@/core/game-engine";
import { createViewerForDevice, type Seat } from "@/core/seat";
import { wordChainEngine, type WordChainConfig, type WordChainState } from "./engine";

function makeSeats(count: number, deviceId = "device-1"): Seat[] {
  return Array.from({ length: count }, (_, index) => ({
    id: "seat-" + (index + 1),
    playerId: "player-" + (index + 1),
    deviceId,
  }));
}

function initialize(seats: readonly Seat[], firstWord = "apple"): WordChainState {
  const result = wordChainEngine.init(
    { language: "en", seats, firstWord },
    () => 0.25,
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("Word Chain engine", () => {
  it("initializes supported two-player and eighteen-player rosters", () => {
    expect(wordChainEngine.init({
      language: "en",
      seats: makeSeats(2),
      firstWord: "apple",
    }, () => 0.5).ok).toBe(true);

    expect(wordChainEngine.init({
      language: "en",
      seats: makeSeats(18),
      firstWord: "apple",
    }, () => 0.5).ok).toBe(true);
  });

  it("rejects roster sizes outside the existing game's limits and duplicate identities", () => {
    expect(wordChainEngine.init({
      language: "en",
      seats: makeSeats(1),
      firstWord: "apple",
    }, () => 0.5).ok).toBe(false);

    expect(wordChainEngine.init({
      language: "en",
      seats: makeSeats(19),
      firstWord: "apple",
    }, () => 0.5).ok).toBe(false);

    const duplicate = makeSeats(2);
    duplicate[1] = { ...duplicate[1]!, playerId: duplicate[0]!.playerId };
    expect(wordChainEngine.init({
      language: "en",
      seats: duplicate,
      firstWord: "apple",
    }, () => 0.5).ok).toBe(false);
  });

  it("rejects an invalid first word instead of creating a malformed state", () => {
    const config: WordChainConfig = {
      language: "en",
      seats: makeSeats(2),
      firstWord: "ice cream",
    };
    expect(wordChainEngine.init(config, () => 0.5).ok).toBe(false);
  });

  it("accepts a valid word, advances the seat, and uses the supplied timestamp", () => {
    const state = initialize(makeSeats(2));
    const result = wordChainEngine.reduce(state, {
      type: "submit-word",
      word: "elephant",
    }, {
      seat: state.seats[0]!,
      now: 1234,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.words).toEqual(["apple", "elephant"]);
    expect(result.value.currentSeatIndex).toBe(1);
    expect(result.value.lastActionAt).toBe(1234);
  });

  it("rejects an action from a seat that does not own the current turn", () => {
    const state = initialize(makeSeats(2));
    const result = wordChainEngine.reduce(state, {
      type: "submit-word",
      word: "elephant",
    }, {
      seat: state.seats[1]!,
      now: 100,
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "not-authorized" },
    });
  });

  it("rejects a forged current seat with a mismatched player identity", () => {
    const state = initialize(makeSeats(2));
    const result = wordChainEngine.reduce(state, {
      type: "submit-word",
      word: "elephant",
    }, {
      seat: { ...state.seats[0]!, playerId: "another-player" },
      now: 100,
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "not-authorized" },
    });
  });

  it("keeps recoverable formatting errors from consuming a turn", () => {
    const state = initialize(makeSeats(2));
    const result = wordChainEngine.reduce(state, {
      type: "submit-word",
      word: "ice cream",
    }, {
      seat: state.seats[0]!,
      now: 100,
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "invalid-action",
        details: { validation: "multiple-words" },
      },
    });
    expect(state.phase).toBe("playing");
    expect(state.currentSeatIndex).toBe(0);
    expect(state.words).toEqual(["apple"]);
  });

  it("ends the round on a wrong starting letter without inventing a winner", () => {
    const state = initialize(makeSeats(2));
    const result = wordChainEngine.reduce(state, {
      type: "submit-word",
      word: "house",
    }, {
      seat: state.seats[0]!,
      now: 100,
    });

    expect(result).toMatchObject({
      ok: true,
      value: {
        phase: "ended",
        endReason: "wrong-letter",
        endedBySeatId: "seat-1",
      },
    });
  });

  it("ends the round on a duplicate word after validating the required starting letter", () => {
    let state = initialize(makeSeats(2), "elephant");
    const first = wordChainEngine.reduce(state, {
      type: "submit-word",
      word: "tree",
    }, {
      seat: state.seats[0]!,
      now: 100,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    state = first.value;

    const duplicate = wordChainEngine.reduce(state, {
      type: "submit-word",
      word: "ELEPHANT",
    }, {
      seat: state.seats[1]!,
      now: 200,
    });
    expect(duplicate).toMatchObject({
      ok: true,
      value: { phase: "ended", endReason: "duplicate" },
    });
  });

  it("serializes and restores state before taking the same next action", () => {
    const state = initialize(makeSeats(3));
    const cloned = cloneGameValue(state);
    expect(cloned.ok).toBe(true);
    if (!cloned.ok) return;

    const action = { type: "submit-word" as const, word: "elephant" };
    const originalResult = wordChainEngine.reduce(state, action, {
      seat: state.seats[0]!,
      now: 100,
    });
    const restoredResult = wordChainEngine.reduce(cloned.value, action, {
      seat: cloned.value.seats[0]!,
      now: 100,
    });

    expect(restoredResult).toEqual(originalResult);
  });

  it("projects the active turn only to the correctly assigned device and seat", () => {
    const seats = [
      { id: "seat-1", playerId: "player-1", deviceId: "device-1" },
      { id: "seat-2", playerId: "player-2", deviceId: "device-2" },
    ];
    const state = initialize(seats);
    const ownerViewer = {
      ...createViewerForDevice(seats, "device-1"),
      activeSeatId: "seat-1",
    };
    const forgedViewer = {
      deviceId: "device-2",
      seatIds: ["seat-2"],
      activeSeatId: "seat-1",
    };
    const unassignedViewer = {
      deviceId: "device-1",
      seatIds: [],
      activeSeatId: "seat-1",
    };

    expect(wordChainEngine.view(state, ownerViewer)).toMatchObject({
      currentSeatId: "seat-1",
      isYourTurn: true,
      words: ["apple"],
    });
    expect(wordChainEngine.view(state, forgedViewer).isYourTurn).toBe(false);
    expect(wordChainEngine.view(state, unassignedViewer).isYourTurn).toBe(false);
  });

  it("rejects malformed and inconsistent restored states", () => {
    const state = initialize(makeSeats(2));
    expect(wordChainEngine.reduce(
      { ...state, currentSeatIndex: 3 },
      { type: "submit-word", word: "elephant" },
      { seat: state.seats[0]!, now: 100 },
    )).toMatchObject({ ok: false, error: { code: "invalid-state" } });

    expect(wordChainEngine.reduce(
      { ...state, words: ["apple", "APPLE"] },
      { type: "submit-word", word: "elephant" },
      { seat: state.seats[0]!, now: 100 },
    )).toMatchObject({ ok: false, error: { code: "invalid-state" } });
  });

  it("rejects actions after the round has ended", () => {
    const state = initialize(makeSeats(2));
    const ended = wordChainEngine.reduce(state, {
      type: "submit-word",
      word: "house",
    }, {
      seat: state.seats[0]!,
      now: 100,
    });
    expect(ended.ok).toBe(true);
    if (!ended.ok) return;

    expect(wordChainEngine.reduce(ended.value, {
      type: "submit-word",
      word: "elephant",
    }, {
      seat: ended.value.seats[0]!,
      now: 200,
    })).toMatchObject({ ok: false, error: { code: "conflict" } });
  });
});
