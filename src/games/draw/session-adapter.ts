import type { Player } from "@/domain/types";
import type { EngineResult, RandomSource } from "@/core/game-engine";
import { dispatchLocalSnapshotAction, getLocalSnapshotView } from "@/core/local-transport";
import type { GameViewer } from "@/core/seat";
import {
  drawEngine,
  validateDrawState,
  type DrawPhase,
  type DrawState,
  type DrawView,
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

export function createDrawSession(
  players: readonly Pick<Player, "id">[],
  previousArtistSeatIndex: number | null,
  rng: RandomSource,
): EngineResult<DrawState> {
  return drawEngine.init({
    seats: createSeats(players),
    previousArtistSeatIndex,
  }, rng);
}

/** Restore an existing Pass & Play checkpoint without changing its artist or outcome. */
export function restoreDrawSession(
  players: readonly Pick<Player, "id">[],
  artistSeatIndex: number,
  legacyPhase: string,
  legacyScore: number,
): EngineResult<DrawState> {
  if (!Array.isArray(players) || players.length < 3 || players.length > 18 ||
    !Number.isSafeInteger(artistSeatIndex) ||
    !Number.isSafeInteger(legacyScore) ||
    (legacyScore !== 0 && legacyScore !== 1)) {
    return invalidLegacyState("The saved Draw & Guess player or score data is invalid.");
  }

  let phase: DrawPhase;
  let lastResult: DrawState["lastResult"] = null;
  if (legacyPhase === "handoff" || legacyPhase === "reveal-confirm" || legacyPhase === "reveal" || legacyPhase === "intro") {
    phase = "ready";
  } else if (legacyPhase === "drawing") {
    phase = "drawing";
  } else if (legacyPhase === "draw-review") {
    phase = "review";
  } else if (legacyPhase === "result") {
    phase = "ended";
    lastResult = { guessed: legacyScore === 1, points: legacyScore === 1 ? 1 : 0 };
  } else {
    return invalidLegacyState("The saved Draw & Guess phase cannot be restored.");
  }

  const restored = drawEngine.init({
    seats: createSeats(players),
    initialArtistSeatIndex: artistSeatIndex,
    initialState: {
      phase,
      score: phase === "ended" ? legacyScore : 0,
      lastResult,
    },
  }, () => 0);

  return restored.ok
    ? restored
    : invalidLegacyState("The saved Draw & Guess checkpoint cannot be restored safely.");
}

function configFromDrawState(state: DrawState) {
  return {
    seats: state.seats,
    initialArtistSeatIndex: state.artistSeatIndex,
    initialState: {
      phase: state.phase,
      score: state.score,
      lastResult: state.lastResult,
    },
  };
}

function reduceForArtist(
  state: DrawState,
  playerId: string,
  action: import("./engine").DrawAction,
  now: number,
): EngineResult<DrawState> {
  const validated = validateDrawState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  const artist = session.seats[session.artistSeatIndex];
  if (!artist || artist.playerId !== playerId) {
    return { ok: false, error: { code: "not-authorized", message: "Only the selected artist can advance this Draw & Guess round." } };
  }

  return dispatchLocalSnapshotAction(
    drawEngine,
    configFromDrawState(session),
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    artist.id,
    action,
    now,
    validateDrawState,
  );
}

export function startDrawDrawing(state: DrawState, playerId: string, now: number): EngineResult<DrawState> {
  return reduceForArtist(state, playerId, { type: "start-drawing" }, now);
}

export function finishDrawDrawing(state: DrawState, playerId: string, now: number): EngineResult<DrawState> {
  return reduceForArtist(state, playerId, { type: "finish-drawing" }, now);
}

export function resolveDrawResult(
  state: DrawState,
  playerId: string,
  guessed: boolean,
  now: number,
): EngineResult<DrawState> {
  return reduceForArtist(state, playerId, { type: "resolve-drawing", guessed }, now);
}

/** Project drawing controls through LocalTransport for the selected active seat. */
export function getDrawSessionView(
  state: DrawState,
  activeSeatIndex = state.artistSeatIndex,
): EngineResult<DrawView> {
  const validated = validateDrawState(state);
  if (!validated.ok) return validated;

  const session = validated.value;
  if (!Number.isSafeInteger(activeSeatIndex) || activeSeatIndex < 0 || activeSeatIndex >= session.seats.length) {
    return invalidLegacyState("The selected Draw & Guess viewer seat is invalid.");
  }

  const activeSeat = session.seats[activeSeatIndex]!;
  const viewer: GameViewer = {
    deviceId: PASS_AND_PLAY_DEVICE_ID,
    seatIds: session.seats.map(seat => seat.id),
    activeSeatId: activeSeat.id,
  };

  return getLocalSnapshotView(
    drawEngine,
    configFromDrawState(session),
    PASS_AND_PLAY_DEVICE_ID,
    session.seats,
    session,
    viewer,
    validateDrawState,
  );
}
