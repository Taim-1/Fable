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
 * In-process transport for Pass & Play.
 *
 * One LocalTransport instance belongs to one physical device. That device may
 * own multiple seats, but it cannot claim seats assigned to another device.
 * Engine state remains in an ECMAScript private field and only JSON-cloned,
 * viewer-authorized projections leave this class.
 */
export class LocalTransport<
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
    private readonly deviceId: string,
    seats: readonly Seat[],
    initialState?: TState,
    private readonly onCommit?: (state: TState) => void,
    private readonly validateState?: (state: unknown) => EngineResult<TState>,
  ) {
    if (!deviceId.trim()) {
      this.#initializationError = {
        code: "invalid-config",
        message: "A local device id is required.",
      };
      return;
    }

    const validation = validateSeatAssignments(seats);
    if (!validation.ok) {
      this.#initializationError = {
        code: "invalid-config",
        message: validation.error,
      };
      return;
    }

    if (validation.value.some(seat => seat.deviceId !== deviceId)) {
      this.#initializationError = {
        code: "not-authorized",
        message: "Pass & Play seats must all belong to the local device.",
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
        message: "Game initialization failed.",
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
        error: { code: "invalid-state", message: "Game state is unavailable." },
      };
    }

    const assignedSeats = [...this.seats.values()];
    if (!isViewerAuthorized(viewer, assignedSeats, this.deviceId)) {
      return {
        ok: false,
        error: { code: "not-authorized", message: "Viewer is not assigned to this device." },
      };
    }

    try {
      return cloneGameValue(this.engine.view(this.#state, viewer));
    } catch {
      return {
        ok: false,
        error: { code: "invalid-state", message: "Game view projection failed." },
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
        error: { code: "invalid-state", message: "Game state is unavailable." },
      };
    }

    const seat = this.seats.get(seatId);
    if (!seat) {
      return {
        ok: false,
        error: { code: "not-authorized", message: "Unknown seat." },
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
        error: { code: "invalid-state", message: "Game transition failed safely." },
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
          // Persistence notification failures must not undo an accepted engine action.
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


/**
 * Project a saved Pass & Play checkpoint through the same viewer authorization
 * and clone boundary used by a live LocalTransport instance.
 *
 * The checkpoint remains owned by the current session during this migration.
 * This helper is not a persistent room transport and does not provide LAN.
 */
export function getLocalSnapshotView<
  TConfig,
  TState,
  TAction,
  TView,
>(
  engine: GameEngine<TConfig, TState, TAction, GameViewer, TView>,
  config: TConfig,
  deviceId: string,
  seats: readonly Seat[],
  state: TState,
  viewer: GameViewer,
  validateState?: (state: unknown) => EngineResult<TState>,
): EngineResult<TView> {
  const transport = new LocalTransport(
    engine,
    config,
    () => 0,
    deviceId,
    seats,
    state,
    undefined,
    validateState,
  );
  return transport.getView(viewer);
}

/**
 * Dispatch one action through LocalTransport while a session incrementally
 * migrates from UI-owned checkpoints to a transport-owned runtime.
 *
 * The current session checkpoint remains the durable snapshot between renders.
 * Each accepted action is still authorized, reduced, cloned, and committed by
 * LocalTransport. This bridge is Pass & Play only; LAN sessions must use a
 * long-lived authoritative room transport instead.
 */
export function dispatchLocalSnapshotAction<
  TConfig,
  TState,
  TAction,
  TView,
>(
  engine: GameEngine<TConfig, TState, TAction, GameViewer, TView>,
  config: TConfig,
  deviceId: string,
  seats: readonly Seat[],
  state: TState,
  seatId: string,
  action: TAction,
  now: number,
  validateState?: (state: unknown) => EngineResult<TState>,
): EngineResult<TState> {
  let committedState: TState | undefined;
  const transport = new LocalTransport(
    engine,
    config,
    () => 0,
    deviceId,
    seats,
    state,
    nextState => {
      committedState = nextState;
    },
    validateState,
  );

  const dispatched = transport.dispatch(seatId, action, now);
  if (!dispatched.ok) return { ok: false, error: dispatched.error };
  if (committedState === undefined) {
    return {
      ok: false,
      error: {
        code: "invalid-state",
        message: "The local transport accepted an action without committing a snapshot.",
      },
    };
  }

  return cloneGameValue(committedState);
}
