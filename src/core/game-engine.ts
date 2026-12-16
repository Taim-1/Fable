import type { GameViewer, Seat } from "./seat";
export type { Seat } from "./seat";

export type EngineErrorCode =
  | "invalid-action"
  | "not-authorized"
  | "invalid-state"
  | "invalid-config"
  | "conflict";

export interface EngineError {
  readonly code: EngineErrorCode;
  readonly message: string;
  readonly details?: Readonly<Record<string, string>>;
}

export type EngineResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: EngineError };

export type RandomSource = () => number;

export interface EngineContext {
  readonly seat: Seat;
  /** Unix time in milliseconds supplied by the authoritative runtime. */
  readonly now: number;
}

/**
 * Pure game contract. Implementations must not access React, storage, clocks,
 * network APIs, or ambient randomness.
 */
export interface GameEngine<TConfig, TState, TAction, TViewer extends GameViewer, TView> {
  init(config: TConfig, rng: RandomSource): EngineResult<TState>;
  reduce(
    state: TState,
    action: TAction,
    context: EngineContext,
  ): EngineResult<TState>;
  view(state: TState, viewer: TViewer): TView;
}

function isJsonValue(value: unknown, seen: Set<object>): boolean {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object") return false;

  const objectValue = value as object;
  if (seen.has(objectValue)) return false;
  seen.add(objectValue);

  if (Array.isArray(value)) {
    const valid = value.every(item => isJsonValue(item, seen));
    seen.delete(objectValue);
    return valid;
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    seen.delete(objectValue);
    return false;
  }

  const valid = Reflect.ownKeys(value).every(key => {
    if (typeof key !== "string") return false;
    return isJsonValue((value as Record<string, unknown>)[key], seen);
  });
  seen.delete(objectValue);
  return valid;
}

/** Serialize only plain JSON-compatible engine state. */
export function serializeGameState<TState>(state: TState): EngineResult<string> {
  if (!isJsonValue(state, new Set<object>())) {
    return {
      ok: false,
      error: { code: "invalid-state", message: "Game state is not JSON-compatible." },
    };
  }

  try {
    const serialized = JSON.stringify(state);
    if (serialized === undefined) {
      return {
        ok: false,
        error: { code: "invalid-state", message: "Game state cannot be serialized." },
      };
    }
    return { ok: true, value: serialized };
  } catch {
    return {
      ok: false,
      error: { code: "invalid-state", message: "Game state serialization failed." },
    };
  }
}

/** Parse a stored state without silently accepting malformed JSON. */
export function deserializeGameState<TState>(serialized: string): EngineResult<TState> {
  try {
    const value: unknown = JSON.parse(serialized);
    if (!isJsonValue(value, new Set<object>())) {
      return {
        ok: false,
        error: { code: "invalid-state", message: "Stored game state is not JSON-compatible." },
      };
    }
    return { ok: true, value: value as TState };
  } catch {
    return {
      ok: false,
      error: { code: "invalid-state", message: "Stored game state contains malformed JSON." },
    };
  }
}

/** Create an isolated JSON clone so consumers cannot mutate engine-owned objects. */
export function cloneGameValue<TValue>(value: TValue): EngineResult<TValue> {
  const serialized = serializeGameState(value);
  if (!serialized.ok) return serialized;
  return deserializeGameState<TValue>(serialized.value);
}
