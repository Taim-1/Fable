export type StorageCategory = 'settings' | 'statistics' | 'presets' | 'offline_saves' | 'cache';

export interface StorageRecord<T> {
  readonly schemaVersion: number;
  readonly value: T;
  readonly updatedAt: number;
}

export interface StorageAdapter {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  clearCategory(category: StorageCategory): Promise<void>;
}
