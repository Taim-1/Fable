import type { EngineContext, EngineError, EngineResult, GameEngine, RandomSource } from "@/core/game-engine";
import type { GameViewer, Seat } from "@/core/seat";
import { validateSeatAssignments } from "@/core/seat";
import { evaluateIdentityGuess } from "./rules";

export type WhoPhase =
  | "ready"
  | "private-handoff"
  | "question"
  | "answer"
  | "response"
  | "final-guess"
  | "ended";

export interface WhoGuessResult {
  readonly guess: string;
  readonly correct: boolean;
  readonly points: 0 | 3;
}

export interface WhoInitialState {
  readonly phase?: WhoPhase;
  readonly currentSeatIndex?: number;
  readonly completedHandoffs?: number;
  readonly questionCount?: number;
  readonly currentQuestion?: string | null;
  readonly lastResponse?: boolean | null;
  readonly score?: number;
  readonly lastGuessResult?: WhoGuessResult | null;
}

export interface WhoConfig {
  readonly seats: readonly Seat[];
  readonly identity: string;
  readonly language: string;
  readonly previousIdentitySeatIndex?: number | null;
  /** Used only by the legacy-checkpoint adapter; normal games use rng. */
  readonly initialIdentitySeatIndex?: number;
  readonly initialState?: WhoInitialState;
}

export type WhoAction =
  | { readonly type: "start-round" }
  | { readonly type: "advance-handoff" }
  | { readonly type: "ask-question"; readonly question: string }
  | { readonly type: "answer-question"; readonly answer: boolean }
  | { readonly type: "continue-questions" }
  | { readonly type: "submit-guess"; readonly guess: string };

export interface WhoState {
  readonly schema: 1;
  readonly gameId: "who";
  readonly seats: readonly Seat[];
  /** This identity is secret engine state and is never part of a general view. */
  readonly identity: string;
  readonly language: string;
  readonly identitySeatIndex: number;
  readonly currentSeatIndex: number;
  readonly phase: WhoPhase;
  readonly completedHandoffs: number;
  readonly questionCount: number;
  readonly currentQuestion: string | null;
  readonly lastResponse: boolean | null;
  readonly score: number;
  readonly lastGuessResult: WhoGuessResult | null;
  readonly lastActionAt: number | null;
}

export interface WhoView {
  readonly phase: WhoPhase;
  readonly currentSeatId: string;
  readonly isYourTurn: boolean;
  /** Null until the private reveal pass is complete. */
  readonly subjectSeatId: string | null;
  /** Present only for the authorized non-subject seat during its private reveal. */
  readonly privateIdentity: string | null;
  readonly completedHandoffs: number;
  readonly requiredHandoffs: number;
  readonly questionCount: number;
  readonly currentQuestion: string | null;
  readonly lastResponse: boolean | null;
  readonly score: number;
  readonly lastGuessResult: WhoGuessResult | null;
  readonly canAdvanceHandoff: boolean;
}

function failure(code: EngineError["code"], message: string): EngineResult<never> {
  return { ok: false, error: { code, message } };
}

function isValidGuessResult(value: WhoGuessResult | null): boolean {
  if (value === null) return true;
  return Boolean(
    value &&
    typeof value.guess === "string" &&
    value.guess.trim().length > 0 &&
    typeof value.correct === "boolean" &&
    ((value.correct && value.points === 3) || (!value.correct && value.points === 0)),
  );
}

function isConsistentState(state: WhoState): boolean {
  if (
    !state ||
    typeof state !== "object" ||
    state.schema !== 1 ||
    state.gameId !== "who" ||
    !Array.isArray(state.seats) ||
    state.seats.length < 2 ||
    state.seats.length > 20 ||
    typeof state.identity !== "string" ||
    !state.identity.trim() ||
    typeof state.language !== "string" ||
    !state.language.trim() ||
    !Number.isSafeInteger(state.identitySeatIndex) ||
    state.identitySeatIndex < 0 ||
    state.identitySeatIndex >= state.seats.length ||
    !Number.isSafeInteger(state.currentSeatIndex) ||
    state.currentSeatIndex < 0 ||
    state.currentSeatIndex >= state.seats.length ||
    !Number.isSafeInteger(state.completedHandoffs) ||
    state.completedHandoffs < 0 ||
    state.completedHandoffs > state.seats.length - 1 ||
    !Number.isSafeInteger(state.questionCount) ||
    state.questionCount < 0 ||
    state.questionCount > 5 ||
    !(state.currentQuestion === null || (typeof state.currentQuestion === "string" && state.currentQuestion.trim().length > 0)) ||
    !(state.lastResponse === null || typeof state.lastResponse === "boolean") ||
    !Number.isSafeInteger(state.score) ||
    state.score < 0 ||
    !isValidGuessResult(state.lastGuessResult) ||
    !(state.lastActionAt === null || (Number.isFinite(state.lastActionAt) && state.lastActionAt >= 0)) ||
    !validateSeatAssignments(state.seats).ok
  ) return false;

  if (state.phase === "ready") {
    return state.currentSeatIndex === 0 &&
      state.completedHandoffs === 0 &&
      state.questionCount === 0 &&
      state.currentQuestion === null &&
      state.lastResponse === null &&
      state.score === 0 &&
      state.lastGuessResult === null;
  }
  if (state.phase === "private-handoff") {
    const expectedSeatIndex = (state.identitySeatIndex + 1 + state.completedHandoffs) % state.seats.length;
    return state.completedHandoffs < state.seats.length - 1 &&
      state.currentSeatIndex === expectedSeatIndex &&
      state.currentSeatIndex !== state.identitySeatIndex &&
      state.questionCount === 0 &&
      state.currentQuestion === null &&
      state.lastResponse === null &&
      state.score === 0 &&
      state.lastGuessResult === null;
  }
  if (state.completedHandoffs !== state.seats.length - 1 || state.currentSeatIndex !== state.identitySeatIndex) {
    return false;
  }
  if (state.phase === "question") {
    return state.questionCount < 5 &&
      state.currentQuestion === null &&
      state.lastResponse === null &&
      state.lastGuessResult === null;
  }
  if (state.phase === "answer") {
    return state.questionCount < 5 &&
      state.currentQuestion !== null &&
      state.lastResponse === null &&
      state.lastGuessResult === null;
  }
  if (state.phase === "response") {
    return state.questionCount >= 1 &&
      state.currentQuestion !== null &&
      state.lastResponse !== null &&
      state.lastGuessResult === null;
  }
  if (state.phase === "final-guess") {
    return state.questionCount === 5 &&
      state.currentQuestion === null &&
      state.lastResponse === null &&
      state.lastGuessResult === null;
  }
  return state.phase === "ended" &&
    state.questionCount === 5 &&
    state.currentQuestion === null &&
    state.lastResponse === null &&
    state.lastGuessResult !== null &&
    state.score === state.lastGuessResult.points;
}

function isSameSeat(left: Seat | undefined, right: Seat | undefined): boolean {
  return Boolean(
    left && right &&
    left.id === right.id &&
    left.playerId === right.playerId &&
    left.deviceId === right.deviceId,
  );
}

function authorizedIdentitySeat(state: WhoState, context: EngineContext): boolean {
  return isSameSeat(state.seats[state.identitySeatIndex], context.seat);
}

export function validateWhoState(state: unknown): EngineResult<WhoState> {
  if (!isConsistentState(state as WhoState)) {
    return failure("invalid-state", "The saved Who Am I? state is not valid.");
  }
  return { ok: true, value: state as WhoState };
}

export const whoEngine: GameEngine<
  WhoConfig,
  WhoState,
  WhoAction,
  GameViewer,
  WhoView
> = {
  init(config: WhoConfig, rng: RandomSource): EngineResult<WhoState> {
    if (!config || !Array.isArray(config.seats)) {
      return failure("invalid-config", "A Who Am I? player roster is required.");
    }
    const seats = validateSeatAssignments(config.seats);
    if (!seats.ok || seats.value.length < 2 || seats.value.length > 20) {
      return failure("invalid-config", "Who Am I? requires 2 to 20 unique player seats.");
    }
    if (typeof config.identity !== "string" || !config.identity.trim() ||
      typeof config.language !== "string" || !config.language.trim()) {
      return failure("invalid-config", "A non-empty identity and language are required.");
    }

    let identitySeatIndex: number;
    if (config.initialIdentitySeatIndex !== undefined) {
      identitySeatIndex = config.initialIdentitySeatIndex;
    } else {
      const previous = config.previousIdentitySeatIndex ?? null;
      if (previous !== null && !Number.isSafeInteger(previous)) {
        return failure("invalid-config", "The previous Who Am I? identity index is invalid.");
      }
      const eligible = Array.from({ length: seats.value.length }, (_, index) => index)
        .filter(index => index !== previous);
      const sample = rng();
      const safeSample = Number.isFinite(sample) ? Math.max(0, Math.min(0.999999999, sample)) : 0;
      identitySeatIndex = eligible[Math.floor(safeSample * eligible.length)] ?? 0;
    }

    const initial = config.initialState ?? {};
    const state: WhoState = {
      schema: 1,
      gameId: "who",
      seats: seats.value,
      identity: config.identity,
      language: config.language,
      identitySeatIndex,
      currentSeatIndex: initial.currentSeatIndex ?? 0,
      phase: initial.phase ?? "ready",
      completedHandoffs: initial.completedHandoffs ?? 0,
      questionCount: initial.questionCount ?? 0,
      currentQuestion: initial.currentQuestion ?? null,
      lastResponse: initial.lastResponse ?? null,
      score: initial.score ?? 0,
      lastGuessResult: initial.lastGuessResult ?? null,
      lastActionAt: null,
    };
    return isConsistentState(state)
      ? { ok: true, value: state }
      : failure("invalid-state", "The Who Am I? session could not be initialized safely.");
  },

  reduce(state: WhoState, action: WhoAction, context: EngineContext): EngineResult<WhoState> {
    if (!isConsistentState(state)) {
      return failure("invalid-state", "The saved Who Am I? session is not valid.");
    }
    if (!action || !["start-round", "advance-handoff", "ask-question", "answer-question", "continue-questions", "submit-guess"].includes(action.type)) {
      return failure("invalid-action", "A supported Who Am I? action is required.");
    }
    if (!context || !context.seat || !Number.isFinite(context.now) || context.now < 0) {
      return failure("invalid-action", "The authoritative action context is invalid.");
    }

    if (action.type === "start-round") {
      const firstSeat = state.seats[0];
      if (!isSameSeat(firstSeat, context.seat)) {
        return failure("not-authorized", "Only the first seat can start the Who Am I? round.");
      }
      if (state.phase !== "ready" && state.phase !== "ended") {
        return failure("conflict", "The Who Am I? round is already in progress.");
      }
      return {
        ok: true,
        value: {
          ...state,
          currentSeatIndex: (state.identitySeatIndex + 1) % state.seats.length,
          phase: "private-handoff",
          completedHandoffs: 0,
          questionCount: 0,
          currentQuestion: null,
          lastResponse: null,
          score: 0,
          lastGuessResult: null,
          lastActionAt: context.now,
        },
      };
    }

    if (action.type === "advance-handoff") {
      if (state.phase !== "private-handoff") {
        return failure("conflict", "There is no private identity reveal to advance.");
      }
      const currentSeat = state.seats[state.currentSeatIndex];
      if (!isSameSeat(currentSeat, context.seat)) {
        return failure("not-authorized", "Only the current reveal seat can advance the private handoff.");
      }
      const completedHandoffs = state.completedHandoffs + 1;
      const complete = completedHandoffs === state.seats.length - 1;
      return {
        ok: true,
        value: {
          ...state,
          currentSeatIndex: complete
            ? state.identitySeatIndex
            : (state.currentSeatIndex + 1) % state.seats.length,
          phase: complete ? "question" : "private-handoff",
          completedHandoffs,
          lastActionAt: context.now,
        },
      };
    }

    if (!authorizedIdentitySeat(state, context)) {
      return failure("not-authorized", "Only the selected identity player can control the Who Am I? question and guess flow.");
    }

    if (action.type === "ask-question") {
      if (state.phase !== "question") {
        return failure("conflict", "A Who Am I? question cannot be submitted in this phase.");
      }
      if (typeof action.question !== "string" || !action.question.trim()) {
        return failure("invalid-action", "A non-empty yes-or-no question is required.");
      }
      return {
        ok: true,
        value: {
          ...state,
          phase: "answer",
          currentQuestion: action.question.trim(),
          lastResponse: null,
          lastActionAt: context.now,
        },
      };
    }

    if (action.type === "answer-question") {
      if (state.phase !== "answer" || typeof action.answer !== "boolean") {
        return failure("conflict", "This Who Am I? question has already been answered or is not ready.");
      }
      return {
        ok: true,
        value: {
          ...state,
          phase: "response",
          questionCount: state.questionCount + 1,
          lastResponse: action.answer,
          lastActionAt: context.now,
        },
      };
    }

    if (action.type === "continue-questions") {
      if (state.phase !== "response") {
        return failure("conflict", "There is no answered Who Am I? question to continue.");
      }
      const finalQuestionAnswered = state.questionCount >= 5;
      return {
        ok: true,
        value: {
          ...state,
          phase: finalQuestionAnswered ? "final-guess" : "question",
          currentQuestion: null,
          lastResponse: null,
          lastActionAt: context.now,
        },
      };
    }

    if (action.type === "submit-guess") {
      if (state.phase !== "final-guess") {
        return failure("conflict", "The final Who Am I? guess is not ready.");
      }
      if (typeof action.guess !== "string" || !action.guess.trim()) {
        return failure("invalid-action", "A non-empty final guess is required.");
      }
      const guess = action.guess.trim();
      const correct = evaluateIdentityGuess(guess, state.identity, state.language);
      const lastGuessResult: WhoGuessResult = {
        guess,
        correct,
        points: correct ? 3 : 0,
      };
      return {
        ok: true,
        value: {
          ...state,
          phase: "ended",
          currentQuestion: null,
          lastResponse: null,
          score: lastGuessResult.points,
          lastGuessResult,
          lastActionAt: context.now,
        },
      };
    }

    return failure("invalid-action", "The Who Am I? action is not supported.");
  },

  view(state: WhoState, viewer: GameViewer): WhoView {
    const currentSeat = state.seats[state.currentSeatIndex]!;
    const isActiveSeatAuthorized = Boolean(
      viewer &&
      viewer.deviceId === currentSeat.deviceId &&
      viewer.activeSeatId === currentSeat.id &&
      viewer.seatIds.includes(currentSeat.id),
    );
    const privateRevealAuthorized = state.phase === "private-handoff" &&
      isActiveSeatAuthorized &&
      currentSeat.id !== state.seats[state.identitySeatIndex]!.id;

    return {
      phase: state.phase,
      currentSeatId: currentSeat.id,
      isYourTurn: isActiveSeatAuthorized,
      subjectSeatId: state.phase === "private-handoff" ? null : state.seats[state.identitySeatIndex]!.id,
      privateIdentity: privateRevealAuthorized ? state.identity : null,
      completedHandoffs: state.completedHandoffs,
      requiredHandoffs: state.seats.length - 1,
      questionCount: state.questionCount,
      currentQuestion: state.currentQuestion,
      lastResponse: state.lastResponse,
      score: state.score,
      lastGuessResult: state.lastGuessResult,
      canAdvanceHandoff: state.phase === "private-handoff" && privateRevealAuthorized,
    };
  },
};
