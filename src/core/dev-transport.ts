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
 * Deterministic in-process multi-device transport for integration tests.
 *
 * It simulates multiple device endpoints over one authoritative engine state.
 * It does not open sockets, discover devices, or represent a production LAN
 * transport. Each endpoint can see and submit only through its assigned seats.
 */
export class DevTransport<
  TConfig,
  TState,
  TAction,
  TViewer extends GameViewer,
  TView,
> {
  #state: TState | undefined;
  #initializationError: EngineError | undefined;
  #revision = 0;
  private readonly seats = new Map<string, Seat>();
  private readonly listeners = new Set<(revision: number) => void>();

  constructor(
    private readonly engine: GameEngine<TConfig, TState, TAction, TViewer, TView>,
    config: TConfig,
    rng: () => number,
    viewerSeats: readonly Seat[],
  ) {
    const validation = validateSeatAssignments(viewerSeats);
    if (!validation.ok) {
      this.#initializationError = {
        code: "invalid-config",
        message: validation.error,
      };
      return;
    }

    for (const seat of validation.value) this.seats.set(seat.id, seat);

    try {
      const initial = engine.init(config, rng);
      if (!initial.ok) {
        this.#initializationError = initial.error;
        return;
      }
      const cloned = cloneGameValue(initial.value);
      if (!cloned.ok) {
        this.#initializationError = cloned.error;
        return;
      }
      this.#state = cloned.value;
    } catch {
      this.#initializationError = {
        code: "invalid-config",
        message: "Development transport initialization failed.",
      };
    }
  }

  get revision(): number {
    return this.#revision;
  }

  createEndpoint(deviceId: string): GameTransport<TAction, TViewer, TView> {
    const assignedSeats = [...this.seats.values()].filter(seat => seat.deviceId === deviceId);

    return {
      get revision(): number {
        return this.#readRevision();
      },

      getView: (viewer: TViewer): EngineResult<TView> => {
        if (this.#initializationError) {
          return { ok: false, error: this.#initializationError };
        }
        if (this.#state === undefined) {
          return {
            ok: false,
            error: { code: "invalid-state", message: "Game state is unavailable." },
          };
        }
        if (!deviceId.trim() || assignedSeats.length === 0 ||
          !isViewerAuthorized(viewer, assignedSeats, deviceId)) {
          return {
            ok: false,
            error: { code: "not-authorized", message: "Viewer is not assigned to this simulated device." },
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
      },

      dispatch: (seatId: string, action: TAction, now: number): EngineResult<void> => {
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
        if (!seat || seat.deviceId !== deviceId) {
          return {
            ok: false,
            error: { code: "not-authorized", message: "Seat is not assigned to this simulated device." },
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
        for (const listener of this.listeners) {
          try {
            listener(this.#revision);
          } catch {
            // A subscriber must not interrupt an accepted game action.
          }
        }
        return { ok: true, value: undefined };
      },

      subscribe: (listener: (revision: number) => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
      },

      getSeat: (seatId: string): Seat | undefined => {
        const seat = this.seats.get(seatId);
        return seat?.deviceId === deviceId ? { ...seat } : undefined;
      },
    };
  }

  #readRevision(): number {
    return this.#revision;
  }
}
