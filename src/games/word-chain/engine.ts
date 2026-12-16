import type { Language } from "@/domain/types";
import type { EngineContext, EngineError, EngineResult, GameEngine, RandomSource } from "@/core/game-engine";
import type { GameViewer, Seat } from "@/core/seat";
import { validateSeatAssignments } from "@/core/seat";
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
    if (!state || state.schema !== 1 || state.gameId !== "word-chain" || state.phase !== "playing") {
      return failure("invalid-state", "Word Chain is not in a playable state.");
    }
    if (!action || action.type !== "submit-word" || typeof action.word !== "string") {
      return failure("invalid-action", "A word submission is required.");
    }
    if (!Number.isFinite(context.now) || context.now < 0) {
      return failure("invalid-action", "The authoritative action time is invalid.");
    }

    const currentSeat = state.seats[state.currentSeatIndex];
    if (!currentSeat || currentSeat.id !== context.seat.id || currentSeat.deviceId !== context.seat.deviceId) {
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
      return {
        ok: true,
        value: {
          ...state,
          phase: "ended",
          endedBySeatId: currentSeat.id,
          endReason: validation,
          lastActionAt: context.now,
        },
      };
    }

    return {
      ok: true,
      value: {
        ...state,
        words: [...state.words, action.word.trim()],
        currentSeatIndex: (state.currentSeatIndex + 1) % state.seats.length,
        lastActionAt: context.now,
      },
    };
  },

  view(state: WordChainState, viewer: GameViewer): WordChainView {
    const currentSeat = state.seats[state.currentSeatIndex];
    return {
      phase: state.phase,
      words: [...state.words],
      currentSeatId: currentSeat?.id ?? null,
      isYourTurn: !!currentSeat && viewer.activeSeatId === currentSeat.id,
      endReason: state.endReason,
      endedBySeatId: state.endedBySeatId,
    };
  },
};
