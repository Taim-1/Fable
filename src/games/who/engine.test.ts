import { describe, expect, it } from "vitest";
import { createViewerForDevice } from "@/core/seat";
import { whoEngine, type WhoState } from "./engine";

const makeSeats = (count: number) => Array.from({ length: count }, (_, index) => ({
  id: "seat-" + (index + 1),
  playerId: "player-" + (index + 1),
  deviceId: "device-" + (index + 1),
}));

function createState(count = 4, rng: () => number = () => 0): WhoState {
  const result = whoEngine.init({
    seats: makeSeats(count),
    identity: "Café",
    language: "en",
  }, rng);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function act(state: WhoState, seatIndex: number, action: Parameters<typeof whoEngine.reduce>[1], now = 100) {
  return whoEngine.reduce(state, action, { seat: state.seats[seatIndex]!, now });
}

function start(state: WhoState): WhoState {
  const result = act(state, 0, { type: "start-round" });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function finishHandoffs(state: WhoState): WhoState {
  let current = state;
  while (current.phase === "private-handoff") {
    const result = act(current, current.currentSeatIndex, { type: "advance-handoff" }, 200 + current.completedHandoffs);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    current = result.value;
  }
  return current;
}

describe("Who Am I? engine", () => {
  it("selects a valid identity and avoids repeating the previous player", () => {
    expect(createState(4, () => 0).identitySeatIndex).toBe(0);
    expect(createState(4, () => 0,).identitySeatIndex).toBe(0);
    const result = whoEngine.init({
      seats: makeSeats(4),
      identity: "Café",
      language: "en",
      previousIdentitySeatIndex: 0,
    }, () => 0);
    expect(result).toMatchObject({ ok: true, value: { identitySeatIndex: 1 } });
  });

  it("supports the two-to-twenty player roster and rejects invalid sizes", () => {
    expect(whoEngine.init({ seats: makeSeats(2), identity: "tree", language: "en" }, () => 0).ok).toBe(true);
    expect(whoEngine.init({ seats: makeSeats(20), identity: "tree", language: "en" }, () => 0).ok).toBe(true);
    expect(whoEngine.init({ seats: makeSeats(1), identity: "tree", language: "en" }, () => 0)).toMatchObject({
      ok: false, error: { code: "invalid-config" },
    });
    expect(whoEngine.init({ seats: makeSeats(21), identity: "tree", language: "en" }, () => 0)).toMatchObject({
      ok: false, error: { code: "invalid-config" },
    });
  });

  it("clamps finite random samples and safely handles non-finite samples", () => {
    expect(createState(4, () => -1).identitySeatIndex).toBe(0);
    expect(createState(4, () => 2).identitySeatIndex).toBe(3);
    expect(createState(4, () => Number.NaN).identitySeatIndex).toBe(0);
  });

  it("privately reveals the identity to each non-subject seat exactly once", () => {
    let state = start(createState(4));
    expect(state.currentSeatIndex).toBe(1);
    const visited: number[] = [];
    while (state.phase === "private-handoff") {
      const currentIndex = state.currentSeatIndex;
      visited.push(currentIndex);
      const viewer = createViewerForDevice(state.seats, state.seats[currentIndex]!.deviceId, state.seats[currentIndex]!.id);
      expect(whoEngine.view(state, viewer).privateIdentity).toBe("Café");
      const subjectViewer = createViewerForDevice(state.seats, state.seats[state.identitySeatIndex]!.deviceId, state.seats[state.identitySeatIndex]!.id);
      expect(whoEngine.view(state, subjectViewer).privateIdentity).toBeNull();
      const result = act(state, currentIndex, { type: "advance-handoff" });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error.message);
      state = result.value;
    }
    expect(visited).toEqual([1, 2, 3]);
    expect(state.phase).toBe("question");
    expect(state.currentSeatIndex).toBe(state.identitySeatIndex);
    expect(state.completedHandoffs).toBe(3);
  });

  it("does not expose the identity or subject seat to unrelated viewers during private handoff", () => {
    const state = start(createState(3));
    const unrelated = createViewerForDevice(state.seats, "unrelated-device");
    const view = whoEngine.view(state, unrelated);
    expect(view.privateIdentity).toBeNull();
    expect(view.subjectSeatId).toBeNull();
    expect(JSON.stringify(view)).not.toContain("Café");
    const forgedViewer = {
      deviceId: "unrelated-device",
      seatIds: [state.seats[state.currentSeatIndex]!.id],
      activeSeatId: state.seats[state.currentSeatIndex]!.id,
    };
    expect(whoEngine.view(state, forgedViewer).privateIdentity).toBeNull();
  });

  it("requires the current handoff seat and rejects duplicate handoff actions", () => {
    const state = start(createState(3));
    expect(act(state, 0, { type: "advance-handoff" })).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
    const first = act(state, state.currentSeatIndex, { type: "advance-handoff" });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(act(first.value, state.currentSeatIndex, { type: "advance-handoff" })).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
  });

  it("enforces five yes-or-no questions before the final guess", () => {
    let state = finishHandoffs(start(createState(3)));
    for (let index = 0; index < 5; index += 1) {
      const playerId = state.seats[state.identitySeatIndex]!.playerId;
      const ask = act(state, state.identitySeatIndex, { type: "ask-question", question: "Is it familiar?" });
      expect(ask.ok).toBe(true);
      if (!ask.ok) return;
      const answer = act(ask.value, state.identitySeatIndex, { type: "answer-question", answer: index % 2 === 0 });
      expect(answer).toMatchObject({
        ok: true,
        value: { phase: "response", questionCount: index + 1 },
      });
      if (!answer.ok) return;
      expect(act(answer.value, state.identitySeatIndex, { type: "answer-question", answer: true })).toMatchObject({
        ok: false, error: { code: "conflict" },
      });
      const next = act(answer.value, state.identitySeatIndex, { type: "continue-questions" });
      expect(next.ok).toBe(true);
      if (!next.ok) return;
      state = next.value;
      expect(state.phase).toBe(index === 4 ? "final-guess" : "question");
      expect(playerId).toBe(state.seats[state.identitySeatIndex]!.playerId);
    }
    expect(state.questionCount).toBe(5);
  });

  it("awards exactly three points for a correct final guess and zero for an incorrect guess", () => {
    let state = finishHandoffs(start(createState(2)));
    for (let index = 0; index < 5; index += 1) {
      const asked = act(state, state.identitySeatIndex, { type: "ask-question", question: "Question " + index });
      if (!asked.ok) throw new Error(asked.error.message);
      const answered = act(asked.value, state.identitySeatIndex, { type: "answer-question", answer: true });
      if (!answered.ok) throw new Error(answered.error.message);
      const continued = act(answered.value, state.identitySeatIndex, { type: "continue-questions" });
      if (!continued.ok) throw new Error(continued.error.message);
      state = continued.value;
    }
    const correct = act(state, state.identitySeatIndex, { type: "submit-guess", guess: "café" });
    expect(correct).toMatchObject({
      ok: true,
      value: {
        phase: "ended",
        score: 3,
        lastGuessResult: { correct: true, points: 3 },
      },
    });

    const fresh = finishHandoffs(start(createState(2)));
    let finalState = fresh;
    for (let index = 0; index < 5; index += 1) {
      const ask = act(finalState, finalState.identitySeatIndex, { type: "ask-question", question: "Question" });
      if (!ask.ok) throw new Error(ask.error.message);
      const answer = act(ask.value, finalState.identitySeatIndex, { type: "answer-question", answer: false });
      if (!answer.ok) throw new Error(answer.error.message);
      const next = act(answer.value, finalState.identitySeatIndex, { type: "continue-questions" });
      if (!next.ok) throw new Error(next.error.message);
      finalState = next.value;
    }
    expect(act(finalState, finalState.identitySeatIndex, { type: "submit-guess", guess: "not it" })).toMatchObject({
      ok: true,
      value: { phase: "ended", score: 0, lastGuessResult: { correct: false, points: 0 } },
    });
  });

  it("preserves Arabic normalization and rejects guesses in the wrong phase", () => {
    const arabic = whoEngine.init({ seats: makeSeats(2), identity: "مَدْرَسَة", language: "ar" }, () => 0);
    expect(arabic.ok).toBe(true);
    if (!arabic.ok) return;
    let state = finishHandoffs(start(arabic.value));
    for (let index = 0; index < 5; index += 1) {
      const ask = act(state, state.identitySeatIndex, { type: "ask-question", question: "هل هي؟" });
      if (!ask.ok) return;
      const answer = act(ask.value, state.identitySeatIndex, { type: "answer-question", answer: true });
      if (!answer.ok) return;
      const next = act(answer.value, state.identitySeatIndex, { type: "continue-questions" });
      if (!next.ok) return;
      state = next.value;
    }
    expect(act(state, state.identitySeatIndex, { type: "submit-guess", guess: "مدرسه" })).toMatchObject({
      ok: true, value: { score: 3 },
    });
    expect(act(arabic.value, (arabic.value.identitySeatIndex + 1) % arabic.value.seats.length, { type: "submit-guess", guess: "anything" })).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
  });

  it("keeps state JSON-compatible and rejects malformed state before transitions", () => {
    const state = createState();
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    const corrupt = { ...state, identitySeatIndex: 99 } as WhoState;
    expect(act(corrupt, 0, { type: "start-round" })).toMatchObject({
      ok: false, error: { code: "invalid-state" },
    });
  });
});
