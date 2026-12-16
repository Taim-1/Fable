import { describe, expect, it } from "vitest";
import { serializeGameState } from "@/core/game-engine";
import { outsideEngine, type OutsideState } from "./engine";

function makeSeats(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: "seat-" + (index + 1),
    playerId: "player-" + (index + 1),
    deviceId: "device-" + (index + 1),
  }));
}

function createState(count = 4, outsiderIndex = 1): OutsideState {
  const initialized = outsideEngine.init({
    seats: makeSeats(count),
    secretWord: "Moon Lantern",
    language: "en",
    initialOutsiderSeatIndex: outsiderIndex,
  }, () => 0);
  if (!initialized.ok) throw new Error(initialized.error.message);
  return initialized.value;
}

function act(state: OutsideState, seatIndex: number, action: Parameters<typeof outsideEngine.reduce>[1]) {
  const seat = state.seats[seatIndex]!;
  return outsideEngine.reduce(state, action, { seat, now: 100 + seatIndex });
}

function startHandoffs(state: OutsideState): OutsideState {
  const started = act(state, 0, { type: "start-round" });
  if (!started.ok) throw new Error(started.error.message);
  let current = started.value;
  for (let index = 0; index < current.seats.length; index += 1) {
    const next = act(current, current.currentSeatIndex, { type: "advance-handoff" });
    if (!next.ok) throw new Error(next.error.message);
    current = next.value;
  }
  return current;
}

function startVoting(state: OutsideState): OutsideState {
  const started = act(state, 0, { type: "start-voting" });
  if (!started.ok) throw new Error(started.error.message);
  return started.value;
}

function castAll(state: OutsideState, targetIndexes: readonly number[]): OutsideState {
  let current = state;
  targetIndexes.forEach((targetIndex, voterIndex) => {
    const result = act(current, current.currentSeatIndex, {
      type: "cast-vote",
      targetSeatId: current.seats[targetIndex]!.id,
    });
    if (!result.ok) throw new Error(result.error.message);
    current = result.value;
    if (voterIndex < targetIndexes.length - 1) expect(current.phase).toBe("voting");
  });
  return current;
}

describe("Outside the Story engine", () => {
  it("supports the 3-to-20 player range and rejects invalid rosters", () => {
    for (const count of [3, 4, 20]) {
      const result = outsideEngine.init({
        seats: makeSeats(count),
        secretWord: "Moon Lantern",
        language: "en",
      }, () => 0.5);
      expect(result.ok).toBe(true);
    }
    expect(outsideEngine.init({
      seats: makeSeats(2), secretWord: "word", language: "en",
    }, () => 0)).toMatchObject({ ok: false, error: { code: "invalid-config" } });
    expect(outsideEngine.init({
      seats: makeSeats(21), secretWord: "word", language: "en",
    }, () => 0)).toMatchObject({ ok: false, error: { code: "invalid-config" } });
  });

  it("selects an outsider deterministically and avoids the previous outsider", () => {
    expect(outsideEngine.init({
      seats: makeSeats(4),
      secretWord: "word",
      language: "en",
      previousOutsiderSeatIndex: 0,
    }, () => 0)).toMatchObject({ ok: true, value: { outsiderSeatIndex: 1 } });
    expect(outsideEngine.init({
      seats: makeSeats(4),
      secretWord: "word",
      language: "en",
      previousOutsiderSeatIndex: 4,
    }, () => 0)).toMatchObject({ ok: false, error: { code: "invalid-config" } });
  });

  it("reveals the secret only to the active non-outsider seat", () => {
    const started = act(createState(4, 1), 0, { type: "start-round" });
    if (!started.ok) return;
    const first = started.value.seats[0]!;
    const outsider = started.value.seats[1]!;
    const firstView = outsideEngine.view(started.value, {
      deviceId: first.deviceId, seatIds: [first.id], activeSeatId: first.id,
    });
    const unrelated = outsideEngine.view(started.value, {
      deviceId: outsider.deviceId, seatIds: [outsider.id], activeSeatId: outsider.id,
    });
    expect(firstView).toMatchObject({ privateWord: "Moon Lantern", isOutsider: false, isYourTurn: true });
    expect(unrelated).toMatchObject({ privateWord: null, isOutsider: null, isYourTurn: false });
    expect(JSON.stringify(unrelated)).not.toContain("Moon Lantern");

    const outsiderTurn = act(started.value, 0, { type: "advance-handoff" });
    if (!outsiderTurn.ok) return;
    const outsiderView = outsideEngine.view(outsiderTurn.value, {
      deviceId: outsider.deviceId, seatIds: [outsider.id], activeSeatId: outsider.id,
    });
    expect(outsiderView).toMatchObject({ privateWord: null, isOutsider: true, isYourTurn: true });
    expect(JSON.stringify(outsiderView)).not.toContain("Moon Lantern");
  });

  it("rejects forged viewers and prevents secret leakage across devices", () => {
    const started = act(createState(4, 2), 0, { type: "start-round" });
    if (!started.ok) return;
    for (const seat of started.value.seats.slice(1)) {
      const view = outsideEngine.view(started.value, {
        deviceId: seat.deviceId, seatIds: [seat.id], activeSeatId: seat.id,
      });
      expect(view.privateWord).toBeNull();
      expect(view.isOutsider).toBeNull();
      expect(JSON.stringify(view)).not.toContain("Moon Lantern");
    }
    const forged = outsideEngine.view(started.value, {
      deviceId: "attacker-device",
      seatIds: [started.value.seats[0]!.id],
      activeSeatId: started.value.seats[0]!.id,
    });
    expect(forged.privateWord).toBeNull();
    expect(JSON.stringify(forged)).not.toContain("Moon Lantern");
  });

  it("requires the current seat for every handoff and enters discussion after all cards", () => {
    const started = act(createState(), 0, { type: "start-round" });
    if (!started.ok) return;
    expect(act(started.value, 2, { type: "advance-handoff" })).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
    let state = started.value;
    for (let index = 0; index < 4; index += 1) {
      const next = act(state, index, { type: "advance-handoff" });
      if (!next.ok) return;
      state = next.value;
    }
    expect(state).toMatchObject({
      phase: "discussion", completedHandoffs: 4, currentSeatIndex: 0,
    });
    expect(act(state, 0, { type: "advance-handoff" })).toMatchObject({
      ok: false, error: { code: "conflict" },
    });
  });

  it("requires the first seat to start voting after discussion", () => {
    const discussion = startHandoffs(createState());
    expect(act(discussion, 1, { type: "start-voting" })).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
    expect(act(discussion, 0, { type: "start-voting" })).toMatchObject({
      ok: true, value: { phase: "voting", currentSeatIndex: 0, votes: [] },
    });
  });

  it("preserves the original caught-vote scoring", () => {
    const ended = castAll(startVoting(startHandoffs(createState())), [1, 0, 1, 1]);
    expect(ended).toMatchObject({
      phase: "final-guess",
      voteOutcome: {
        kind: "caught",
        correctVoterSeatIds: ["seat-1", "seat-3", "seat-4"],
        roundScore: 6,
      },
      score: 6,
    });
    const view = outsideEngine.view(ended, {
      deviceId: "device-1", seatIds: ["seat-1"], activeSeatId: "seat-1",
    });
    expect(view).toMatchObject({
      phase: "final-guess", outsiderSeatId: "seat-2",
      voteOutcome: "caught", correctVoteCount: 3, score: 6,
    });
    expect(JSON.stringify(view)).not.toContain('"votes"');
  });

  it("preserves the escaped-outsider scoring", () => {
    const ended = castAll(startVoting(startHandoffs(createState())), [2, 0, 1, 2]);
    expect(ended).toMatchObject({
      phase: "ended",
      voteOutcome: { kind: "escaped", roundScore: 2 },
      score: 2,
      guessResult: null,
    });
  });

  it("awards no points when the vote is tied", () => {
    const ended = castAll(startVoting(startHandoffs(createState())), [1, 0, 1, 0]);
    expect(ended).toMatchObject({
      phase: "ended",
      voteOutcome: { kind: "tie", roundScore: 0 },
      score: 0,
      guessResult: null,
    });
  });

  it("awards exactly three additional points for a correct final guess", () => {
    const caught = castAll(startVoting(startHandoffs(createState())), [1, 0, 1, 1]);
    const guessed = act(caught, 1, { type: "submit-guess", guess: "moon lantern" });
    expect(guessed).toMatchObject({
      ok: true,
      value: { phase: "ended", score: 9, guessResult: { correct: true, points: 3 } },
    });
    expect(act(caught, 0, { type: "submit-guess", guess: "moon lantern" })).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
  });

  it("awards zero additional points for an incorrect final guess", () => {
    const caught = castAll(startVoting(startHandoffs(createState())), [1, 0, 1, 1]);
    const guessed = act(caught, 1, { type: "submit-guess", guess: "not the word" });
    expect(guessed).toMatchObject({
      ok: true, value: { phase: "ended", score: 6, guessResult: { correct: false, points: 0 } },
    });
  });

  it("rejects self-votes, out-of-turn votes, duplicate votes, and guesses in the wrong phase", () => {
    const voting = startVoting(startHandoffs(createState()));
    expect(act(voting, 1, { type: "cast-vote", targetSeatId: "seat-1" })).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
    expect(act(voting, 0, { type: "cast-vote", targetSeatId: "seat-1" })).toMatchObject({
      ok: false, error: { code: "invalid-action" },
    });
    const first = act(voting, 0, { type: "cast-vote", targetSeatId: "seat-2" });
    if (!first.ok) return;
    expect(act(first.value, 0, { type: "cast-vote", targetSeatId: "seat-2" })).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
    expect(act(first.value, 1, { type: "submit-guess", guess: "Moon Lantern" })).toMatchObject({
      ok: false, error: { code: "conflict" },
    });
  });

  it("keeps state JSON-compatible and rejects malformed snapshots", () => {
    const state = createState();
    expect(serializeGameState(state)).toMatchObject({ ok: true });
    expect(act({ ...state, outsiderSeatIndex: 99 } as OutsideState, 0, { type: "start-round" })).toMatchObject({
      ok: false, error: { code: "invalid-state" },
    });
  });
});
