import type { EngineContext, EngineError, EngineResult, GameEngine, RandomSource } from "@/core/game-engine";
import type { GameViewer, Seat } from "@/core/seat";
import { validateSeatAssignments } from "@/core/seat";

export const DRAWING_DURATION_SECONDS = 60;

export type DrawPhase = "ready" | "drawing" | "review" | "ended";

export interface DrawResult {
  readonly guessed: boolean;
  readonly points: 0 | 1;
}

export function scoreDrawing(guessed: boolean): DrawResult {
  return { guessed, points: guessed ? 1 : 0 };
}

export interface DrawInitialState {
  readonly phase?: DrawPhase;
  readonly score?: number;
  readonly lastResult?: DrawResult | null;
}

export interface DrawConfig {
  readonly seats: readonly Seat[];
  readonly previousArtistSeatIndex?: number | null;
  /** Used by the legacy-session adapter when restoring an existing artist. */
  readonly initialArtistSeatIndex?: number;
  readonly initialState?: DrawInitialState;
}

export type DrawAction =
  | { readonly type: "start-drawing" }
  | { readonly type: "finish-drawing" }
  | { readonly type: "resolve-drawing"; readonly guessed: boolean };

export interface DrawState {
  readonly schema: 1;
  readonly gameId: "draw";
  readonly seats: readonly Seat[];
  readonly artistSeatIndex: number;
  readonly phase: DrawPhase;
  readonly score: 0 | 1;
  readonly lastResult: DrawResult | null;
  readonly lastActionAt: number | null;
}

export interface DrawView {
  readonly phase: DrawPhase;
  readonly artistSeatId: string;
  readonly artistSeatIndex: number;
  readonly isArtist: boolean;
  readonly score: 0 | 1;
  readonly lastResult: DrawResult | null;
  readonly canStart: boolean;
  readonly canFinish: boolean;
  readonly canResolve: boolean;
}

function failure(code: EngineError["code"], message: string): EngineResult<never> {
  return { ok: false, error: { code, message } };
}

function isValidDrawResult(value: DrawResult | null): boolean {
  if (value === null) return true;
  return Boolean(
    value &&
    typeof value.guessed === "boolean" &&
    ((value.guessed && value.points === 1) || (!value.guessed && value.points === 0)),
  );
}

function isConsistentState(state: DrawState): boolean {
  if (
    !state ||
    typeof state !== "object" ||
    state.schema !== 1 ||
    state.gameId !== "draw" ||
    !Array.isArray(state.seats) ||
    state.seats.length < 3 ||
    state.seats.length > 18 ||
    !Number.isSafeInteger(state.artistSeatIndex) ||
    state.artistSeatIndex < 0 ||
    state.artistSeatIndex >= state.seats.length ||
    (state.score !== 0 && state.score !== 1) ||
    !isValidDrawResult(state.lastResult) ||
    !(state.lastActionAt === null || (Number.isFinite(state.lastActionAt) && state.lastActionAt >= 0)) ||
    !validateSeatAssignments(state.seats).ok
  ) return false;

  if (state.phase === "ready" || state.phase === "drawing" || state.phase === "review") {
    return state.score === 0 && state.lastResult === null;
  }
  return state.phase === "ended" &&
    state.lastResult !== null &&
    state.score === state.lastResult.points;
}

function sameSeat(left: Seat | undefined, right: Seat | undefined): boolean {
  return Boolean(
    left && right &&
    left.id === right.id &&
    left.playerId === right.playerId &&
    left.deviceId === right.deviceId,
  );
}

export function validateDrawState(state: unknown): EngineResult<DrawState> {
  if (!isConsistentState(state as DrawState)) {
    return failure("invalid-state", "The saved Draw & Guess state is not valid.");
  }
  return { ok: true, value: state as DrawState };
}

export const drawEngine: GameEngine<
  DrawConfig,
  DrawState,
  DrawAction,
  GameViewer,
  DrawView
> = {
  init(config: DrawConfig, rng: RandomSource): EngineResult<DrawState> {
    if (!config || !Array.isArray(config.seats)) {
      return failure("invalid-config", "A Draw & Guess player roster is required.");
    }
    const seats = validateSeatAssignments(config.seats);
    if (!seats.ok || seats.value.length < 3 || seats.value.length > 18) {
      return failure("invalid-config", "Draw & Guess requires 3 to 18 unique player seats.");
    }

    let artistSeatIndex: number;
    if (config.initialArtistSeatIndex !== undefined) {
      artistSeatIndex = config.initialArtistSeatIndex;
    } else {
      const previous = config.previousArtistSeatIndex ?? null;
      if (previous !== null && (!Number.isSafeInteger(previous) || previous < 0 || previous >= seats.value.length)) {
        return failure("invalid-config", "The previous Draw & Guess artist index is invalid.");
      }
      const eligible = Array.from({ length: seats.value.length }, (_, index) => index)
        .filter(index => index !== previous);
      const sample = rng();
      const safeSample = Number.isFinite(sample) ? Math.max(0, Math.min(0.999999999, sample)) : 0;
      artistSeatIndex = eligible[Math.floor(safeSample * eligible.length)] ?? 0;
    }

    const initial = config.initialState ?? {};
    const phase = initial.phase ?? "ready";
    const score = initial.score ?? 0;
    const lastResult = initial.lastResult ?? null;
    if (
      !Number.isSafeInteger(artistSeatIndex) ||
      artistSeatIndex < 0 ||
      artistSeatIndex >= seats.value.length ||
      !["ready", "drawing", "review", "ended"].includes(phase) ||
      (score !== 0 && score !== 1)
    ) {
      return failure("invalid-config", "The saved Draw & Guess artist or round result is invalid.");
    }

    const state: DrawState = {
      schema: 1,
      gameId: "draw",
      seats: seats.value,
      artistSeatIndex,
      phase,
      score,
      lastResult,
      lastActionAt: null,
    };
    return isConsistentState(state)
      ? { ok: true, value: state }
      : failure("invalid-state", "The Draw & Guess session could not be initialized safely.");
  },

  reduce(state: DrawState, action: DrawAction, context: EngineContext): EngineResult<DrawState> {
    if (!isConsistentState(state)) {
      return failure("invalid-state", "The saved Draw & Guess session is not valid.");
    }
    if (!action || !["start-drawing", "finish-drawing", "resolve-drawing"].includes(action.type)) {
      return failure("invalid-action", "A supported Draw & Guess action is required.");
    }
    if (!context || !context.seat || !Number.isFinite(context.now) || context.now < 0) {
      return failure("invalid-action", "The authoritative action context is invalid.");
    }
    const artistSeat = state.seats[state.artistSeatIndex];
    if (!sameSeat(artistSeat, context.seat)) {
      return failure("not-authorized", "Only the selected artist seat can advance this Draw & Guess round.");
    }

    if (action.type === "start-drawing") {
      if (state.phase !== "ready") {
        return failure("conflict", "The Draw & Guess drawing has already started.");
      }
      return {
        ok: true,
        value: { ...state, phase: "drawing", lastActionAt: context.now },
      };
    }

    if (action.type === "finish-drawing") {
      if (state.phase !== "drawing") {
        return failure("conflict", "The drawing is not active.");
      }
      return {
        ok: true,
        value: { ...state, phase: "review", lastActionAt: context.now },
      };
    }

    if (state.phase !== "review" || typeof action.guessed !== "boolean") {
      return failure("conflict", "The Draw & Guess result is not ready to be resolved.");
    }
    const lastResult = scoreDrawing(action.guessed);
    return {
      ok: true,
      value: {
        ...state,
        phase: "ended",
        score: lastResult.points,
        lastResult,
        lastActionAt: context.now,
      },
    };
  },

  view(state: DrawState, viewer: GameViewer): DrawView {
    const artist = state.seats[state.artistSeatIndex]!;
    const isArtist = Boolean(
      viewer &&
      viewer.deviceId === artist.deviceId &&
      viewer.activeSeatId === artist.id &&
      viewer.seatIds.includes(artist.id),
    );
    return {
      phase: state.phase,
      artistSeatId: artist.id,
      artistSeatIndex: state.artistSeatIndex,
      isArtist,
      score: state.score,
      lastResult: state.lastResult,
      canStart: state.phase === "ready" && isArtist,
      canFinish: state.phase === "drawing" && isArtist,
      canResolve: state.phase === "review" && isArtist,
    };
  },
};
