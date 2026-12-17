import type { Player, Language } from "@/domain/types";
import type { EngineError, EngineResult } from "@/core/game-engine";
import { dispatchLocalSnapshotAction, getLocalSnapshotView } from "@/core/local-transport";
import type { GameViewer } from "@/core/seat";
import {
  validateWordChainState,
  wordChainEngine,
  type WordChainState,
  type WordChainView,
} from "./engine";
import type { ChainValidation } from "./rules";

const PASS_AND_PLAY_DEVICE_ID = "fable-pass-and-play";

function createSeats(players: readonly Pick<Player, "id">[]) {
  return players.map(player => ({
    id: player.id,
    playerId: player.id,
    deviceId: PASS_AND_PLAY_DEVICE_ID,
  }));
}

/** Create the engine state used by the existing one-phone Word Chain session. */
export function createWordChainSession(
  players: readonly Pick<Player, "id">[],
  language: Language,
  firstWord: string,
): EngineResult<WordChainState> {
  return wordChainEngine.init({
    language,
    seats: createSeats(players),
    firstWord,
  }, () => 0);
}

/**
 * Rebuild a checkpoint written by the previous UI implementation.
 * The old UI stored only the accepted word list, so replaying that list is
 * sufficient to recover the current seat without changing any saved data.
 */
export function restoreWordChainSession(
  players: readonly Pick<Player, "id">[],
  language: Language,
  acceptedWords: readonly string[],
): EngineResult<WordChainState> {
  const firstWord = acceptedWords[0];
  if (!firstWord) {
    return {
      ok: false,
      error: {
        code: "invalid-state",
        message: "The saved Word Chain does not contain its opening word.",
      },
    };
  }

  const initialized = createWordChainSession(players, language, firstWord);
  if (!initialized.ok) return initialized;

  let state = initialized.value;
  for (let index = 1; index < acceptedWords.length; index += 1) {
    const seat = state.seats[state.currentSeatIndex];
    const word = acceptedWords[index];
    if (!seat || typeof word !== "string") {
      return {
        ok: false,
        error: {
          code: "invalid-state",
          message: "The saved Word Chain history is incomplete.",
        },
      };
    }

    const transition = wordChainEngine.reduce(state, {
      type: "submit-word",
      word,
    }, {
      seat,
      now: index,
    });

    if (!transition.ok || transition.value.phase !== "playing") {
      return {
        ok: false,
        error: {
          code: "invalid-state",
          message: "The saved Word Chain history cannot be restored safely.",
        },
      };
    }
    state = transition.value;
  }

  return { ok: true, value: state };
}

/** Submit only for the player who currently owns the engine's turn. */
export function submitWordChainSession(
  state: WordChainState,
  playerId: string,
  word: string,
  now: number,
): EngineResult<WordChainState> {
  const validated = validateWordChainState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  const seat = session.seats[session.currentSeatIndex];
  if (!seat || seat.playerId !== playerId) {
    return {
      ok: false,
      error: {
        code: "not-authorized",
        message: "This player does not own the current Word Chain turn.",
      },
    };
  }

  return dispatchLocalSnapshotAction(
    wordChainEngine,
    {
      language: session.language,
      seats: session.seats,
      firstWord: session.words[0] ?? "",
    },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    seat.id,
    { type: "submit-word", word },
    now,
    validateWordChainState,
  );
}

/** Project the saved session through the shared Pass & Play transport boundary. */
export function getWordChainSessionView(state: WordChainState): EngineResult<WordChainView> {
  const validated = validateWordChainState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  const activeSeat = session.seats[session.currentSeatIndex];
  const viewer: GameViewer = {
    deviceId: PASS_AND_PLAY_DEVICE_ID,
    seatIds: session.seats.map(seat => seat.id),
    ...(activeSeat ? { activeSeatId: activeSeat.id } : {}),
  };

  return getLocalSnapshotView(
    wordChainEngine,
    {
      language: session.language,
      seats: session.seats,
      firstWord: session.words[0] ?? "",
    },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    viewer,
    validateWordChainState,
  );
}

export function getWordChainRetryableValidation(
  error: EngineError,
): ChainValidation | null {
  const validation = error.details?.validation;
  switch (validation) {
    case "empty":
    case "letters-only":
    case "multiple-words":
      return validation;
    default:
      return null;
  }
}
