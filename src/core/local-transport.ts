import type {
  EngineContext,
  EngineResult,
  GameEngine,
  Seat,
} from './game-engine';
import type { GameTransport } from './game-transport';

/**
 * In-process transport for Pass & Play.
 *
 * The engine state stays private. Consumers can request a viewer-specific
 * projection and dispatch actions through a seat identity only.
 */
export class LocalTransport<TConfig, TState, TAction, TViewer, TView>
  implements GameTransport<TAction, TViewer, TView> {
  private state: TState;
  private readonly seats = new Map<string, Seat>();
  private readonly listeners = new Set<(revision: number) => void>();
  private currentRevision = 0;

  constructor(
    private readonly engine: GameEngine<TConfig, TState, TAction, TViewer, TView>,
    config: TConfig,
    rng: () => number,
    seats: readonly Seat[],
  ) {
    for (const seat of seats) {
      if (!seat.id || !seat.playerId || !seat.deviceId || this.seats.has(seat.id)) {
        throw new TypeError('LocalTransport requires unique, complete seat identities.');
      }
      this.seats.set(seat.id, Object.freeze({ ...seat }));
    }
    this.state = engine.init(config, rng);
  }

  get revision(): number {
    return this.currentRevision;
  }

  getView(viewer: TViewer): TView {
    return this.engine.view(this.state, viewer);
  }

  getSeat(seatId: string): Seat | undefined {
    const seat = this.seats.get(seatId);
    return seat ? { ...seat } : undefined;
  }

  dispatch(seatId: string, action: TAction, now: number): EngineResult<void> {
    const seat = this.seats.get(seatId);
    if (!seat) {
      return {
        ok: false,
        error: { code: 'not-authorized', message: 'Unknown seat.' },
      };
    }
    if (!Number.isFinite(now) || now < 0) {
      return {
        ok: false,
        error: { code: 'invalid-action', message: 'Action time must be a non-negative timestamp.' },
      };
    }

    const context: EngineContext = { seat, now };
    const result = this.engine.reduce(this.state, action, context);
    if (!result.ok) return result;

    this.state = result.value;
    this.currentRevision += 1;
    for (const listener of this.listeners) {
      try {
        listener(this.currentRevision);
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
