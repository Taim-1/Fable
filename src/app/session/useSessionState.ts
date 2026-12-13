import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { readStorage, removeStoragePrefix, writeStorage } from '@/core/storage';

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
    return storageKey ? readStorage<T>(storageKey, fallback) : fallback;
  });

  useEffect(() => {
    if (storageKey) writeStorage(storageKey, value);
  }, [storageKey, value]);

  return [value, setValue];
}

export function clearSessionState(sessionId: string): void {
  removeStoragePrefix('session-state.' + sessionId + '.');
}
