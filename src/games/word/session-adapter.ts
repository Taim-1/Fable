import type { Player } from "@/domain/types";
import type { EngineResult } from "@/core/game-engine";
import { dispatchLocalSnapshotAction, getLocalSnapshotView } from "@/core/local-transport";
import type { GameViewer } from "@/core/seat";
import {
  validateWordState,
  wordEngine,
  type WordState,
  type WordTurnOutcome,
  type WordView,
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

function readTeamScores(scores: readonly number[]): EngineResult<readonly [number, number]> {
  if (
    !Array.isArray(scores) ||
    scores.length !== 2 ||
    scores.some(value => !Number.isSafeInteger(value) || value < 0)
  ) {
    return invalidLegacyState("The saved Guess the Word team scores are invalid.");
  }
  return { ok: true, value: [scores[0]!, scores[1]!] };
}

export function createWordSession(
  players: readonly Pick<Player, "id">[],
  initialTeamScores: readonly number[] = [0, 0],
): EngineResult<WordState> {
  const scores = readTeamScores(initialTeamScores);
  if (!scores.ok) return scores;
  return wordEngine.init({
    seats: createSeats(players),
    initialTeamScores: scores.value,
    initialPhase: "ready",
  }, () => 0);
}

/** Restore the previous UI checkpoint without changing team totals or the active player. */
export function restoreWordSession(
  players: readonly Pick<Player, "id">[],
  legacyTeamScores: readonly number[],
  currentSeatIndex: number,
  phase: "ready" | "playing" | "turn-result" | "ended",
): EngineResult<WordState> {
  const scores = readTeamScores(legacyTeamScores);
  if (!scores.ok) return scores;
  if (!Array.isArray(players) || players.length < 4 || players.length > 20) {
    return invalidLegacyState("The saved Guess the Word player roster is invalid.");
  }

  const restoredPhase = phase === "turn-result" && currentSeatIndex === players.length - 1
    ? "ended"
    : phase;
  const restored = wordEngine.init({
    seats: createSeats(players),
    initialTeamScores: scores.value,
    currentSeatIndex,
    initialPhase: restoredPhase,
  }, () => 0);

  return restored.ok
    ? restored
    : invalidLegacyState("The saved Guess the Word checkpoint cannot be restored safely.");
}

export function startWordRound(
  state: WordState,
  firstPlayerId: string,
  now: number,
): EngineResult<WordState> {
  const validated = validateWordState(state);
  if (!validated.ok) return validated;
  const session = validated.value;
  const firstSeat = session.seats[0];
  if (!firstSeat || firstSeat.playerId !== firstPlayerId) {
    return {
      ok: false,
      error: { code: "not-authorized", message: "The first player seat must start the Guess the Word round." },
    };
  }
  return dispatchLocalSnapshotAction(
    wordEngine,
    {
      seats: session.seats,
      initialTeamScores: session.teamScores,
      currentSeatIndex: session.currentSeatIndex,
      initialPhase: session.phase,
    },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    firstSeat.id,
    { type: "start-round" },
    now,
    validateWordState,
  );
}

export function resolveWordTurn(
  state: WordState,
  playerId: string,
  outcome: Exclude<WordTurnOutcome, "legacy">,
  now: number,
): EngineResult<WordState> {
  const validated = validateWordState(state);
  if (!validated.ok) return validated;
  const session = validated.value;
  const seat = session.seats[session.currentSeatIndex];
  if (!seat || seat.playerId !== playerId) {
    return {
      ok: false,
      error: { code: "not-authorized", message: "This player does not own the current Guess the Word turn." },
    };
  }
  return dispatchLocalSnapshotAction(
    wordEngine,
    {
      seats: session.seats,
      initialTeamScores: session.teamScores,
      currentSeatIndex: session.currentSeatIndex,
      initialPhase: session.phase,
    },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    seat.id,
    { type: "resolve-turn", outcome },
    now,
    validateWordState,
  );
}

export function advanceWordTurn(
  state: WordState,
  playerId: string,
  now: number,
): EngineResult<WordState> {
  const validated = validateWordState(state);
  if (!validated.ok) return validated;
  const session = validated.value;
  const seat = session.seats[session.currentSeatIndex];
  if (!seat || seat.playerId !== playerId) {
    return {
      ok: false,
      error: { code: "not-authorized", message: "This player does not own the current Guess the Word turn." },
    };
  }
  return dispatchLocalSnapshotAction(
    wordEngine,
    {
      seats: session.seats,
      initialTeamScores: session.teamScores,
      currentSeatIndex: session.currentSeatIndex,
      initialPhase: session.phase,
    },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    seat.id,
    { type: "advance-turn" },
    now,
    validateWordState,
  );
}

/** Project team scores and active-turn metadata through LocalTransport. */
export function getWordSessionView(state: WordState): EngineResult<WordView> {
  const validated = validateWordState(state);
  if (!validated.ok) return validated;
  const session = validated.value;
  const activeSeat = session.seats[session.currentSeatIndex]!;
  const viewer: GameViewer = {
    deviceId: PASS_AND_PLAY_DEVICE_ID,
    seatIds: session.seats.map(seat => seat.id),
    activeSeatId: activeSeat.id,
  };
  return getLocalSnapshotView(
    wordEngine,
    {
      seats: session.seats,
      initialTeamScores: session.teamScores,
      currentSeatIndex: session.currentSeatIndex,
      initialPhase: session.phase,
    },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    viewer,
    validateWordState,
  );
}
