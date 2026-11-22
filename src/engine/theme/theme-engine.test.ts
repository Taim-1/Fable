import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '@/engine/event-bus/event-bus';
import { LocalStorageService } from '@/services/storage/storage-service';
import type { StorageAdapter } from '@/types/storage';
import { DEFAULT_THEME_ID } from '@/theme/theme';
import { ThemeEngine } from './theme-engine';

const STORAGE_KEY = 'fb_settings:theme';

describe('ThemeEngine', () => {
  let storage: LocalStorageService;
  let events: EventBus;

  beforeEach(() => {
    storage = new LocalStorageService(null);
    events = new EventBus();
  });

  it('hydrates a previously selected theme', async () => {
    await storage.set(STORAGE_KEY, 'oceanBlue');
    const engine = new ThemeEngine({ storage, events });

    await expect(engine.initialize()).resolves.toEqual({ themeId: 'oceanBlue', initialized: true });
  });

  it('uses the legacy appearance theme as a migration fallback', async () => {
    const engine = new ThemeEngine({ storage, events });

    await engine.initialize('royalGold');

    expect(engine.getSnapshot().themeId).toBe('royalGold');
    await expect(storage.get(STORAGE_KEY)).resolves.toBe('royalGold');
  });

  it('uses the default when persisted theme data is invalid', async () => {
    await storage.set(STORAGE_KEY, 'unknown-theme');
    const engine = new ThemeEngine({ storage, events });

    await engine.initialize();

    expect(engine.getSnapshot().themeId).toBe(DEFAULT_THEME_ID);
  });

  it('persists selections and emits typed change events', async () => {
    const engine = new ThemeEngine({ storage, events });
    const listener = vi.fn();
    events.on('theme:change', listener);

    await engine.initialize();
    await engine.setTheme('midnight');

    expect(engine.getSnapshot().themeId).toBe('midnight');
    await expect(storage.get(STORAGE_KEY)).resolves.toBe('midnight');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({ themeId: 'midnight' });
  });

  it('keeps the newest selection if hydration finishes late', async () => {
    let finishRead: ((value: string | null) => void) | undefined;
    const delayedStorage: StorageAdapter = {
      get: async <T>() => new Promise<T | null>((resolve) => {
        finishRead = (value) => resolve(value as T | null);
      }),
      set: async () => undefined,
      remove: async () => undefined,
      clearCategory: async () => undefined,
    };
    const engine = new ThemeEngine({ storage: delayedStorage });

    const hydration = engine.initialize();
    await engine.setTheme('cyberpunk');
    finishRead?.('oceanBlue');
    await hydration;

    expect(engine.getSnapshot()).toEqual({ themeId: 'cyberpunk', initialized: true });
  });

  it('continues safely when storage throws', async () => {
    const errors: unknown[] = [];
    const failingStorage: StorageAdapter = {
      get: async () => { throw new Error('storage unavailable'); },
      set: async () => { throw new Error('storage unavailable'); },
      remove: async () => undefined,
      clearCategory: async () => undefined,
    };
    const engine = new ThemeEngine({ storage: failingStorage, onError: (error) => errors.push(error) });

    await engine.initialize();
    await expect(engine.setTheme('sunset')).resolves.toBeUndefined();

    expect(engine.getSnapshot().themeId).toBe('sunset');
    expect(errors).toHaveLength(2);
  });

  it('supports idempotent listener cleanup', async () => {
    const engine = new ThemeEngine({ storage });
    const listener = vi.fn();
    const unsubscribe = engine.subscribe(listener);

    unsubscribe();
    unsubscribe();
    await engine.initialize();

    expect(listener).not.toHaveBeenCalled();
  });
});
