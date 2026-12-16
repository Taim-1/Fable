export type EngineErrorCode =
  | 'invalid-action'
  | 'not-authorized'
  | 'invalid-state'
  | 'conflict';

export interface EngineError {
  readonly code: EngineErrorCode;
  readonly message: string;
}

export type EngineResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: EngineError };

export type RandomSource = () => number;

/** A player seat is owned by one device; a device may own multiple seats. */
export interface Seat {
  readonly id: string;
  readonly playerId: string;
  readonly deviceId: string;
}

export interface EngineContext {
  readonly seat: Seat;
  /** Unix time in milliseconds supplied by the authoritative runtime. */
  readonly now: number;
}

/**
 * Pure game contract. Implementations must not access UI, storage, clocks,
 * network APIs, or ambient randomness.
 */
export interface GameEngine<TConfig, TState, TAction, TViewer, TView> {
  init(config: TConfig, rng: RandomSource): TState;
  reduce(
    state: TState,
    action: TAction,
    context: EngineContext,
  ): EngineResult<TState>;
  view(state: TState, viewer: TViewer): TView;
}

/** Serialize only JSON-compatible engine state; callers version the envelope. */
export function serializeGameState<TState>(state: TState): string {
  const serialized = JSON.stringify(state);
  if (serialized === undefined) {
    throw new TypeError('Game state must be JSON-serializable.');
  }

  // Verify that the serialized representation can be parsed before persisting.
  JSON.parse(serialized) as unknown;
  return serialized;
}

/** Parse a stored state without silently accepting malformed JSON. */
export function deserializeGameState<TState>(serialized: string): TState {
  return JSON.parse(serialized) as TState;
}
