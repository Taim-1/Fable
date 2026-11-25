const PREFIX = 'fable.v1.';

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); }
  catch { /* The game remains playable if browser storage is unavailable. */ }
}

export function removeStorage(key: string): void {
  try { localStorage.removeItem(PREFIX + key); } catch { /* Best effort. */ }
}