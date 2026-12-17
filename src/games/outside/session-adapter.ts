import type { Player } from "@/domain/types";
import type { EngineResult, RandomSource } from "@/core/game-engine";
import { dispatchLocalSnapshotAction, getLocalSnapshotView } from "@/core/local-transport";
import type { GameViewer } from "@/core/seat";
import {
  outsideEngine,
  validateOutsideState,
  type OutsideState,
  type OutsideView,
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

export interface LegacyOutsideCheckpoint {
  readonly outsiderIndex: number;
  readonly currentSeatIndex: number;
  readonly votes: readonly number[];
  readonly voteIndex: number;
  readonly phase: string;
  readonly score: number;
  readonly guess?: string;
}

export function createOutsideSession(
  players: readonly Pick<Player, "id">[],
  secretWord: string,
  language: string,
  previousOutsiderSeatIndex: number | null,
  rng: RandomSource,
): EngineResult<OutsideState> {
  return outsideEngine.init({
    seats: createSeats(players),
    secretWord,
    language,
    previousOutsiderSeatIndex,
  }, rng);
}

function configFromOutsideState(state: OutsideState) {
  return {
    seats: state.seats,
    secretWord: state.secretWord,
    language: state.language,
    initialOutsiderSeatIndex: state.outsiderSeatIndex,
  };
}

function reduceForPlayer(
  state: OutsideState,
  playerId: string,
  action: import("./engine").OutsideAction,
  now: number,
): EngineResult<OutsideState> {
  const validated = validateOutsideState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  const seat = session.seats.find(item => item.playerId === playerId);
  if (!seat) {
    return { ok: false, error: { code: "not-authorized", message: "This player is not assigned to the Outside the Story session." } };
  }

  return dispatchLocalSnapshotAction(
    outsideEngine,
    configFromOutsideState(session),
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    seat.id,
    action,
    now,
    validateOutsideState,
  );
}

export function startOutsideRound(state: OutsideState, playerId: string, now: number): EngineResult<OutsideState> {
  return reduceForPlayer(state, playerId, { type: "start-round" }, now);
}

export function advanceOutsideHandoff(state: OutsideState, playerId: string, now: number): EngineResult<OutsideState> {
  return reduceForPlayer(state, playerId, { type: "advance-handoff" }, now);
}

export function startOutsideVoting(state: OutsideState, playerId: string, now: number): EngineResult<OutsideState> {
  return reduceForPlayer(state, playerId, { type: "start-voting" }, now);
}

export function submitOutsideVote(
  state: OutsideState,
  voterPlayerId: string,
  targetPlayerId: string,
  now: number,
): EngineResult<OutsideState> {
  const validated = validateOutsideState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  const targetSeat = session.seats.find(seat => seat.playerId === targetPlayerId);
  if (!targetSeat) {
    return { ok: false, error: { code: "invalid-action", message: "The selected vote target is not in this session." } };
  }
  return reduceForPlayer(session, voterPlayerId, { type: "cast-vote", targetSeatId: targetSeat.id }, now);
}

export function submitOutsideGuess(
  state: OutsideState,
  playerId: string,
  guess: string,
  now: number,
): EngineResult<OutsideState> {
  return reduceForPlayer(state, playerId, { type: "submit-guess", guess }, now);
}

/** Restore the old index-based checkpoint by replaying accepted handoffs and ballots. */
export function restoreOutsideSession(
  players: readonly Pick<Player, "id">[],
  secretWord: string,
  language: string,
  legacy: LegacyOutsideCheckpoint,
): EngineResult<OutsideState> {
  if (!Array.isArray(players) || players.length < 3 || players.length > 20 ||
    !legacy ||
    !Number.isSafeInteger(legacy.outsiderIndex) ||
    legacy.outsiderIndex < 0 || legacy.outsiderIndex >= players.length ||
    !Number.isSafeInteger(legacy.currentSeatIndex) ||
    legacy.currentSeatIndex < 0 || legacy.currentSeatIndex >= players.length ||
    !Number.isSafeInteger(legacy.voteIndex) ||
    legacy.voteIndex < 0 || legacy.voteIndex >= players.length ||
    !Array.isArray(legacy.votes) ||
    legacy.votes.length > players.length ||
    !Number.isSafeInteger(legacy.score) || legacy.score < 0) {
    return invalidLegacyState("The saved Outside the Story player or progress data is invalid.");
  }

  const created = outsideEngine.init({
    seats: createSeats(players),
    secretWord,
    language,
    initialOutsiderSeatIndex: legacy.outsiderIndex,
  }, () => 0);
  if (!created.ok) return invalidLegacyState("The saved Outside the Story round cannot be initialized.");
  if (legacy.phase === "intro") return created;

  const started = outsideEngine.reduce(created.value, { type: "start-round" }, {
    seat: created.value.seats[0]!,
    now: 0,
  });
  if (!started.ok) return invalidLegacyState("The saved Outside the Story round cannot be started.");
  let state = started.value;

  const replayHandoffs = (count: number): boolean => {
    for (let index = 0; index < count; index += 1) {
      const seat = state.seats[state.currentSeatIndex];
      if (!seat) return false;
      const result = outsideEngine.reduce(state, { type: "advance-handoff" }, { seat, now: index + 1 });
      if (!result.ok) return false;
      state = result.value;
    }
    return true;
  };

  if (legacy.phase === "handoff" || legacy.phase === "reveal-confirm" || legacy.phase === "reveal") {
    if (!replayHandoffs(legacy.currentSeatIndex) || state.phase !== "private-handoff") {
      return invalidLegacyState("The saved Outside the Story private handoff cannot be restored.");
    }
    return { ok: true, value: state };
  }

  if (!replayHandoffs(players.length) || state.phase !== "discussion") {
    return invalidLegacyState("The saved Outside the Story discussion cannot be restored.");
  }
  if (legacy.phase === "discussion") return { ok: true, value: state };

  const startedVoting = outsideEngine.reduce(state, { type: "start-voting" }, {
    seat: state.seats[0]!,
    now: players.length + 1,
  });
  if (!startedVoting.ok) return invalidLegacyState("The saved Outside the Story vote cannot be restored.");
  state = startedVoting.value;

  for (let index = 0; index < legacy.votes.length; index += 1) {
    const targetIndex = legacy.votes[index];
    const voter = state.seats[state.currentSeatIndex];
    const target = Number.isSafeInteger(targetIndex) && targetIndex >= 0
      ? state.seats[targetIndex]
      : undefined;
    if (!voter || !target) {
      return invalidLegacyState("The saved Outside the Story ballot contains an invalid player index.");
    }
    const result = outsideEngine.reduce(state, { type: "cast-vote", targetSeatId: target.id }, {
      seat: voter,
      now: players.length + index + 2,
    });
    if (!result.ok) return invalidLegacyState("The saved Outside the Story ballot cannot be replayed safely.");
    state = result.value;
  }

  if (legacy.phase === "vote-handoff" || legacy.phase === "vote") {
    if (legacy.voteIndex !== legacy.votes.length ||
      state.phase !== "voting" ||
      state.votes.length !== legacy.votes.length ||
      state.currentSeatIndex !== legacy.votes.length) {
      return invalidLegacyState("The saved Outside the Story voting turn is inconsistent.");
    }
    return { ok: true, value: state };
  }

  if (legacy.phase === "guess") {
    return state.phase === "final-guess" && legacy.score === state.score
      ? { ok: true, value: state }
      : invalidLegacyState("The saved Outside the Story final-guess phase is inconsistent.");
  }

  if (legacy.phase === "result") {
    if (state.phase === "final-guess") {
      if (!legacy.guess?.trim()) {
        return invalidLegacyState("The saved Outside the Story final guess is missing.");
      }
      const outsider = state.seats[state.outsiderSeatIndex]!;
      const guessed = outsideEngine.reduce(state, { type: "submit-guess", guess: legacy.guess }, {
        seat: outsider,
        now: players.length + legacy.votes.length + 2,
      });
      if (!guessed.ok) return invalidLegacyState("The saved Outside the Story final guess cannot be restored.");
      state = guessed.value;
    }
    if (state.phase !== "ended" || legacy.score !== state.score) {
      return invalidLegacyState("The saved Outside the Story result is inconsistent.");
    }
    return { ok: true, value: state };
  }

  return invalidLegacyState("The saved Outside the Story phase cannot be restored.");
}

/** Project only the active Pass & Play seat's card; no other seat receives the word. */
export function getOutsideSessionView(
  state: OutsideState,
  activeSeatIndex = state.currentSeatIndex,
): EngineResult<OutsideView> {
  const validated = validateOutsideState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  if (!Number.isSafeInteger(activeSeatIndex) || activeSeatIndex < 0 || activeSeatIndex >= session.seats.length) {
    return invalidLegacyState("The selected Outside the Story viewer seat is invalid.");
  }

  const activeSeat = session.seats[activeSeatIndex]!;
  const viewer: GameViewer = {
    deviceId: PASS_AND_PLAY_DEVICE_ID,
    seatIds: session.seats.map(seat => seat.id),
    activeSeatId: activeSeat.id,
  };

  return getLocalSnapshotView(
    outsideEngine,
    configFromOutsideState(session),
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    viewer,
    validateOutsideState,
  );
}
