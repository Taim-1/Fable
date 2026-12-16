import type { Player } from "@/domain/types";
import type { EngineResult, RandomSource } from "@/core/game-engine";
import type { GameViewer } from "@/core/seat";
import {
  whoEngine,
  type WhoPhase,
  type WhoState,
  type WhoView,
} from "./engine";

const PASS_AND_PLAY_DEVICE_ID = "fable-pass-and-play";

function createSeats(players: readonly Pick<Player, "id">[]) {
  return players.map(player => ({
    id: player.id,
    playerId: player.id,
    deviceId: PASS_AND_PLAY_DEVICE_ID,
  }));
}

function invalidLegacyState(message: string): EngineResult<never> {
  return { ok: false, error: { code: "invalid-state", message } };
}

export interface LegacyWhoCheckpoint {
  readonly identitySeatIndex: number;
  readonly currentSeatIndex: number;
  readonly privatePassCount: number;
  readonly questionCount: number;
  readonly phase: string;
  readonly currentQuestion?: string;
  readonly response?: boolean | null;
  readonly score: number;
  readonly guess?: string;
}

export function createWhoSession(
  players: readonly Pick<Player, "id">[],
  identity: string,
  language: string,
  previousIdentitySeatIndex: number | null,
  rng: RandomSource,
): EngineResult<WhoState> {
  return whoEngine.init({
    seats: createSeats(players),
    identity,
    language,
    previousIdentitySeatIndex,
  }, rng);
}

/** Restore the old UI checkpoint while validating its phase and handoff position. */
export function restoreWhoSession(
  players: readonly Pick<Player, "id">[],
  identity: string,
  language: string,
  legacy: LegacyWhoCheckpoint,
): EngineResult<WhoState> {
  if (!Array.isArray(players) || players.length < 2 || players.length > 20 ||
    !legacy || !Number.isSafeInteger(legacy.identitySeatIndex) ||
    !Number.isSafeInteger(legacy.currentSeatIndex) ||
    !Number.isSafeInteger(legacy.privatePassCount) ||
    !Number.isSafeInteger(legacy.questionCount) ||
    !Number.isSafeInteger(legacy.score)) {
    return invalidLegacyState("The saved Who Am I? player or progress data is invalid.");
  }

  let phase: WhoPhase = "ready";
  let currentSeatIndex = 0;
  let completedHandoffs = legacy.privatePassCount;
  let questionCount = 0;
  let currentQuestion: string | null = null;
  let lastResponse: boolean | null = null;
  let score = 0;
  let lastGuessResult = null as WhoState["lastGuessResult"];

  if (legacy.phase === "handoff" || legacy.phase === "reveal-confirm" || legacy.phase === "reveal") {
    phase = "private-handoff";
    currentSeatIndex = legacy.currentSeatIndex;
    completedHandoffs = legacy.privatePassCount;
  } else if (legacy.phase === "who-question") {
    phase = "question";
    currentSeatIndex = legacy.identitySeatIndex;
    questionCount = legacy.questionCount;
  } else if (legacy.phase === "who-answer") {
    phase = "answer";
    currentSeatIndex = legacy.identitySeatIndex;
    questionCount = legacy.questionCount;
    currentQuestion = legacy.currentQuestion?.trim() || null;
  } else if (legacy.phase === "who-response") {
    phase = "response";
    currentSeatIndex = legacy.identitySeatIndex;
    questionCount = legacy.questionCount;
    currentQuestion = legacy.currentQuestion?.trim() || null;
    lastResponse = legacy.response ?? null;
  } else if (legacy.phase === "who-guess") {
    phase = "final-guess";
    currentSeatIndex = legacy.identitySeatIndex;
    questionCount = legacy.questionCount;
  } else if (legacy.phase === "result") {
    phase = "ended";
    currentSeatIndex = legacy.identitySeatIndex;
    questionCount = legacy.questionCount;
    score = legacy.score;
    const correct = score === 3;
    lastGuessResult = {
      guess: legacy.guess?.trim() || "legacy-result",
      correct,
      points: correct ? 3 : 0,
    };
  }

  const restored = whoEngine.init({
    seats: createSeats(players),
    identity,
    language,
    initialIdentitySeatIndex: legacy.identitySeatIndex,
    initialState: {
      phase,
      currentSeatIndex,
      completedHandoffs,
      questionCount,
      currentQuestion,
      lastResponse,
      score,
      lastGuessResult,
    },
  }, () => 0);

  return restored.ok
    ? restored
    : invalidLegacyState("The saved Who Am I? checkpoint cannot be restored safely.");
}

function seatForPlayer(state: WhoState, playerId: string) {
  return state.seats.find(seat => seat.playerId === playerId);
}

export function startWhoRound(
  state: WhoState,
  starterPlayerId: string,
  now: number,
): EngineResult<WhoState> {
  const seat = seatForPlayer(state, starterPlayerId);
  if (!seat || seat.id !== state.seats[0]?.id) {
    return { ok: false, error: { code: "not-authorized", message: "The first player seat must start the Who Am I? round." } };
  }
  return whoEngine.reduce(state, { type: "start-round" }, { seat, now });
}

export function advanceWhoHandoff(
  state: WhoState,
  playerId: string,
  now: number,
): EngineResult<WhoState> {
  const seat = state.seats[state.currentSeatIndex];
  if (!seat || seat.playerId !== playerId) {
    return { ok: false, error: { code: "not-authorized", message: "Only the current reveal player can advance the handoff." } };
  }
  return whoEngine.reduce(state, { type: "advance-handoff" }, { seat, now });
}

export function askWhoQuestion(
  state: WhoState,
  playerId: string,
  question: string,
  now: number,
): EngineResult<WhoState> {
  const seat = seatForPlayer(state, playerId);
  if (!seat) return { ok: false, error: { code: "not-authorized", message: "The selected identity player is not in this session." } };
  return whoEngine.reduce(state, { type: "ask-question", question }, { seat, now });
}

export function answerWhoQuestion(
  state: WhoState,
  playerId: string,
  answer: boolean,
  now: number,
): EngineResult<WhoState> {
  const seat = seatForPlayer(state, playerId);
  if (!seat) return { ok: false, error: { code: "not-authorized", message: "The selected identity player is not in this session." } };
  return whoEngine.reduce(state, { type: "answer-question", answer }, { seat, now });
}

export function continueWhoQuestions(
  state: WhoState,
  playerId: string,
  now: number,
): EngineResult<WhoState> {
  const seat = seatForPlayer(state, playerId);
  if (!seat) return { ok: false, error: { code: "not-authorized", message: "The selected identity player is not in this session." } };
  return whoEngine.reduce(state, { type: "continue-questions" }, { seat, now });
}

export function submitWhoGuess(
  state: WhoState,
  playerId: string,
  guess: string,
  now: number,
): EngineResult<WhoState> {
  const seat = seatForPlayer(state, playerId);
  if (!seat) return { ok: false, error: { code: "not-authorized", message: "The selected identity player is not in this session." } };
  return whoEngine.reduce(state, { type: "submit-guess", guess }, { seat, now });
}

export function getWhoSessionView(state: WhoState, activeSeatIndex = state.currentSeatIndex): WhoView {
  const activeSeat = state.seats[activeSeatIndex];
  const viewer: GameViewer = {
    deviceId: PASS_AND_PLAY_DEVICE_ID,
    seatIds: state.seats.map(seat => seat.id),
    ...(activeSeat ? { activeSeatId: activeSeat.id } : {}),
  };
  return whoEngine.view(state, viewer);
}
