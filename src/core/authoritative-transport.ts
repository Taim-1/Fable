import type {
  EngineContext,
  EngineError,
  EngineResult,
  GameEngine,
  Seat,
} from "./game-engine";
import { cloneGameValue } from "./game-engine";
import type { GameTransport } from "./game-transport";
import { isViewerAuthorized, validateSeatAssignments } from "./seat";
import type { GameViewer } from "./seat";

/**
 * One authoritative, platform-neutral game state for a LAN room.
 *
 * The host owns this instance. Every connected device receives only the
 * projection returned for its exact device/seat assignment; clients submit
 * typed actions and can never submit or replace engine state.
 *
 * This class has no sockets or discovery APIs. RoomHostSession serializes its
 * projections/actions for a native Android or iOS channel adapter.
 */
export class AuthoritativeTransport<
  TConfig,
  TState,
  TAction,
  TViewer extends GameViewer,
  TView,
> implements GameTransport<TAction, TViewer, TView> {
  #state: TState | undefined;
  #initializationError: EngineError | undefined;
  #revision = 0;
  private readonly seats = new Map<string, Seat>();
  private readonly listeners = new Set<(revision: number) => void>();

  constructor(
    private readonly engine: GameEngine<TConfig, TState, TAction, TViewer, TView>,
    config: TConfig,
    rng: () => number,
    assignedSeats: readonly Seat[],
    initialState?: TState,
    private readonly onCommit?: (state: TState) => void,
    private readonly validateState?: (state: unknown) => EngineResult<TState>,
  ) {
    const validation = validateSeatAssignments(assignedSeats);
    if (!validation.ok) {
      this.#initializationError = {
        code: "invalid-config",
        message: validation.error,
      };
      return;
    }

    for (const seat of validation.value) this.seats.set(seat.id, seat);

    try {
      const initial = initialState === undefined
        ? engine.init(config, rng)
        : { ok: true as const, value: initialState };
      if (!initial.ok) {
        this.#initializationError = initial.error;
        return;
      }

      const validated = this.validateState
        ? this.validateState(initial.value)
        : { ok: true as const, value: initial.value };
      if (!validated.ok) {
        this.#initializationError = validated.error;
        return;
      }

      const cloned = cloneGameValue(validated.value);
      if (!cloned.ok) {
        this.#initializationError = cloned.error;
        return;
      }
      this.#state = cloned.value;
    } catch {
      this.#initializationError = {
        code: "invalid-config",
        message: "Authoritative game initialization failed.",
      };
    }
  }

  get revision(): number {
    return this.#revision;
  }

  getView(viewer: TViewer): EngineResult<TView> {
    if (this.#initializationError) {
      return { ok: false, error: this.#initializationError };
    }
    if (this.#state === undefined) {
      return {
        ok: false,
        error: { code: "invalid-state", message: "Authoritative game state is unavailable." },
      };
    }

    const assignedSeats = [...this.seats.values()];
    if (
      !viewer ||
      !assignedSeats.some(seat => seat.deviceId === viewer.deviceId) ||
      !isViewerAuthorized(viewer, assignedSeats, viewer.deviceId)
    ) {
      return {
        ok: false,
        error: { code: "not-authorized", message: "Viewer is not assigned to this room device." },
      };
    }

    try {
      return cloneGameValue(this.engine.view(this.#state, viewer));
    } catch {
      return {
        ok: false,
        error: { code: "invalid-state", message: "Viewer projection failed safely." },
      };
    }
  }

  getSeat(seatId: string): Seat | undefined {
    const seat = this.seats.get(seatId);
    return seat ? { ...seat } : undefined;
  }

  dispatch(seatId: string, action: TAction, now: number): EngineResult<void> {
    if (this.#initializationError) {
      return { ok: false, error: this.#initializationError };
    }
    if (this.#state === undefined) {
      return {
        ok: false,
        error: { code: "invalid-state", message: "Authoritative game state is unavailable." },
      };
    }

    const seat = this.seats.get(seatId);
    if (!seat) {
      return {
        ok: false,
        error: { code: "not-authorized", message: "Seat is not assigned to this room." },
      };
    }
    if (!Number.isFinite(now) || now < 0) {
      return {
        ok: false,
        error: { code: "invalid-action", message: "Action time must be a non-negative timestamp." },
      };
    }

    const isolatedState = cloneGameValue(this.#state);
    if (!isolatedState.ok) return isolatedState;

    const context: EngineContext = { seat, now };
    let result: EngineResult<TState>;
    try {
      result = this.engine.reduce(isolatedState.value, action, context);
    } catch {
      return {
        ok: false,
        error: { code: "invalid-state", message: "Authoritative game transition failed safely." },
      };
    }
    if (!result.ok) return result;

    const nextState = cloneGameValue(result.value);
    if (!nextState.ok) return nextState;

    this.#state = nextState.value;
    this.#revision += 1;

    if (this.onCommit) {
      const persistedState = cloneGameValue(this.#state);
      if (persistedState.ok) {
        try {
          this.onCommit(persistedState.value);
        } catch {
          // A persistence callback failure cannot roll back an accepted game action.
        }
      }
    }

    for (const listener of this.listeners) {
      try {
        listener(this.#revision);
      } catch {
        // A subscriber must not interrupt an accepted game action.
      }
    }
    return { ok: true, value: undefined };
  }

  subscribe(listener: (revision: number) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
