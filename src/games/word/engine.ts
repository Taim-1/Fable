import type { EngineContext, EngineError, EngineResult, GameEngine, RandomSource } from "@/core/game-engine";
import type { GameViewer, Seat } from "@/core/seat";
import { validateSeatAssignments } from "@/core/seat";

export type WordTeamIndex = 0 | 1;
export type WordTurnOutcome = "correct" | "incorrect" | "timeout" | "legacy";

export interface WordTurnResult {
  readonly outcome: WordTurnOutcome;
  readonly teamIndex: WordTeamIndex;
  readonly points: 0 | 1;
}

export interface WordConfig {
  readonly seats: readonly Seat[];
  readonly initialTeamScores?: readonly [number, number];
  readonly currentSeatIndex?: number;
  readonly initialPhase?: "ready" | "playing" | "turn-result" | "ended";
}

export type WordAction =
  | { readonly type: "start-round" }
  | { readonly type: "resolve-turn"; readonly outcome: "correct" | "incorrect" | "timeout" }
  | { readonly type: "advance-turn" };

export interface WordState {
  readonly schema: 1;
  readonly gameId: "word";
  readonly seats: readonly Seat[];
  readonly currentSeatIndex: number;
  readonly phase: "ready" | "playing" | "turn-result" | "ended";
  readonly teamScores: readonly [number, number];
  readonly lastTurnResult: WordTurnResult | null;
  readonly lastActionAt: number | null;
}

export interface WordView {
  readonly phase: WordState["phase"];
  readonly currentSeatId: string;
  readonly currentSeatIndex: number;
  readonly currentTeamIndex: WordTeamIndex;
  readonly isYourTurn: boolean;
  readonly teamScores: readonly [number, number];
  readonly lastTurnResult: WordTurnResult | null;
  readonly canAdvance: boolean;
}

function failure(code: EngineError["code"], message: string): EngineResult<never> {
  return { ok: false, error: { code, message } };
}

function isValidTurnResult(value: WordTurnResult | null): boolean {
  if (value === null) return true;
  if (
    !value ||
    !["correct", "incorrect", "timeout", "legacy"].includes(value.outcome) ||
    (value.teamIndex !== 0 && value.teamIndex !== 1) ||
    (value.points !== 0 && value.points !== 1)
  ) return false;
  if (value.outcome === "correct") return value.points === 1;
  return value.points === 0;
}

function isConsistentState(state: WordState): boolean {
  if (
    !state ||
    typeof state !== "object" ||
    state.schema !== 1 ||
    state.gameId !== "word" ||
    !Array.isArray(state.seats) ||
    state.seats.length < 4 ||
    state.seats.length > 20 ||
    !Number.isSafeInteger(state.currentSeatIndex) ||
    state.currentSeatIndex < 0 ||
    state.currentSeatIndex >= state.seats.length ||
    !Array.isArray(state.teamScores) ||
    state.teamScores.length !== 2 ||
    state.teamScores.some(value => !Number.isSafeInteger(value) || value < 0) ||
    !isValidTurnResult(state.lastTurnResult) ||
    !(state.lastActionAt === null || (Number.isFinite(state.lastActionAt) && state.lastActionAt >= 0))
  ) return false;

  if (!validateSeatAssignments(state.seats).ok) return false;
  if (state.phase === "ready") {
    return state.currentSeatIndex === 0 && state.lastTurnResult === null;
  }
  if (state.phase === "playing") return state.lastTurnResult === null;
  if (state.phase === "turn-result") {
    return state.currentSeatIndex < state.seats.length - 1 && state.lastTurnResult !== null;
  }
  return state.phase === "ended" &&
    state.currentSeatIndex === state.seats.length - 1 &&
    state.lastTurnResult !== null;
}

export function validateWordState(state: unknown): EngineResult<WordState> {
  if (!isConsistentState(state as WordState)) {
    return failure("invalid-state", "The saved Guess the Word state is not valid.");
  }
  return { ok: true, value: state as WordState };
}

export const wordEngine: GameEngine<
  WordConfig,
  WordState,
  WordAction,
  GameViewer,
  WordView
> = {
  init(config: WordConfig, _rng: RandomSource): EngineResult<WordState> {
    if (!config || !Array.isArray(config.seats)) {
      return failure("invalid-config", "A Guess the Word player roster is required.");
    }

    const validatedSeats = validateSeatAssignments(config.seats);
    if (!validatedSeats.ok || validatedSeats.value.length < 4 || validatedSeats.value.length > 20) {
      return failure("invalid-config", "Guess the Word requires 4 to 20 unique player seats.");
    }

    const currentSeatIndex = config.currentSeatIndex ?? 0;
    const initialPhase = config.initialPhase ?? "ready";
    const scores = config.initialTeamScores ?? [0, 0];
    if (
      !Number.isSafeInteger(currentSeatIndex) ||
      currentSeatIndex < 0 ||
      currentSeatIndex >= validatedSeats.value.length ||
      !Array.isArray(scores) ||
      scores.length !== 2 ||
      scores.some(value => !Number.isSafeInteger(value) || value < 0) ||
      !["ready", "playing", "turn-result", "ended"].includes(initialPhase) ||
      (initialPhase === "ready" && currentSeatIndex !== 0) ||
      (initialPhase === "turn-result" && currentSeatIndex >= validatedSeats.value.length - 1) ||
      (initialPhase === "ended" && currentSeatIndex !== validatedSeats.value.length - 1)
    ) {
      return failure("invalid-config", "The saved Guess the Word scores or turn position are invalid.");
    }

    const lastTurnResult: WordTurnResult | null =
      initialPhase === "turn-result" || initialPhase === "ended"
        ? { outcome: "legacy", teamIndex: (currentSeatIndex % 2) as WordTeamIndex, points: 0 }
        : null;

    const state: WordState = {
      schema: 1,
      gameId: "word",
      seats: validatedSeats.value,
      currentSeatIndex,
      phase: initialPhase,
      teamScores: [scores[0]!, scores[1]!],
      lastTurnResult,
      lastActionAt: null,
    };
    return isConsistentState(state)
      ? { ok: true, value: state }
      : failure("invalid-state", "The Guess the Word session could not be initialized safely.");
  },

  reduce(
    state: WordState,
    action: WordAction,
    context: EngineContext,
  ): EngineResult<WordState> {
    if (!isConsistentState(state)) {
      return failure("invalid-state", "The saved Guess the Word session is not valid.");
    }
    if (!action || !["start-round", "resolve-turn", "advance-turn"].includes(action.type)) {
      return failure("invalid-action", "A supported Guess the Word action is required.");
    }
    if (!context || !context.seat || !Number.isFinite(context.now) || context.now < 0) {
      return failure("invalid-action", "The authoritative action context is invalid.");
    }

    if (action.type === "start-round") {
      const firstSeat = state.seats[0]!;
      if (
        context.seat.id !== firstSeat.id ||
        context.seat.playerId !== firstSeat.playerId ||
        context.seat.deviceId !== firstSeat.deviceId
      ) {
        return failure("not-authorized", "Only the first team seat can begin a Guess the Word round.");
      }
      if (state.phase !== "ready" && state.phase !== "ended") {
        return failure("conflict", "A Guess the Word round is already in progress.");
      }
      return {
        ok: true,
        value: {
          ...state,
          currentSeatIndex: 0,
          phase: "playing",
          lastTurnResult: null,
          lastActionAt: context.now,
        },
      };
    }

    const currentSeat = state.seats[state.currentSeatIndex];
    if (
      !currentSeat ||
      currentSeat.id !== context.seat.id ||
      currentSeat.playerId !== context.seat.playerId ||
      currentSeat.deviceId !== context.seat.deviceId
    ) {
      return failure("not-authorized", "This player does not own the current Guess the Word turn.");
    }

    if (action.type === "resolve-turn") {
      if (state.phase !== "playing") {
        return failure("conflict", "This Guess the Word turn has already been resolved.");
      }
      if (!["correct", "incorrect", "timeout"].includes(action.outcome)) {
        return failure("invalid-action", "The Guess the Word result is not supported.");
      }

      const teamIndex = (state.currentSeatIndex % 2) as WordTeamIndex;
      const points = action.outcome === "correct" ? 1 : 0;
      const nextTeamScore = state.teamScores[teamIndex] + points;
      if (!Number.isSafeInteger(nextTeamScore)) {
        return failure("invalid-state", "The Guess the Word team score has exceeded its safe limit.");
      }
      const teamScores: [number, number] = [...state.teamScores];
      teamScores[teamIndex] = nextTeamScore;

      const lastTurnResult: WordTurnResult = { outcome: action.outcome, teamIndex, points };
      return {
        ok: true,
        value: {
          ...state,
          phase: state.currentSeatIndex === state.seats.length - 1 ? "ended" : "turn-result",
          teamScores,
          lastTurnResult,
          lastActionAt: context.now,
        },
      };
    }

    if (state.phase !== "turn-result" || state.currentSeatIndex >= state.seats.length - 1) {
      return failure("conflict", "There is no next Guess the Word player to advance to.");
    }
    return {
      ok: true,
      value: {
        ...state,
        currentSeatIndex: state.currentSeatIndex + 1,
        phase: "playing",
        lastTurnResult: null,
        lastActionAt: context.now,
      },
    };
  },

  view(state: WordState, viewer: GameViewer): WordView {
    const currentSeat = state.seats[state.currentSeatIndex]!;
    return {
      phase: state.phase,
      currentSeatId: currentSeat.id,
      currentSeatIndex: state.currentSeatIndex,
      currentTeamIndex: (state.currentSeatIndex % 2) as WordTeamIndex,
      isYourTurn: state.phase === "playing" &&
        viewer.deviceId === currentSeat.deviceId &&
        viewer.seatIds.includes(currentSeat.id) &&
        viewer.activeSeatId === currentSeat.id,
      teamScores: [state.teamScores[0], state.teamScores[1]],
      lastTurnResult: state.lastTurnResult,
      canAdvance: state.phase === "turn-result" && state.currentSeatIndex < state.seats.length - 1,
    };
  },
};
