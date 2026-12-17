import type { Player } from "@/domain/types";
import type { EngineResult } from "@/core/game-engine";
import { dispatchLocalSnapshotAction, getLocalSnapshotView } from "@/core/local-transport";
import type { GameViewer } from "@/core/seat";
import {
  charadesEngine,
  validateCharadesState,
  type CharadesState,
  type CharadesTurnOutcome,
  type CharadesView,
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

function normalizeLegacyStreaks(
  players: readonly Pick<Player, "id">[],
  streaks: Readonly<Record<string, number>>,
): Record<string, number> {
  return Object.fromEntries(players.map(player => {
    const value = streaks?.[player.id];
    return [player.id, Number.isSafeInteger(value) && value >= 0 ? value : 0];
  }));
}

export function createCharadesSession(
  players: readonly Pick<Player, "id">[],
  initialStreaks: Readonly<Record<string, number>> = {},
): EngineResult<CharadesState> {
  return charadesEngine.init({
    seats: createSeats(players),
    initialStreaks: normalizeLegacyStreaks(players, initialStreaks),
    initialScore: 0,
  }, () => 0);
}

/** Restore an in-progress checkpoint written before Charades had its own engine state. */
export function restoreCharadesSession(
  players: readonly Pick<Player, "id">[],
  legacyStreaks: Readonly<Record<string, number>>,
  score: number,
  currentSeatIndex: number,
  phase: "playing" | "turn-result" | "ended",
): EngineResult<CharadesState> {
  if (!Array.isArray(players) || players.length < 3 || players.length > 18) {
    return invalidLegacyState("The saved Charades player roster is invalid.");
  }
  const streaks = normalizeLegacyStreaks(players, legacyStreaks);
  const restored = charadesEngine.init({
    seats: createSeats(players),
    initialStreaks: streaks,
    initialScore: score,
    currentSeatIndex,
    initialPhase: phase,
  }, () => 0);
  return restored.ok
    ? restored
    : invalidLegacyState("The saved Charades checkpoint cannot be restored safely.");
}

export function resolveCharadesTurn(
  state: CharadesState,
  playerId: string,
  outcome: Exclude<CharadesTurnOutcome, "legacy">,
  now: number,
): EngineResult<CharadesState> {
  const validated = validateCharadesState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  const seat = session.seats[session.currentSeatIndex];
  if (!seat || seat.playerId !== playerId) {
    return {
      ok: false,
      error: { code: "not-authorized", message: "This player does not own the current Charades turn." },
    };
  }

  return dispatchLocalSnapshotAction(
    charadesEngine,
    {
      seats: session.seats,
      initialStreaks: session.streaks,
      initialScore: session.score,
      currentSeatIndex: session.currentSeatIndex,
      initialPhase: session.phase,
    },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    seat.id,
    { type: "resolve-turn", outcome },
    now,
    validateCharadesState,
  );
}

export function advanceCharadesTurn(
  state: CharadesState,
  playerId: string,
  now: number,
): EngineResult<CharadesState> {
  const validated = validateCharadesState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  const seat = session.seats[session.currentSeatIndex];
  if (!seat || seat.playerId !== playerId) {
    return {
      ok: false,
      error: { code: "not-authorized", message: "This player does not own the current Charades turn." },
    };
  }

  return dispatchLocalSnapshotAction(
    charadesEngine,
    {
      seats: session.seats,
      initialStreaks: session.streaks,
      initialScore: session.score,
      currentSeatIndex: session.currentSeatIndex,
      initialPhase: session.phase,
    },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    seat.id,
    { type: "advance-turn" },
    now,
    validateCharadesState,
  );
}

/** Project only the active player's streak through LocalTransport. */
export function getCharadesSessionView(state: CharadesState): EngineResult<CharadesView> {
  const validated = validateCharadesState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  const activeSeat = session.seats[session.currentSeatIndex]!;
  const viewer: GameViewer = {
    deviceId: PASS_AND_PLAY_DEVICE_ID,
    seatIds: session.seats.map(seat => seat.id),
    activeSeatId: activeSeat.id,
  };

  return getLocalSnapshotView(
    charadesEngine,
    {
      seats: session.seats,
      initialStreaks: session.streaks,
      initialScore: session.score,
      currentSeatIndex: session.currentSeatIndex,
      initialPhase: session.phase,
    },
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    viewer,
    validateCharadesState,
  );
}
