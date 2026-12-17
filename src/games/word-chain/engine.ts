import type { Language } from "@/domain/types";
import type { EngineContext, EngineError, EngineResult, GameEngine, RandomSource } from "@/core/game-engine";
import type { GameViewer, Seat } from "@/core/seat";
import { isViewerAuthorized, validateSeatAssignments } from "@/core/seat";
import { isRetryableChainInput, normalizeChainWord, validateNextWord } from "./rules";

export interface WordChainConfig {
  readonly language: Language;
  readonly seats: readonly Seat[];
  readonly firstWord: string;
}

export type WordChainAction = {
  readonly type: "submit-word";
  readonly word: string;
};

export type WordChainEndReason = "wrong-letter" | "duplicate";

export interface WordChainState {
  readonly schema: 1;
  readonly gameId: "word-chain";
  readonly language: Language;
  readonly seats: readonly Seat[];
  readonly words: readonly string[];
  readonly currentSeatIndex: number;
  readonly phase: "playing" | "ended";
  readonly endedBySeatId: string | null;
  readonly endReason: WordChainEndReason | null;
  readonly lastActionAt: number | null;
}

export interface WordChainView {
  readonly phase: "playing" | "ended";
  readonly words: readonly string[];
  readonly currentSeatId: string | null;
  readonly isYourTurn: boolean;
  readonly endReason: WordChainEndReason | null;
  readonly endedBySeatId: string | null;
}

function failure(
  code: EngineError["code"],
  message: string,
  details?: Readonly<Record<string, string>>,
): EngineResult<never> {
  return { ok: false, error: { code, message, ...(details ? { details } : {}) } };
}

function isValidFirstWord(value: string, language: Language): boolean {
  const trimmed = value.trim();
  if (!trimmed || /\s/u.test(trimmed)) return false;
  const normalized = normalizeChainWord(trimmed, language);
  return !!normalized && /^\p{L}+$/u.test(normalized);
}

function isConsistentState(state: WordChainState): boolean {
  if (
    !state ||
    typeof state !== "object" ||
    state.schema !== 1 ||
    state.gameId !== "word-chain" ||
    !["ar", "en", "fr", "es"].includes(state.language) ||
    !Array.isArray(state.seats) ||
    state.seats.length < 2 ||
    state.seats.length > 18 ||
    !Array.isArray(state.words) ||
    state.words.length === 0 ||
    !Number.isSafeInteger(state.currentSeatIndex) ||
    state.currentSeatIndex < 0 ||
    state.currentSeatIndex >= state.seats.length ||
    !["playing", "ended"].includes(state.phase) ||
    !(state.lastActionAt === null || (Number.isFinite(state.lastActionAt) && state.lastActionAt >= 0))
  ) {
    return false;
  }

  if (!validateSeatAssignments(state.seats).ok) return false;

  const normalizedWords = new Set<string>();
  for (const word of state.words) {
    if (typeof word !== "string" || !isValidFirstWord(word, state.language)) return false;
    const normalized = normalizeChainWord(word, state.language);
    if (!normalized || normalizedWords.has(normalized)) return false;
    normalizedWords.add(normalized);
  }

  if (state.phase === "playing") {
    return state.endedBySeatId === null && state.endReason === null;
  }

  const currentSeat = state.seats[state.currentSeatIndex];
  return (
    (state.endReason === "wrong-letter" || state.endReason === "duplicate") &&
    currentSeat !== undefined &&
    state.endedBySeatId === currentSeat.id
  );
}

export function validateWordChainState(state: unknown): EngineResult<WordChainState> {
  if (!isConsistentState(state as WordChainState)) {
    return failure("invalid-state", "The saved Word Chain state is not valid.");
  }
  return { ok: true, value: state as WordChainState };
}

export const wordChainEngine: GameEngine<
  WordChainConfig,
  WordChainState,
  WordChainAction,
  GameViewer,
  WordChainView
> = {
  init(config: WordChainConfig, _rng: RandomSource): EngineResult<WordChainState> {
    if (!config || !["ar", "en", "fr", "es"].includes(config.language)) {
      return failure("invalid-config", "A supported game language is required.");
    }

    const validatedSeats = validateSeatAssignments(config.seats);
    if (!validatedSeats.ok || validatedSeats.value.length < 2 || validatedSeats.value.length > 18) {
      return failure("invalid-config", "Word Chain requires 2 to 18 unique player seats.");
    }
    if (!isValidFirstWord(config.firstWord, config.language)) {
      return failure("invalid-config", "The first word must contain letters only and no spaces.");
    }

    return {
      ok: true,
      value: {
        schema: 1,
        gameId: "word-chain",
        language: config.language,
        seats: validatedSeats.value,
        words: [config.firstWord.trim()],
        currentSeatIndex: 0,
        phase: "playing",
        endedBySeatId: null,
        endReason: null,
        lastActionAt: null,
      },
    };
  },

  reduce(
    state: WordChainState,
    action: WordChainAction,
    context: EngineContext,
  ): EngineResult<WordChainState> {
    if (!isConsistentState(state)) {
      return failure("invalid-state", "The saved Word Chain state is not valid.");
    }
    if (state.phase !== "playing") {
      return failure("conflict", "Word Chain has already ended.");
    }
    if (!action || action.type !== "submit-word" || typeof action.word !== "string") {
      return failure("invalid-action", "A word submission is required.");
    }
    if (
      !context ||
      !context.seat ||
      typeof context.seat.id !== "string" ||
      typeof context.seat.playerId !== "string" ||
      typeof context.seat.deviceId !== "string" ||
      !Number.isFinite(context.now) ||
      context.now < 0
    ) {
      return failure("invalid-action", "The authoritative action context is invalid.");
    }

    const currentSeat = state.seats[state.currentSeatIndex];
    if (
      !currentSeat ||
      currentSeat.id !== context.seat.id ||
      currentSeat.playerId !== context.seat.playerId ||
      currentSeat.deviceId !== context.seat.deviceId
    ) {
      return failure("not-authorized", "This seat does not own the current turn.");
    }

    const previousWord = state.words[state.words.length - 1] ?? "";
    const validation = validateNextWord(action.word, previousWord, state.words, state.language);

    if (isRetryableChainInput(validation)) {
      return failure(
        "invalid-action",
        "The entry needs correction; the turn remains active.",
        { validation },
      );
    }

    if (validation === "wrong-letter" || validation === "duplicate") {
      const ended: WordChainState = {
        ...state,
        phase: "ended",
        endedBySeatId: currentSeat.id,
        endReason: validation,
        lastActionAt: context.now,
      };
      return isConsistentState(ended)
        ? { ok: true, value: ended }
        : failure("invalid-state", "The Word Chain result could not be recorded safely.");
    }

    const nextState: WordChainState = {
      ...state,
      words: [...state.words, action.word.trim()],
      currentSeatIndex: (state.currentSeatIndex + 1) % state.seats.length,
      lastActionAt: context.now,
    };
    return isConsistentState(nextState)
      ? { ok: true, value: nextState }
      : failure("invalid-state", "The Word Chain entry could not be recorded safely.");
  },

  view(state: WordChainState, viewer: GameViewer): WordChainView {
    const currentSeat = state.seats[state.currentSeatIndex];
    const isCurrentViewer = Boolean(
      currentSeat &&
      viewer &&
      isViewerAuthorized(viewer, state.seats, currentSeat.deviceId) &&
      viewer.activeSeatId === currentSeat.id,
    );

    return {
      phase: state.phase,
      words: [...state.words],
      currentSeatId: currentSeat?.id ?? null,
      isYourTurn: isCurrentViewer && state.phase === "playing",
      endReason: state.endReason,
      endedBySeatId: state.endedBySeatId,
    };
  },
};
