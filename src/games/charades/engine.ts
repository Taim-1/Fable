import type { EngineContext, EngineError, EngineResult, GameEngine, RandomSource } from "@/core/game-engine";
import type { GameViewer, Seat } from "@/core/seat";
import { validateSeatAssignments } from "@/core/seat";
import { scoreCharade } from "./rules";

export type CharadesTurnOutcome = "correct" | "incorrect" | "timeout" | "legacy";

export interface CharadesTurnResult {
  readonly outcome: CharadesTurnOutcome;
  readonly points: number;
  readonly nextStreak: number;
}

export interface CharadesConfig {
  readonly seats: readonly Seat[];
  readonly initialStreaks?: Readonly<Record<string, number>>;
  readonly initialScore?: number;
  readonly currentSeatIndex?: number;
  readonly initialPhase?: "playing" | "turn-result" | "ended";
}

export type CharadesAction =
  | { readonly type: "resolve-turn"; readonly outcome: "correct" | "incorrect" | "timeout" }
  | { readonly type: "advance-turn" };

export interface CharadesState {
  readonly schema: 1;
  readonly gameId: "charades";
  readonly seats: readonly Seat[];
  readonly currentSeatIndex: number;
  readonly phase: "playing" | "turn-result" | "ended";
  readonly score: number;
  readonly streaks: Readonly<Record<string, number>>;
  readonly lastTurnResult: CharadesTurnResult | null;
  readonly lastActionAt: number | null;
}

export interface CharadesView {
  readonly phase: CharadesState["phase"];
  readonly currentSeatId: string;
  readonly currentSeatIndex: number;
  readonly isYourTurn: boolean;
  readonly score: number;
  readonly currentStreak: number;
  readonly turnResult: CharadesTurnResult | null;
  readonly canAdvance: boolean;
}

function failure(code: EngineError["code"], message: string): EngineResult<never> {
  return { ok: false, error: { code, message } };
}

function isValidTurnResult(value: CharadesTurnResult | null): boolean {
  if (value === null) return true;
  if (
    !value ||
    !["correct", "incorrect", "timeout", "legacy"].includes(value.outcome) ||
    !Number.isSafeInteger(value.points) ||
    value.points < 0 ||
    value.points > 3 ||
    !Number.isSafeInteger(value.nextStreak) ||
    value.nextStreak < 0
  ) return false;
  if (value.outcome === "correct") return value.points >= 1 && value.nextStreak >= 1;
  if (value.outcome === "legacy") return value.points === 0;
  return value.points === 0 && value.nextStreak === 0;
}

function isConsistentState(state: CharadesState): boolean {
  if (
    !state ||
    typeof state !== "object" ||
    state.schema !== 1 ||
    state.gameId !== "charades" ||
    !Array.isArray(state.seats) ||
    state.seats.length < 3 ||
    state.seats.length > 18 ||
    !Number.isSafeInteger(state.currentSeatIndex) ||
    state.currentSeatIndex < 0 ||
    state.currentSeatIndex >= state.seats.length ||
    !Number.isSafeInteger(state.score) ||
    state.score < 0 ||
    !state.streaks ||
    typeof state.streaks !== "object" ||
    Array.isArray(state.streaks) ||
    !isValidTurnResult(state.lastTurnResult) ||
    !(state.lastActionAt === null || (Number.isFinite(state.lastActionAt) && state.lastActionAt >= 0))
  ) return false;

  if (!validateSeatAssignments(state.seats).ok) return false;
  const playerIds = new Set(state.seats.map(seat => seat.playerId));
  const streakIds = Object.keys(state.streaks);
  if (
    streakIds.length !== playerIds.size ||
    streakIds.some(id => !playerIds.has(id)) ||
    state.seats.some(seat => !Number.isSafeInteger(state.streaks[seat.playerId]) || state.streaks[seat.playerId]! < 0)
  ) return false;

  if (state.phase === "playing") return state.lastTurnResult === null;
  if (state.phase === "turn-result") {
    return state.currentSeatIndex < state.seats.length - 1;
  }
  return state.phase === "ended" &&
    state.currentSeatIndex === state.seats.length - 1 &&
    state.lastTurnResult !== null;
}

export function validateCharadesState(state: unknown): EngineResult<CharadesState> {
  if (!isConsistentState(state as CharadesState)) {
    return failure("invalid-state", "The saved Charades state is not valid.");
  }
  return { ok: true, value: state as CharadesState };
}

export const charadesEngine: GameEngine<
  CharadesConfig,
  CharadesState,
  CharadesAction,
  GameViewer,
  CharadesView
> = {
  init(config: CharadesConfig, _rng: RandomSource): EngineResult<CharadesState> {
    if (!config || !Array.isArray(config.seats)) {
      return failure("invalid-config", "A Charades player roster is required.");
    }

    const validatedSeats = validateSeatAssignments(config.seats);
    if (!validatedSeats.ok || validatedSeats.value.length < 3 || validatedSeats.value.length > 18) {
      return failure("invalid-config", "Charades requires 3 to 18 unique player seats.");
    }

    const currentSeatIndex = config.currentSeatIndex ?? 0;
    const initialScore = config.initialScore ?? 0;
    const initialPhase = config.initialPhase ?? "playing";
    if (
      !Number.isSafeInteger(currentSeatIndex) ||
      currentSeatIndex < 0 ||
      currentSeatIndex >= validatedSeats.value.length ||
      !Number.isSafeInteger(initialScore) ||
      initialScore < 0 ||
      !["playing", "turn-result", "ended"].includes(initialPhase) ||
      (initialPhase === "ended" && currentSeatIndex !== validatedSeats.value.length - 1) ||
      (initialPhase === "turn-result" && currentSeatIndex >= validatedSeats.value.length - 1)
    ) {
      return failure("invalid-config", "The saved Charades turn position or score is invalid.");
    }

    const streaks: Record<string, number> = {};
    for (const seat of validatedSeats.value) {
      const streak = config.initialStreaks?.[seat.playerId] ?? 0;
      if (!Number.isSafeInteger(streak) || streak < 0) {
        return failure("invalid-config", "A Charades streak must be a non-negative safe integer.");
      }
      streaks[seat.playerId] = streak;
    }

    const legacyResult: CharadesTurnResult | null = initialPhase === "playing"
      ? null
      : {
          outcome: "legacy",
          points: 0,
          nextStreak: streaks[validatedSeats.value[currentSeatIndex]!.playerId]!,
        };

    const state: CharadesState = {
      schema: 1,
      gameId: "charades",
      seats: validatedSeats.value,
      currentSeatIndex,
      phase: initialPhase,
      score: initialScore,
      streaks,
      lastTurnResult: legacyResult,
      lastActionAt: null,
    };
    return isConsistentState(state)
      ? { ok: true, value: state }
      : failure("invalid-state", "The Charades session could not be initialized safely.");
  },

  reduce(
    state: CharadesState,
    action: CharadesAction,
    context: EngineContext,
  ): EngineResult<CharadesState> {
    if (!isConsistentState(state)) {
      return failure("invalid-state", "The saved Charades session is not valid.");
    }
    if (!action || (action.type !== "resolve-turn" && action.type !== "advance-turn")) {
      return failure("invalid-action", "A supported Charades turn action is required.");
    }
    if (!context || !context.seat || !Number.isFinite(context.now) || context.now < 0) {
      return failure("invalid-action", "The authoritative action context is invalid.");
    }

    const currentSeat = state.seats[state.currentSeatIndex];
    if (
      !currentSeat ||
      currentSeat.id !== context.seat.id ||
      currentSeat.playerId !== context.seat.playerId ||
      currentSeat.deviceId !== context.seat.deviceId
    ) {
      return failure("not-authorized", "This player does not own the current Charades turn.");
    }

    if (action.type === "resolve-turn") {
      if (state.phase !== "playing") {
        return failure("conflict", "This Charades turn has already been resolved.");
      }
      if (!["correct", "incorrect", "timeout"].includes(action.outcome)) {
        return failure("invalid-action", "The Charades result is not supported.");
      }

      const scoring = scoreCharade(
        action.outcome === "correct",
        state.streaks[currentSeat.playerId] ?? 0,
      );
      if (!Number.isSafeInteger(state.score + scoring.points)) {
        return failure("invalid-state", "The Charades score has exceeded its safe limit.");
      }
      const lastTurnResult: CharadesTurnResult = {
        outcome: action.outcome,
        points: scoring.points,
        nextStreak: scoring.nextStreak,
      };
      return {
        ok: true,
        value: {
          ...state,
          phase: state.currentSeatIndex === state.seats.length - 1 ? "ended" : "turn-result",
          score: state.score + scoring.points,
          streaks: { ...state.streaks, [currentSeat.playerId]: scoring.nextStreak },
          lastTurnResult,
          lastActionAt: context.now,
        },
      };
    }

    if (state.phase !== "turn-result" || state.currentSeatIndex >= state.seats.length - 1) {
      return failure("conflict", "There is no next Charades player to advance to.");
    }
    return {
      ok: true,
      value: {
        ...state,
        currentSeatIndex: state.currentSeatIndex + 1,
        phase: "playing",
        lastTurnResult: null,
        lastActionAt: context.now,
      },
    };
  },

  view(state: CharadesState, viewer: GameViewer): CharadesView {
    const currentSeat = state.seats[state.currentSeatIndex]!;
    return {
      phase: state.phase,
      currentSeatId: currentSeat.id,
      currentSeatIndex: state.currentSeatIndex,
      isYourTurn: state.phase === "playing" &&
        viewer.deviceId === currentSeat.deviceId &&
        viewer.seatIds.includes(currentSeat.id) &&
        viewer.activeSeatId === currentSeat.id,
      score: state.score,
      currentStreak: state.streaks[currentSeat.playerId] ?? 0,
      turnResult: state.lastTurnResult,
      canAdvance: state.phase === "turn-result" && state.currentSeatIndex < state.seats.length - 1,
    };
  },
};
