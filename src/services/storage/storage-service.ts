import { STORAGE_PREFIX } from '@/constants/app';
import type { StorageAdapter, StorageCategory, StorageRecord } from '@/types/storage';

const SCHEMA_VERSION = 1;
const VALID_CATEGORIES = new Set<StorageCategory>(['settings', 'statistics', 'presets', 'offline_saves', 'cache']);

function isStorageRecord<T>(value: unknown): value is StorageRecord<T> {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.schemaVersion === 'number' && 'value' in record && typeof record.updatedAt === 'number';
}

export class LocalStorageService implements StorageAdapter {
  private readonly memory = new Map<string, string>();
  private persistentStorage: Storage | null;

  constructor(storage: Storage | null = LocalStorageService.resolveStorage()) {
    this.persistentStorage = storage;
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = this.read(key);
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isStorageRecord<T>(parsed) || parsed.schemaVersion !== SCHEMA_VERSION) {
        this.removeRaw(key);
        return null;
      }
      return parsed.value;
    } catch {
      this.removeRaw(key);
      return null;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    const record: StorageRecord<T> = { schemaVersion: SCHEMA_VERSION, value, updatedAt: Date.now() };
    this.write(key, JSON.stringify(record));
  }

  async remove(key: string): Promise<void> {
    this.removeRaw(key);
  }

  async clearCategory(category: StorageCategory): Promise<void> {
    if (!VALID_CATEGORIES.has(category)) return;
    const prefix = this.keyFor(category, '');
    const keys = new Set(this.memory.keys());
    if (this.persistentStorage !== null) {
      try {
        for (let index = 0; index < this.persistentStorage.length; index += 1) {
          const key = this.persistentStorage.key(index);
          if (key !== null) keys.add(key);
        }
      } catch {
        this.persistentStorage = null;
      }
    }
    for (const key of keys) if (key.startsWith(prefix)) this.removeRaw(key);
  }

  keyFor(category: StorageCategory, key: string): string {
    return `${STORAGE_PREFIX}${category}:${key}`;
  }

  private static resolveStorage(): Storage | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      const probe = `${STORAGE_PREFIX}probe`;
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return localStorage;
    } catch {
      return null;
    }
  }

  private read(key: string): string | null {
    try {
      const persistent = this.persistentStorage?.getItem(key);
      if (persistent !== null && persistent !== undefined) return persistent;
    } catch {
      this.persistentStorage = null;
    }
    return this.memory.get(key) ?? null;
  }

  private write(key: string, value: string): void {
    try {
      if (this.persistentStorage !== null) {
        this.persistentStorage.setItem(key, value);
        this.memory.delete(key);
        return;
      }
    } catch {
      this.persistentStorage = null;
    }
    this.memory.set(key, value);
  }

  private removeRaw(key: string): void {
    this.memory.delete(key);
    try {
      this.persistentStorage?.removeItem(key);
    } catch {
      this.persistentStorage = null;
    }
  }
}

export const storageService = new LocalStorageService();
