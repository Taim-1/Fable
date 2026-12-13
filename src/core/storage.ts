import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const PREFIX = 'fable.v1.';
const NATIVE_PREFIX = 'fable.v2.';
const NATIVE_KEYS = new Set(['preferences', 'player-names', 'tournament', 'active-session']);
const MAX_NATIVE_VALUE_LENGTH = 64 * 1024;
const preferenceWrites = new Map<string, Promise<void>>();
const maintenanceWrites = new Set<Promise<void>>();

function readRaw(key: string): string | null {
  try { return localStorage.getItem(PREFIX + key); } catch { return null; }
}

function enqueueNativeWrite(key: string, value: string | null): void {
  if (!Capacitor.isNativePlatform()) return;
  if (!NATIVE_KEYS.has(key) && !key.startsWith('session-state.')) return;
  if (value !== null && value.length > MAX_NATIVE_VALUE_LENGTH) return;
  const nativeKey = NATIVE_PREFIX + key;
  const previous = preferenceWrites.get(nativeKey) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(async () => {
    if (value === null) await Preferences.remove({ key: nativeKey });
    else await Preferences.set({ key: nativeKey, value });
  }).catch(() => undefined);
  preferenceWrites.set(nativeKey, next);
}

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = readRaw(key);
    return raw === null ? fallback : JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) return;
    try { localStorage.setItem(PREFIX + key, serialized); } catch { /* Native Preferences or IndexedDB may still retain the value. */ }
    enqueueNativeWrite(key, serialized);
  } catch {
    // Serialization failures never interrupt a game session.
  }
}

export function removeStorage(key: string): void {
  try { localStorage.removeItem(PREFIX + key); } catch { /* Best effort. */ }
  enqueueNativeWrite(key, null);
}

export function removeStoragePrefix(keyPrefix: string): void {
  const fullPrefix = PREFIX + keyPrefix;
  const matches: string[] = [];
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(fullPrefix)) matches.push(key);
    }
    for (const key of matches) localStorage.removeItem(key);
  } catch { /* Best effort. */ }

  if (!Capacitor.isNativePlatform()) return;
  const cleanup = Promise.all(matches.map(key => {
    const logicalKey = key.slice(PREFIX.length);
    enqueueNativeWrite(logicalKey, null);
    return preferenceWrites.get(NATIVE_PREFIX + logicalKey) ?? Promise.resolve();
  })).then(async () => {
    const { keys } = await Preferences.keys();
    const nativeMatches = keys.filter(key => key.startsWith(NATIVE_PREFIX + keyPrefix));
    await Promise.all(nativeMatches.map(key => {
      const logicalKey = key.slice(NATIVE_PREFIX.length);
      enqueueNativeWrite(logicalKey, null);
      return preferenceWrites.get(key) ?? Promise.resolve();
    }));
  }).catch(() => undefined);
  maintenanceWrites.add(cleanup);
  void cleanup.finally(() => maintenanceWrites.delete(cleanup));
}

/** Wait until queued native preference writes and namespace cleanups have settled. */
export async function flushNativeStorageWrites(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  let previousPending = -1;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const pending = [...preferenceWrites.values(), ...maintenanceWrites];
    if (pending.length === 0 || pending.length === previousPending && maintenanceWrites.size === 0) break;
    previousPending = pending.length;
    await Promise.all(pending);
    if (maintenanceWrites.size === 0) break;
  }
}

/**
 * Hydrate small native values from SharedPreferences and migrate existing
 * fable.v1 localStorage values without deleting the original until the new
 * value has been written successfully.
 */
export async function hydrateNativeStorage(keys: readonly string[]): Promise<Record<string, unknown>> {
  const values: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of keys) {
    if (!Capacitor.isNativePlatform()) {
      const raw = readRaw(key);
      if (raw !== null) {
        try { values[key] = JSON.parse(raw) as unknown; } catch { /* Keep fallback data. */ }
      }
      continue;
    }

    const nativeKey = NATIVE_PREFIX + key;
    try {
      const nativeValue = await Preferences.get({ key: nativeKey });
      if (nativeValue.value !== null) {
        const parsed = JSON.parse(nativeValue.value) as unknown;
        try { localStorage.setItem(PREFIX + key, nativeValue.value); } catch { /* Native storage remains authoritative. */ }
        values[key] = parsed;
        continue;
      }
    } catch { /* Continue with the non-destructive localStorage migration. */ }

    const legacyValue = readRaw(key);
    if (legacyValue === null) continue;
    try {
      const parsed = JSON.parse(legacyValue) as unknown;
      await Preferences.set({ key: nativeKey, value: legacyValue });
      values[key] = parsed;
    } catch { /* Preserve the legacy value for safe recovery. */ }
  }
  if (Capacitor.isNativePlatform()) {
    // Restore per-game checkpoint keys after Android recreates its WebView storage.
    // localStorage wins when present because it is updated synchronously before the
    // mirrored native write is queued; missing keys are recovered from Preferences.
    try {
      const { keys } = await Preferences.keys();
      const checkpointKeys = keys.filter(key => key.startsWith(NATIVE_PREFIX + 'session-state.'));
      for (const nativeKey of checkpointKeys) {
        const logicalKey = nativeKey.slice(NATIVE_PREFIX.length);
        const currentLocalValue = readRaw(logicalKey);
        if (currentLocalValue !== null) {
          enqueueNativeWrite(logicalKey, currentLocalValue);
          continue;
        }
        const stored = await Preferences.get({ key: nativeKey });
        if (stored.value !== null) {
          try { localStorage.setItem(PREFIX + logicalKey, stored.value); } catch { /* Native copy remains available. */ }
        }
      }
    } catch { /* A missing plugin or blocked native storage leaves local values usable. */ }
  }

  return values;
}

interface LargeRecord { readonly key: string; readonly value: unknown; }
const DATABASE_NAME = 'fable-local-data';
const DATABASE_VERSION = 1;
const STORE_NAME = 'records';
let databasePromise: Promise<IDBDatabase | null> | null = null;

function openLargeDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (databasePromise) return databasePromise;
  databasePromise = new Promise(resolve => {
    try {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => database.close();
        resolve(database);
      };
      request.onerror = () => { databasePromise = null; resolve(null); };
      request.onblocked = () => { databasePromise = null; resolve(null); };
    } catch {
      databasePromise = null;
      resolve(null);
    }
  });
  return databasePromise;
}

function readLargeRecord(database: IDBDatabase, key: string): Promise<LargeRecord | null> {
  return new Promise(resolve => {
    try {
      const request = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve(request.result ? request.result as LargeRecord : null);
      request.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

function writeLargeRecord(database: IDBDatabase, key: string, value: unknown): Promise<boolean> {
  return new Promise(resolve => {
    try {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put({ key, value } satisfies LargeRecord);
      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => resolve(false);
      transaction.onabort = () => resolve(false);
    } catch { resolve(false); }
  });
}

function deleteLargeRecord(database: IDBDatabase, key: string): Promise<void> {
  return new Promise(resolve => {
    try {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
      transaction.onabort = () => resolve();
    } catch { resolve(); }
  });
}

/** Read a potentially large record, migrating its previous localStorage copy once. */
export async function readLargeStorage<T>(key: string, fallback: T): Promise<T> {
  const database = await openLargeDatabase();
  if (!database) return readStorage(key, fallback);
  const stored = await readLargeRecord(database, key);
  if (stored) return stored.value as T;

  const legacy = readRaw(key);
  if (legacy === null) return fallback;
  try {
    const value = JSON.parse(legacy) as T;
    if (await writeLargeRecord(database, key, value)) removeStorage(key);
    return value;
  } catch {
    return fallback;
  }
}

/** Persist growing usage history outside localStorage to avoid WebView quota loss. */
export async function writeLargeStorage<T>(key: string, value: T): Promise<void> {
  const database = await openLargeDatabase();
  if (!database) {
    writeStorage(key, value);
    return;
  }
  if (await writeLargeRecord(database, key, value)) removeStorage(key);
  else writeStorage(key, value);
}

export async function removeLargeStorage(key: string): Promise<void> {
  const database = await openLargeDatabase();
  if (database) await deleteLargeRecord(database, key);
  removeStorage(key);
}
