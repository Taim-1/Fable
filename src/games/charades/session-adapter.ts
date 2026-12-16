import type { Player } from "@/domain/types";
import type { EngineResult } from "@/core/game-engine";
import type { GameViewer } from "@/core/seat";
import { validateSeatAssignments } from "@/core/seat";
import {
  charadesEngine,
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
  if (
    !state ||
    typeof state !== "object" ||
    !Array.isArray(state.seats) ||
    !Number.isSafeInteger(state.currentSeatIndex) ||
    state.currentSeatIndex < 0 ||
    state.currentSeatIndex >= state.seats.length ||
    !validateSeatAssignments(state.seats).ok
  ) {
    return invalidLegacyState("The saved Charades session is not valid.");
  }

  const seat = state.seats[state.currentSeatIndex];
  if (!seat || seat.playerId !== playerId) {
    return {
      ok: false,
      error: { code: "not-authorized", message: "This player does not own the current Charades turn." },
    };
  }
  return charadesEngine.reduce(state, { type: "resolve-turn", outcome }, { seat, now });
}

export function advanceCharadesTurn(
  state: CharadesState,
  playerId: string,
  now: number,
): EngineResult<CharadesState> {
  if (
    !state ||
    typeof state !== "object" ||
    !Array.isArray(state.seats) ||
    !Number.isSafeInteger(state.currentSeatIndex) ||
    state.currentSeatIndex < 0 ||
    state.currentSeatIndex >= state.seats.length ||
    !validateSeatAssignments(state.seats).ok
  ) {
    return invalidLegacyState("The saved Charades session is not valid.");
  }

  const seat = state.seats[state.currentSeatIndex];
  if (!seat || seat.playerId !== playerId) {
    return {
      ok: false,
      error: { code: "not-authorized", message: "This player does not own the current Charades turn." },
    };
  }
  return charadesEngine.reduce(state, { type: "advance-turn" }, { seat, now });
}

export function getCharadesSessionView(state: CharadesState): CharadesView {
  const activeSeat = state.seats[state.currentSeatIndex]!;
  const viewer: GameViewer = {
    deviceId: PASS_AND_PLAY_DEVICE_ID,
    seatIds: state.seats.map(seat => seat.id),
    activeSeatId: activeSeat.id,
  };
  return charadesEngine.view(state, viewer);
}
