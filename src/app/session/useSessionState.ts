import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { readStorage, removeStoragePrefix, writeStorage } from '@/core/storage';

interface Checkpoint<T> {
  readonly schema: 1;
  readonly value: T;
}

function isCompatibleValue<T>(value: unknown, fallback: T): value is T {
  if (fallback === null) {
    return value === null || typeof value === 'string' || typeof value === 'number'
      || typeof value === 'boolean' || (typeof value === 'object' && value !== null);
  }
  if (Array.isArray(fallback)) return Array.isArray(value);
  if (typeof fallback === 'object') return typeof value === 'object' && value !== null && !Array.isArray(value);
  if (typeof fallback === 'number') return typeof value === 'number' && Number.isFinite(value);
  return typeof value === typeof fallback;
}

function readCheckpoint<T>(storageKey: string | null, fallback: T): T {
  if (!storageKey) return fallback;
  const stored = readStorage<unknown>(storageKey, null);
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return fallback;
  const checkpoint = stored as Partial<Checkpoint<T>>;
  if (checkpoint.schema !== 1 || !isCompatibleValue(checkpoint.value, fallback)) return fallback;
  return checkpoint.value;
}

export function useSessionState<T>(
  sessionId: string | undefined,
  stateKey: string,
  initialValue: T | (() => T),
): [T, Dispatch<SetStateAction<T>>] {
  const storageKey = sessionId ? 'session-state.' + sessionId + '.' + stateKey : null;
  const [value, setValue] = useState<T>(() => {
    const fallback = typeof initialValue === 'function'
      ? (initialValue as () => T)()
      : initialValue;
    return readCheckpoint(storageKey, fallback);
  });

  useEffect(() => {
    if (storageKey) writeStorage(storageKey, { schema: 1, value } satisfies Checkpoint<T>);
  }, [storageKey, value]);

  return [value, setValue];
}

export function clearSessionState(sessionId: string): void {
  removeStoragePrefix('session-state.' + sessionId + '.');
}
