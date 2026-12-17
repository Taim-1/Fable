import type { Player } from "@/domain/types";
import type { EngineResult } from "@/core/game-engine";
import { dispatchLocalSnapshotAction, getLocalSnapshotView } from "@/core/local-transport";
import type { GameViewer } from "@/core/seat";
import {
  mostLikelyEngine,
  validateMostLikelyState,
  type MostLikelyState,
  type MostLikelyView,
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
  return {
    ok: false,
    error: { code: "invalid-state", message },
  };
}

/** Create the engine session used by the existing one-phone Most Likely flow. */
export function createMostLikelySession(
  players: readonly Pick<Player, "id">[],
): EngineResult<MostLikelyState> {
  return mostLikelyEngine.init({
    seats: createSeats(players),
  }, () => 0);
}

/**
 * Restore the index-based ballot checkpoint from the previous UI implementation.
 * Accepted targets are replayed in voter order, preserving an in-progress round.
 */
export function restoreMostLikelySession(
  players: readonly Pick<Player, "id">[],
  acceptedVoteIndexes: readonly number[],
): EngineResult<MostLikelyState> {
  if (!Array.isArray(acceptedVoteIndexes) || acceptedVoteIndexes.length > players.length) {
    return invalidLegacyState("The saved Most Likely ballot has an invalid length.");
  }

  const initialized = createMostLikelySession(players);
  if (!initialized.ok) return initialized;

  let state = initialized.value;
  for (let index = 0; index < acceptedVoteIndexes.length; index += 1) {
    const targetIndex = acceptedVoteIndexes[index];
    const voterSeat = state.seats[state.currentSeatIndex];
    const targetSeat = Number.isSafeInteger(targetIndex) && targetIndex >= 0
      ? state.seats[targetIndex]
      : undefined;

    if (!voterSeat || !targetSeat || state.phase !== "voting") {
      return invalidLegacyState("The saved Most Likely ballot contains an invalid player index.");
    }

    const transition = mostLikelyEngine.reduce(state, {
      type: "cast-vote",
      targetSeatId: targetSeat.id,
    }, {
      seat: voterSeat,
      now: index,
    });

    if (!transition.ok) {
      return invalidLegacyState("The saved Most Likely ballot cannot be restored safely.");
    }
    state = transition.value;
  }

  return { ok: true, value: state };
}

/** Cast a vote only for the player who currently owns the voting turn. */
export function submitMostLikelyVote(
  state: MostLikelyState,
  voterPlayerId: string,
  targetPlayerId: string,
  now: number,
): EngineResult<MostLikelyState> {
  const validated = validateMostLikelyState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  const voterSeat = session.seats[session.currentSeatIndex];
  if (!voterSeat || voterSeat.playerId !== voterPlayerId) {
    return {
      ok: false,
      error: {
        code: "not-authorized",
        message: "This player does not own the current Most Likely voting turn.",
      },
    };
  }

  const targetSeat = session.seats.find(seat => seat.playerId === targetPlayerId);
  if (!targetSeat) {
    return {
      ok: false,
      error: {
        code: "invalid-action",
        message: "The selected vote target is not in this session.",
      },
    };
  }

  return dispatchLocalSnapshotAction(
    mostLikelyEngine,
    { seats: session.seats },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    voterSeat.id,
    { type: "cast-vote", targetSeatId: targetSeat.id },
    now,
    validateMostLikelyState,
  );
}

/** Project turn metadata and outcome through LocalTransport; ballots remain private. */
export function getMostLikelySessionView(state: MostLikelyState): EngineResult<MostLikelyView> {
  const validated = validateMostLikelyState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  const activeSeat = session.phase === "voting"
    ? session.seats[session.currentSeatIndex]
    : undefined;
  const viewer: GameViewer = {
    deviceId: PASS_AND_PLAY_DEVICE_ID,
    seatIds: session.seats.map(seat => seat.id),
    ...(activeSeat ? { activeSeatId: activeSeat.id } : {}),
  };

  return getLocalSnapshotView(
    mostLikelyEngine,
    { seats: session.seats },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    viewer,
    validateMostLikelyState,
  );
}
