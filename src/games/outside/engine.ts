import type { EngineContext, EngineError, EngineResult, GameEngine, RandomSource } from "@/core/game-engine";
import type { GameViewer, Seat } from "@/core/seat";
import { validateSeatAssignments } from "@/core/seat";
import { isOutsideGuessCorrect } from "./rules";

export type OutsidePhase =
  | "ready"
  | "private-handoff"
  | "discussion"
  | "voting"
  | "final-guess"
  | "ended";

export type OutsideOutcomeKind = "caught" | "escaped" | "tie";

export interface OutsideVoteOutcome {
  readonly kind: OutsideOutcomeKind;
  readonly voteCounts: readonly number[];
  readonly correctVoterSeatIds: readonly string[];
  readonly outsiderVoteCount: number;
  readonly roundScore: number;
}

export interface OutsideGuessResult {
  readonly guess: string;
  readonly correct: boolean;
  readonly points: 0 | 3;
}

export interface OutsideConfig {
  readonly seats: readonly Seat[];
  readonly secretWord: string;
  readonly language: string;
  readonly previousOutsiderSeatIndex?: number | null;
  /** Used by the legacy-session adapter when restoring an existing outsider. */
  readonly initialOutsiderSeatIndex?: number;
}

export type OutsideAction =
  | { readonly type: "start-round" }
  | { readonly type: "advance-handoff" }
  | { readonly type: "start-voting" }
  | { readonly type: "cast-vote"; readonly targetSeatId: string }
  | { readonly type: "submit-guess"; readonly guess: string };

export interface OutsideState {
  readonly schema: 1;
  readonly gameId: "outside";
  readonly seats: readonly Seat[];
  /** Secret engine data. It is returned only to an authorized non-outsider during handoff. */
  readonly secretWord: string;
  readonly language: string;
  readonly outsiderSeatIndex: number;
  readonly currentSeatIndex: number;
  readonly phase: OutsidePhase;
  readonly completedHandoffs: number;
  /** Private ballots, in voter order. Never included in a view projection. */
  readonly votes: readonly string[];
  readonly voteOutcome: OutsideVoteOutcome | null;
  readonly guessResult: OutsideGuessResult | null;
  readonly score: number;
  readonly lastActionAt: number | null;
}

export interface OutsideView {
  readonly phase: OutsidePhase;
  readonly currentSeatId: string | null;
  readonly isYourTurn: boolean;
  /** Present only for the authorized active seat during its private handoff. */
  readonly privateWord: string | null;
  /** Null unless the active viewer is the seat whose private card is being shown. */
  readonly isOutsider: boolean | null;
  /** The outsider becomes public only after the vote has resolved. */
  readonly outsiderSeatId: string | null;
  readonly completedHandoffs: number;
  readonly requiredHandoffs: number;
  readonly votesCast: number;
  readonly requiredVotes: number;
  readonly voteOutcome: OutsideOutcomeKind | null;
  readonly correctVoteCount: number;
  readonly score: number;
  readonly guessResult: OutsideGuessResult | null;
  readonly canAdvanceHandoff: boolean;
  readonly canVote: boolean;
  readonly canGuess: boolean;
}

function failure(code: EngineError["code"], message: string): EngineResult<never> {
  return { ok: false, error: { code, message } };
}

function sameSeat(left: Seat | undefined, right: Seat | undefined): boolean {
  return Boolean(
    left && right &&
    left.id === right.id &&
    left.playerId === right.playerId &&
    left.deviceId === right.deviceId,
  );
}

function isValidVoteOutcome(value: OutsideVoteOutcome | null, seats: readonly Seat[]): boolean {
  if (value === null) return true;
  if (!value || !["caught", "escaped", "tie"].includes(value.kind) ||
    !Array.isArray(value.voteCounts) || value.voteCounts.length !== seats.length ||
    value.voteCounts.some(count => !Number.isSafeInteger(count) || count < 0) ||
    !Array.isArray(value.correctVoterSeatIds) ||
    !Number.isSafeInteger(value.outsiderVoteCount) || value.outsiderVoteCount < 0 ||
    !Number.isSafeInteger(value.roundScore) || value.roundScore < 0) return false;

  const seatIds = new Set(seats.map(seat => seat.id));
  const correctVotersValid =
    new Set(value.correctVoterSeatIds).size === value.correctVoterSeatIds.length &&
    value.correctVoterSeatIds.every(id => seatIds.has(id));
  if (!correctVotersValid || value.voteCounts.reduce((sum, count) => sum + count, 0) !== seats.length) return false;
  if (value.kind === "caught") return value.roundScore === value.correctVoterSeatIds.length * 2;
  if (value.kind === "escaped") return value.correctVoterSeatIds.length === 0 && value.roundScore === 2;
  return value.correctVoterSeatIds.length === 0 && value.roundScore === 0;
}

function calculateOutcome(
  votes: readonly string[],
  seats: readonly Seat[],
  outsiderSeatIndex: number,
): OutsideVoteOutcome {
  const voteCounts = Array.from({ length: seats.length }, () => 0);
  votes.forEach(targetSeatId => {
    const targetIndex = seats.findIndex(seat => seat.id === targetSeatId);
    if (targetIndex >= 0) voteCounts[targetIndex] = (voteCounts[targetIndex] ?? 0) + 1;
  });

  const highest = Math.max(0, ...voteCounts);
  const leaders = voteCounts.flatMap((count, index) => count === highest ? [index] : []);
  const kind: OutsideOutcomeKind = leaders.length !== 1
    ? "tie"
    : leaders[0] === outsiderSeatIndex ? "caught" : "escaped";
  const outsiderSeatId = seats[outsiderSeatIndex]!.id;
  const correctVoterSeatIds = kind === "caught"
    ? votes.flatMap((targetSeatId, voterIndex) =>
      targetSeatId === outsiderSeatId && voterIndex !== outsiderSeatIndex
        ? [seats[voterIndex]!.id]
        : [],
    )
    : [];

  return {
    kind,
    voteCounts,
    correctVoterSeatIds,
    outsiderVoteCount: voteCounts[outsiderSeatIndex] ?? 0,
    roundScore: kind === "caught" ? correctVoterSeatIds.length * 2 : kind === "escaped" ? 2 : 0,
  };
}

function isValidGuessResult(value: OutsideGuessResult | null): boolean {
  if (value === null) return true;
  return Boolean(
    value &&
    typeof value.guess === "string" &&
    value.guess.trim().length > 0 &&
    typeof value.correct === "boolean" &&
    ((value.correct && value.points === 3) || (!value.correct && value.points === 0)),
  );
}

function isConsistentState(state: OutsideState): boolean {
  if (
    !state ||
    typeof state !== "object" ||
    state.schema !== 1 ||
    state.gameId !== "outside" ||
    !Array.isArray(state.seats) ||
    state.seats.length < 3 ||
    state.seats.length > 20 ||
    typeof state.secretWord !== "string" ||
    !state.secretWord.trim() ||
    typeof state.language !== "string" ||
    !state.language.trim() ||
    !Number.isSafeInteger(state.outsiderSeatIndex) ||
    state.outsiderSeatIndex < 0 ||
    state.outsiderSeatIndex >= state.seats.length ||
    !Number.isSafeInteger(state.currentSeatIndex) ||
    state.currentSeatIndex < 0 ||
    state.currentSeatIndex >= state.seats.length ||
    !Number.isSafeInteger(state.completedHandoffs) ||
    state.completedHandoffs < 0 ||
    state.completedHandoffs > state.seats.length ||
    !Array.isArray(state.votes) ||
    state.votes.length > state.seats.length ||
    !isValidVoteOutcome(state.voteOutcome, state.seats) ||
    !isValidGuessResult(state.guessResult) ||
    !Number.isSafeInteger(state.score) ||
    state.score < 0 ||
    !(state.lastActionAt === null || (Number.isFinite(state.lastActionAt) && state.lastActionAt >= 0)) ||
    !validateSeatAssignments(state.seats).ok
  ) return false;

  const seatIds = new Set(state.seats.map(seat => seat.id));
  if (state.votes.some((targetSeatId, voterIndex) =>
    typeof targetSeatId !== "string" ||
    !seatIds.has(targetSeatId) ||
    targetSeatId === state.seats[voterIndex]?.id,
  )) return false;

  if (state.phase === "ready") {
    return state.currentSeatIndex === 0 &&
      state.completedHandoffs === 0 &&
      state.votes.length === 0 &&
      state.voteOutcome === null &&
      state.guessResult === null &&
      state.score === 0;
  }
  if (state.phase === "private-handoff") {
    return state.completedHandoffs < state.seats.length &&
      state.currentSeatIndex === state.completedHandoffs &&
      state.votes.length === 0 &&
      state.voteOutcome === null &&
      state.guessResult === null &&
      state.score === 0;
  }
  if (state.completedHandoffs !== state.seats.length) return false;
  if (state.phase === "discussion") {
    return state.currentSeatIndex === 0 &&
      state.votes.length === 0 &&
      state.voteOutcome === null &&
      state.guessResult === null &&
      state.score === 0;
  }
  if (state.phase === "voting") {
    return state.votes.length < state.seats.length &&
      state.currentSeatIndex === state.votes.length &&
      state.voteOutcome === null &&
      state.guessResult === null &&
      state.score === 0;
  }
  if (!state.voteOutcome || state.votes.length !== state.seats.length) return false;

  const expectedOutcome = calculateOutcome(state.votes, state.seats, state.outsiderSeatIndex);
  if (JSON.stringify(expectedOutcome) !== JSON.stringify(state.voteOutcome)) return false;

  if (state.phase === "final-guess") {
    return state.voteOutcome.kind === "caught" &&
      state.currentSeatIndex === state.outsiderSeatIndex &&
      state.guessResult === null &&
      state.score === state.voteOutcome.roundScore;
  }
  return state.phase === "ended" && (
    state.voteOutcome.kind === "caught"
      ? state.guessResult !== null && state.score === state.voteOutcome.roundScore + state.guessResult.points
      : state.guessResult === null && state.score === state.voteOutcome.roundScore
  );
}

function isActiveViewer(viewer: GameViewer, seat: Seat | undefined): boolean {
  return Boolean(
    viewer && seat &&
    viewer.deviceId === seat.deviceId &&
    viewer.activeSeatId === seat.id &&
    Array.isArray(viewer.seatIds) &&
    viewer.seatIds.includes(seat.id),
  );
}

export function validateOutsideState(state: unknown): EngineResult<OutsideState> {
  if (!isConsistentState(state as OutsideState)) {
    return failure("invalid-state", "The saved Outside the Story state is not valid.");
  }
  return { ok: true, value: state as OutsideState };
}

export const outsideEngine: GameEngine<
  OutsideConfig,
  OutsideState,
  OutsideAction,
  GameViewer,
  OutsideView
> = {
  init(config: OutsideConfig, rng: RandomSource): EngineResult<OutsideState> {
    if (!config || !Array.isArray(config.seats)) {
      return failure("invalid-config", "An Outside the Story player roster is required.");
    }
    const seats = validateSeatAssignments(config.seats);
    if (!seats.ok || seats.value.length < 3 || seats.value.length > 20) {
      return failure("invalid-config", "Outside the Story requires 3 to 20 unique player seats.");
    }
    if (typeof config.secretWord !== "string" || !config.secretWord.trim() ||
      typeof config.language !== "string" || !config.language.trim()) {
      return failure("invalid-config", "A non-empty secret word and language are required.");
    }

    let outsiderSeatIndex: number;
    if (config.initialOutsiderSeatIndex !== undefined) {
      outsiderSeatIndex = config.initialOutsiderSeatIndex;
    } else {
      const previous = config.previousOutsiderSeatIndex ?? null;
      if (previous !== null && (!Number.isSafeInteger(previous) || previous < 0 || previous >= seats.value.length)) {
        return failure("invalid-config", "The previous outsider seat index is invalid.");
      }
      const eligible = Array.from({ length: seats.value.length }, (_, index) => index)
        .filter(index => index !== previous);
      const sample = rng();
      const safeSample = Number.isFinite(sample) ? Math.max(0, Math.min(0.999999999, sample)) : 0;
      outsiderSeatIndex = eligible[Math.floor(safeSample * eligible.length)] ?? 0;
    }
    if (!Number.isSafeInteger(outsiderSeatIndex) || outsiderSeatIndex < 0 || outsiderSeatIndex >= seats.value.length) {
      return failure("invalid-config", "The selected outsider seat is invalid.");
    }

    const state: OutsideState = {
      schema: 1,
      gameId: "outside",
      seats: seats.value,
      secretWord: config.secretWord.trim(),
      language: config.language,
      outsiderSeatIndex,
      currentSeatIndex: 0,
      phase: "ready",
      completedHandoffs: 0,
      votes: [],
      voteOutcome: null,
      guessResult: null,
      score: 0,
      lastActionAt: null,
    };
    return isConsistentState(state)
      ? { ok: true, value: state }
      : failure("invalid-state", "The Outside the Story session could not be initialized safely.");
  },

  reduce(state: OutsideState, action: OutsideAction, context: EngineContext): EngineResult<OutsideState> {
    if (!isConsistentState(state)) {
      return failure("invalid-state", "The saved Outside the Story session is not valid.");
    }
    if (!action || !["start-round", "advance-handoff", "start-voting", "cast-vote", "submit-guess"].includes(action.type)) {
      return failure("invalid-action", "A supported Outside the Story action is required.");
    }
    if (!context || !context.seat || !Number.isFinite(context.now) || context.now < 0) {
      return failure("invalid-action", "The authoritative action context is invalid.");
    }

    if (action.type === "start-round") {
      if (!sameSeat(state.seats[0], context.seat)) {
        return failure("not-authorized", "Only the first seat can start the Outside the Story round.");
      }
      if (state.phase !== "ready") {
        return failure("conflict", "The Outside the Story round has already started.");
      }
      return {
        ok: true,
        value: {
          ...state,
          phase: "private-handoff",
          currentSeatIndex: 0,
          completedHandoffs: 0,
          lastActionAt: context.now,
        },
      };
    }

    if (action.type === "advance-handoff") {
      if (state.phase !== "private-handoff") {
        return failure("conflict", "There is no private Outside the Story handoff to advance.");
      }
      if (!sameSeat(state.seats[state.currentSeatIndex], context.seat)) {
        return failure("not-authorized", "Only the current seat can advance its private Outside the Story card.");
      }
      const completedHandoffs = state.completedHandoffs + 1;
      const complete = completedHandoffs === state.seats.length;
      return {
        ok: true,
        value: {
          ...state,
          phase: complete ? "discussion" : "private-handoff",
          currentSeatIndex: complete ? 0 : completedHandoffs,
          completedHandoffs,
          lastActionAt: context.now,
        },
      };
    }

    if (action.type === "start-voting") {
      if (state.phase !== "discussion") {
        return failure("conflict", "Outside the Story voting cannot start before the discussion.");
      }
      if (!sameSeat(state.seats[0], context.seat)) {
        return failure("not-authorized", "Only the room's first seat can start voting.");
      }
      return {
        ok: true,
        value: {
          ...state,
          phase: "voting",
          currentSeatIndex: 0,
          votes: [],
          lastActionAt: context.now,
        },
      };
    }

    if (action.type === "cast-vote") {
      if (state.phase !== "voting") {
        return failure("conflict", "Outside the Story is not accepting votes.");
      }
      const currentSeat = state.seats[state.currentSeatIndex];
      if (!sameSeat(currentSeat, context.seat)) {
        return failure("not-authorized", "Only the current voting seat can submit a vote.");
      }
      if (typeof action.targetSeatId !== "string") {
        return failure("invalid-action", "A vote target is required.");
      }
      const targetIndex = state.seats.findIndex(seat => seat.id === action.targetSeatId);
      if (targetIndex < 0) {
        return failure("invalid-action", "The selected vote target is not in this session.");
      }
      if (targetIndex === state.currentSeatIndex) {
        return failure("invalid-action", "A player cannot vote for themselves in Outside the Story.");
      }

      const votes = [...state.votes, action.targetSeatId];
      if (votes.length < state.seats.length) {
        return {
          ok: true,
          value: {
            ...state,
            votes,
            currentSeatIndex: votes.length,
            lastActionAt: context.now,
          },
        };
      }

      const voteOutcome = calculateOutcome(votes, state.seats, state.outsiderSeatIndex);
      const caught = voteOutcome.kind === "caught";
      return {
        ok: true,
        value: {
          ...state,
          votes,
          voteOutcome,
          phase: caught ? "final-guess" : "ended",
          currentSeatIndex: caught ? state.outsiderSeatIndex : 0,
          score: voteOutcome.roundScore,
          lastActionAt: context.now,
        },
      };
    }

    if (action.type === "submit-guess") {
      if (state.phase !== "final-guess") {
        return failure("conflict", "The outsider's final guess is not ready.");
      }
      if (!sameSeat(state.seats[state.outsiderSeatIndex], context.seat)) {
        return failure("not-authorized", "Only the revealed outsider can make the final guess.");
      }
      if (typeof action.guess !== "string" || !action.guess.trim()) {
        return failure("invalid-action", "A non-empty final guess is required.");
      }

      let correct: boolean;
      try {
        correct = isOutsideGuessCorrect(action.guess, state.secretWord, state.language);
      } catch {
        return failure("invalid-action", "The final guess could not be normalized for this language.");
      }
      const guessResult: OutsideGuessResult = {
        guess: action.guess.trim(),
        correct,
        points: correct ? 3 : 0,
      };
      return {
        ok: true,
        value: {
          ...state,
          phase: "ended",
          guessResult,
          score: state.score + guessResult.points,
          lastActionAt: context.now,
        },
      };
    }

    return failure("invalid-action", "The Outside the Story action is not supported.");
  },

  view(state: OutsideState, viewer: GameViewer): OutsideView {
    const currentSeat = state.phase === "private-handoff" || state.phase === "voting"
      ? state.seats[state.currentSeatIndex]
      : state.phase === "final-guess"
        ? state.seats[state.outsiderSeatIndex]
        : undefined;
    const activeAuthorized = isActiveViewer(viewer, currentSeat);
    const isOutsider = state.phase === "private-handoff" && activeAuthorized
      ? state.currentSeatIndex === state.outsiderSeatIndex
      : null;
    const privateWord = state.phase === "private-handoff" &&
      activeAuthorized &&
      state.currentSeatIndex !== state.outsiderSeatIndex
      ? state.secretWord
      : null;
    const publicReveal = state.voteOutcome !== null;
    return {
      phase: state.phase,
      currentSeatId: currentSeat?.id ?? null,
      isYourTurn: activeAuthorized,
      privateWord,
      isOutsider,
      outsiderSeatId: publicReveal ? state.seats[state.outsiderSeatIndex]!.id : null,
      completedHandoffs: state.completedHandoffs,
      requiredHandoffs: state.seats.length,
      votesCast: state.votes.length,
      requiredVotes: state.seats.length,
      voteOutcome: state.voteOutcome?.kind ?? null,
      correctVoteCount: state.voteOutcome?.correctVoterSeatIds.length ?? 0,
      score: state.score,
      guessResult: state.guessResult,
      canAdvanceHandoff: state.phase === "private-handoff" && activeAuthorized,
      canVote: state.phase === "voting" && activeAuthorized,
      canGuess: state.phase === "final-guess" && activeAuthorized,
    };
  },
};
