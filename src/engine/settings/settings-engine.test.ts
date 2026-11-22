import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '@/engine/event-bus/event-bus';
import { LocalStorageService } from '@/services/storage/storage-service';
import type { StorageAdapter } from '@/types/storage';
import { DEFAULT_SETTINGS, SettingsEngine, clampVolume } from './settings-engine';

const STORAGE_KEY = 'fb_settings:app';

describe('SettingsEngine', () => {
  let storage: LocalStorageService;
  let events: EventBus;

  beforeEach(() => {
    storage = new LocalStorageService(null);
    events = new EventBus();
  });

  it('starts from safe defaults when there is no saved settings document', async () => {
    const engine = new SettingsEngine({ storage, events });

    await engine.initialize();

    expect(engine.getSnapshot()).toEqual({ settings: DEFAULT_SETTINGS, initialized: true });
  });

  it('clamps every persisted volume into the supported range', async () => {
    await storage.set(STORAGE_KEY, {
      schemaVersion: 1,
      settings: {
        sound: {
          masterVolume: 4,
          musicVolume: -2,
          sfxVolume: 0.4,
          ambientVolume: 0.7,
          masterMuted: false,
          previousMasterVolume: 3,
        },
      },
    });
    const engine = new SettingsEngine({ storage, events });

    await engine.initialize();

    expect(engine.getSnapshot().settings.sound).toEqual({
      masterVolume: 1,
      musicVolume: 0,
      sfxVolume: 0.4,
      ambientVolume: 0.7,
      masterMuted: false,
      previousMasterVolume: 1,
    });
  });

  it('migrates unversioned legacy settings and writes the current schema', async () => {
    await storage.set(STORAGE_KEY, {
      sound: { masterVolume: 0.42, musicVolume: 0.3 },
      accessibility: { reduceMotion: true },
    });
    const engine = new SettingsEngine({ storage, events });

    await engine.initialize();

    expect(engine.getSnapshot().settings.sound.masterVolume).toBe(0.42);
    expect(engine.getSnapshot().settings.accessibility.reduceMotion).toBe(true);
    await expect(storage.get(STORAGE_KEY)).resolves.toMatchObject({ schemaVersion: 1 });
  });

  it('does not overwrite a document from a newer app version', async () => {
    const futureDocument = { schemaVersion: 3, settings: { futureSetting: true } };
    await storage.set(STORAGE_KEY, futureDocument);
    const engine = new SettingsEngine({ storage, events });

    await engine.initialize();

    await expect(storage.get(STORAGE_KEY)).resolves.toEqual(futureDocument);
    expect(engine.getSnapshot().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('clamps runtime volume changes and safely ignores non-finite values', async () => {
    const engine = new SettingsEngine({ storage, events });
    await engine.initialize();

    await engine.setVolume('music', 4);
    expect(engine.getSnapshot().settings.sound.musicVolume).toBe(1);

    await engine.setVolume('music', -5);
    expect(engine.getSnapshot().settings.sound.musicVolume).toBe(0);

    await engine.setVolume('music', Number.NaN);
    expect(engine.getSnapshot().settings.sound.musicVolume).toBe(0);

    expect(clampVolume(Number.POSITIVE_INFINITY, 0.37)).toBe(0.37);
  });

  it('restores the exact master level after mute', async () => {
    const engine = new SettingsEngine({ storage, events });
    await engine.initialize();
    await engine.setVolume('master', 0.37);
    await engine.setMasterMuted(true);

    expect(engine.getSnapshot().settings.sound.masterMuted).toBe(true);
    expect(engine.getSnapshot().settings.sound.masterVolume).toBe(0);

    await engine.setMasterMuted(false);

    expect(engine.getSnapshot().settings.sound.masterMuted).toBe(false);
    expect(engine.getSnapshot().settings.sound.masterVolume).toBe(0.37);
  });

  it('allows changing the restore level while muted', async () => {
    const engine = new SettingsEngine({ storage, events });
    await engine.initialize();
    await engine.setMasterMuted(true);
    await engine.setVolume('master', 0.23);

    expect(engine.getSnapshot().settings.sound.masterVolume).toBe(0);
    expect(engine.getSnapshot().settings.sound.previousMasterVolume).toBe(0.23);

    await engine.setMasterMuted(false);
    expect(engine.getSnapshot().settings.sound.masterVolume).toBe(0.23);
  });

  it('updates accessibility settings and emits a typed event', async () => {
    const engine = new SettingsEngine({ storage, events });
    const listener = vi.fn();
    events.on('settings:change', listener);
    await engine.initialize();

    await engine.updateAccessibility({ disableFlashEffects: true, reduceMotion: true });

    expect(engine.getSnapshot().settings.accessibility.disableFlashEffects).toBe(true);
    expect(engine.getSnapshot().settings.accessibility.reduceMotion).toBe(true);
    expect(listener).toHaveBeenCalledWith({ settingKey: 'accessibility' });
  });

  it('continues with in-memory settings when storage is unavailable', async () => {
    const errors: unknown[] = [];
    const failingStorage: StorageAdapter = {
      get: async () => { throw new Error('storage unavailable'); },
      set: async () => { throw new Error('storage unavailable'); },
      remove: async () => undefined,
      clearCategory: async () => undefined,
    };
    const engine = new SettingsEngine({ storage: failingStorage, events, onError: (error) => errors.push(error) });

    await engine.initialize();
    await expect(engine.setPerformanceMode('battery-saver')).resolves.toBeUndefined();

    expect(engine.getSnapshot().settings.performanceMode).toBe('battery-saver');
    expect(errors.length).toBeGreaterThan(0);
  });

  it('keeps the latest update if it occurs while hydration is pending', async () => {
    let finishRead: ((value: unknown) => void) | undefined;
    const delayedStorage: StorageAdapter = {
      get: async <T>() => new Promise<T | null>((resolve) => {
        finishRead = (value) => resolve(value as T | null);
      }),
      set: async () => undefined,
      remove: async () => undefined,
      clearCategory: async () => undefined,
    };
    const engine = new SettingsEngine({ storage: delayedStorage });

    const hydration = engine.initialize();
    await engine.setPerformanceMode('high');
    finishRead?.({ schemaVersion: 1, settings: { performanceMode: 'ultra' } });
    await hydration;

    expect(engine.getSnapshot().settings.performanceMode).toBe('high');
  });
});
