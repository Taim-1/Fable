import type { EngineContext, EngineError, EngineResult, GameEngine, RandomSource } from "@/core/game-engine";
import type { GameViewer, Seat } from "@/core/seat";
import { validateSeatAssignments } from "@/core/seat";
import { tallyMostLikelyVotes } from "./rules";

export interface MostLikelyConfig {
  readonly seats: readonly Seat[];
}

export type MostLikelyAction = {
  readonly type: "cast-vote";
  readonly targetSeatId: string;
};

export interface MostLikelyState {
  readonly schema: 1;
  readonly gameId: "most-likely";
  readonly seats: readonly Seat[];
  /** Private ballots; never included in the viewer projection. */
  readonly votes: readonly string[];
  readonly currentSeatIndex: number;
  readonly phase: "voting" | "ended";
  readonly winnerSeatIds: readonly string[];
  readonly votesForWinner: number;
  readonly lastActionAt: number | null;
}

export interface MostLikelyView {
  readonly phase: "voting" | "ended";
  readonly currentSeatId: string | null;
  readonly isYourTurn: boolean;
  readonly votesCast: number;
  readonly winnerSeatIds: readonly string[];
  readonly votesForWinner: number;
  readonly isTie: boolean;
}

function failure(code: EngineError["code"], message: string): EngineResult<never> {
  return { ok: false, error: { code, message } };
}

function isConsistentState(state: MostLikelyState): boolean {
  if (
    !state ||
    typeof state !== "object" ||
    state.schema !== 1 ||
    state.gameId !== "most-likely" ||
    !Array.isArray(state.seats) ||
    state.seats.length < 3 ||
    state.seats.length > 18 ||
    !Array.isArray(state.votes) ||
    !Array.isArray(state.winnerSeatIds) ||
    !Number.isSafeInteger(state.currentSeatIndex) ||
    state.currentSeatIndex < 0 ||
    state.currentSeatIndex >= state.seats.length
  ) {
    return false;
  }

  if (!validateSeatAssignments(state.seats).ok) return false;
  const seatIds = new Set(state.seats.map(seat => seat.id));
  if (
    state.votes.some(targetSeatId => typeof targetSeatId !== "string" || !seatIds.has(targetSeatId)) ||
    new Set(state.winnerSeatIds).size !== state.winnerSeatIds.length ||
    state.winnerSeatIds.some(seatId => !seatIds.has(seatId)) ||
    !Number.isSafeInteger(state.votesForWinner) ||
    state.votesForWinner < 0
  ) {
    return false;
  }

  if (state.phase === "voting") {
    return state.votes.length === state.currentSeatIndex &&
      state.winnerSeatIds.length === 0 &&
      state.votesForWinner === 0;
  }
  return state.phase === "ended" &&
    state.votes.length === state.seats.length &&
    state.winnerSeatIds.length > 0 &&
    state.votesForWinner > 0;
}

export function validateMostLikelyState(state: unknown): EngineResult<MostLikelyState> {
  if (!isConsistentState(state as MostLikelyState)) {
    return failure("invalid-state", "The saved Most Likely state is not valid.");
  }
  return { ok: true, value: state as MostLikelyState };
}

export const mostLikelyEngine: GameEngine<
  MostLikelyConfig,
  MostLikelyState,
  MostLikelyAction,
  GameViewer,
  MostLikelyView
> = {
  init(config: MostLikelyConfig, _rng: RandomSource): EngineResult<MostLikelyState> {
    if (!config || !Array.isArray(config.seats)) {
      return failure("invalid-config", "A player roster is required.");
    }

    const validatedSeats = validateSeatAssignments(config.seats);
    if (!validatedSeats.ok || validatedSeats.value.length < 3 || validatedSeats.value.length > 18) {
      return failure("invalid-config", "Most Likely To requires 3 to 18 unique player seats.");
    }

    return {
      ok: true,
      value: {
        schema: 1,
        gameId: "most-likely",
        seats: validatedSeats.value,
        votes: [],
        currentSeatIndex: 0,
        phase: "voting",
        winnerSeatIds: [],
        votesForWinner: 0,
        lastActionAt: null,
      },
    };
  },

  reduce(
    state: MostLikelyState,
    action: MostLikelyAction,
    context: EngineContext,
  ): EngineResult<MostLikelyState> {
    if (!isConsistentState(state) || state.phase !== "voting") {
      return failure("invalid-state", "Most Likely To is not in a playable voting state.");
    }
    if (!action || action.type !== "cast-vote" || typeof action.targetSeatId !== "string") {
      return failure("invalid-action", "A valid vote target is required.");
    }
    if (!context || !context.seat || !Number.isFinite(context.now) || context.now < 0) {
      return failure("invalid-action", "The authoritative action context is invalid.");
    }

    const currentSeat = state.seats[state.currentSeatIndex];
    if (
      !currentSeat ||
      currentSeat.id !== context.seat.id ||
      currentSeat.deviceId !== context.seat.deviceId
    ) {
      return failure("not-authorized", "This seat does not own the current voting turn.");
    }

    const targetSeatIndex = state.seats.findIndex(seat => seat.id === action.targetSeatId);
    if (targetSeatIndex < 0) {
      return failure("invalid-action", "The selected vote target is not in this session.");
    }

    // Most Likely To intentionally allows a player to vote for themselves.
    const votes = [...state.votes, action.targetSeatId];
    if (votes.length < state.seats.length) {
      return {
        ok: true,
        value: {
          ...state,
          votes,
          currentSeatIndex: state.currentSeatIndex + 1,
          lastActionAt: context.now,
        },
      };
    }

    const voteIndexes = votes.map(targetSeatId =>
      state.seats.findIndex(seat => seat.id === targetSeatId),
    );
    if (voteIndexes.some(index => index < 0)) {
      return failure("invalid-state", "The saved ballot contains an unknown player seat.");
    }

    const tally = tallyMostLikelyVotes(voteIndexes, state.seats.length);
    return {
      ok: true,
      value: {
        ...state,
        votes,
        phase: "ended",
        winnerSeatIds: tally.winners.map(index => state.seats[index]!.id),
        votesForWinner: tally.votesForWinner,
        lastActionAt: context.now,
      },
    };
  },

  view(state: MostLikelyState, viewer: GameViewer): MostLikelyView {
    const currentSeat = state.phase === "voting"
      ? state.seats[state.currentSeatIndex]
      : undefined;
    const viewerOwnsTurn = !!currentSeat &&
      viewer.deviceId === currentSeat.deviceId &&
      viewer.seatIds.includes(currentSeat.id) &&
      viewer.activeSeatId === currentSeat.id;

    return {
      phase: state.phase,
      currentSeatId: currentSeat?.id ?? null,
      isYourTurn: viewerOwnsTurn,
      votesCast: state.votes.length,
      winnerSeatIds: state.phase === "ended" ? [...state.winnerSeatIds] : [],
      votesForWinner: state.phase === "ended" ? state.votesForWinner : 0,
      isTie: state.phase === "ended" && state.winnerSeatIds.length > 1,
    };
  },
};
