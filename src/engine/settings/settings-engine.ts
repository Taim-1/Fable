import { STORAGE_PREFIX } from '@/constants/app';
import { appEventBus } from '@/engine/event-bus/app-event-bus';
import type { EventBus } from '@/engine/event-bus/event-bus';
import type { StorageAdapter } from '@/types/storage';
import type {
  AccessibilitySettings,
  AppSettings,
  PerformanceMode,
  SettingsPatch,
  SoundSettings,
  VolumeChannel,
} from '@/types/settings';

export interface SettingsEngineState {
  readonly settings: AppSettings;
  readonly initialized: boolean;
}

export type SettingsStateListener = (state: SettingsEngineState) => void;
export type SettingsErrorReporter = (error: unknown) => void;

export interface SettingsEngineOptions {
  readonly storage: StorageAdapter;
  readonly events?: EventBus;
  readonly storageKey?: string;
  readonly onError?: SettingsErrorReporter;
}

interface DecodedSettings {
  readonly settings: AppSettings;
  readonly shouldPersist: boolean;
}

type UnknownRecord = Record<string, unknown>;

const SETTINGS_SCHEMA_VERSION = 1;
const DEFAULT_STORAGE_KEY = STORAGE_PREFIX + 'settings:app';
const PERFORMANCE_MODES = new Set<PerformanceMode>([
  'ultra',
  'high',
  'balanced',
  'battery-saver',
  'automatic',
]);

export const DEFAULT_SETTINGS: AppSettings = {
  sound: {
    masterVolume: 0.85,
    musicVolume: 0.7,
    sfxVolume: 0.8,
    ambientVolume: 0.55,
    masterMuted: false,
    previousMasterVolume: 0.85,
  },
  accessibility: {
    reduceMotion: false,
    disableParticles: false,
    disableFlashEffects: false,
    disableScreenShake: false,
    largeUi: false,
    highContrast: false,
    reducedTransparency: false,
  },
  performanceMode: 'automatic',
  useArabicIndicDigits: false,
};

const DEFAULT_STATE: SettingsEngineState = {
  settings: DEFAULT_SETTINGS,
  initialized: false,
};

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as UnknownRecord
    : null;
}

export function clampVolume(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

function readBoolean(record: UnknownRecord, key: string, fallback: boolean): boolean {
  const value = record[key];
  return typeof value === 'boolean' ? value : fallback;
}

function readVolume(record: UnknownRecord, key: string, fallback: number): number {
  return clampVolume(record[key], fallback);
}

function sanitizeSoundSettings(value: unknown): SoundSettings {
  const record = asRecord(value) ?? {};
  const previousMasterVolume = readVolume(
    record,
    'previousMasterVolume',
    DEFAULT_SETTINGS.sound.previousMasterVolume,
  );
  const masterMuted = readBoolean(record, 'masterMuted', DEFAULT_SETTINGS.sound.masterMuted);
  const masterVolume = masterMuted
    ? 0
    : readVolume(record, 'masterVolume', DEFAULT_SETTINGS.sound.masterVolume);

  return {
    masterVolume,
    musicVolume: readVolume(record, 'musicVolume', DEFAULT_SETTINGS.sound.musicVolume),
    sfxVolume: readVolume(record, 'sfxVolume', DEFAULT_SETTINGS.sound.sfxVolume),
    ambientVolume: readVolume(record, 'ambientVolume', DEFAULT_SETTINGS.sound.ambientVolume),
    masterMuted,
    previousMasterVolume,
  };
}

function sanitizeAccessibilitySettings(value: unknown): AccessibilitySettings {
  const record = asRecord(value) ?? {};

  return {
    reduceMotion: readBoolean(record, 'reduceMotion', DEFAULT_SETTINGS.accessibility.reduceMotion),
    disableParticles: readBoolean(record, 'disableParticles', DEFAULT_SETTINGS.accessibility.disableParticles),
    disableFlashEffects: readBoolean(record, 'disableFlashEffects', DEFAULT_SETTINGS.accessibility.disableFlashEffects),
    disableScreenShake: readBoolean(record, 'disableScreenShake', DEFAULT_SETTINGS.accessibility.disableScreenShake),
    largeUi: readBoolean(record, 'largeUi', DEFAULT_SETTINGS.accessibility.largeUi),
    highContrast: readBoolean(record, 'highContrast', DEFAULT_SETTINGS.accessibility.highContrast),
    reducedTransparency: readBoolean(record, 'reducedTransparency', DEFAULT_SETTINGS.accessibility.reducedTransparency),
  };
}

export function sanitizeSettings(value: unknown): AppSettings {
  const record = asRecord(value) ?? {};
  const performanceMode = record.performanceMode;

  return {
    sound: sanitizeSoundSettings(record.sound),
    accessibility: sanitizeAccessibilitySettings(record.accessibility),
    performanceMode: typeof performanceMode === 'string' && PERFORMANCE_MODES.has(performanceMode as PerformanceMode)
      ? performanceMode as PerformanceMode
      : DEFAULT_SETTINGS.performanceMode,
    useArabicIndicDigits: readBoolean(
      record,
      'useArabicIndicDigits',
      DEFAULT_SETTINGS.useArabicIndicDigits,
    ),
  };
}

function decodeSettings(value: unknown): DecodedSettings {
  const record = asRecord(value);
  if (record === null) return { settings: DEFAULT_SETTINGS, shouldPersist: false };

  const schemaVersion = record.schemaVersion;
  if (typeof schemaVersion === 'number' && schemaVersion > SETTINGS_SCHEMA_VERSION) {
    // Never overwrite data written by a newer version of the application.
    return { settings: DEFAULT_SETTINGS, shouldPersist: false };
  }

  const rawSettings = 'settings' in record ? record.settings : record;
  const settings = sanitizeSettings(rawSettings);
  const currentDocument: UnknownRecord = {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    settings,
  };
  const isCurrentDocument = schemaVersion === SETTINGS_SCHEMA_VERSION
    && JSON.stringify(value) === JSON.stringify(currentDocument);

  return { settings, shouldPersist: !isCurrentDocument };
}

export class SettingsEngine {
  private state: SettingsEngineState = DEFAULT_STATE;
  private readonly listeners = new Set<SettingsStateListener>();
  private initialization: Promise<SettingsEngineState> | null = null;
  private persistenceQueue: Promise<void> = Promise.resolve();
  private revision = 0;

  private readonly storage: StorageAdapter;
  private readonly events: EventBus;
  private readonly storageKey: string;
  private readonly onError: SettingsErrorReporter;

  constructor(options: SettingsEngineOptions) {
    this.storage = options.storage;
    this.events = options.events ?? appEventBus;
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
    this.onError = options.onError ?? (() => undefined);
  }

  getSnapshot(): SettingsEngineState {
    return this.state;
  }

  subscribe(listener: SettingsStateListener): () => void {
    this.listeners.add(listener);
    let active = true;

    return () => {
      if (!active) return;
      active = false;
      this.listeners.delete(listener);
    };
  }

  initialize(): Promise<SettingsEngineState> {
    if (this.state.initialized) return Promise.resolve(this.state);
    if (this.initialization !== null) return this.initialization;

    const startingRevision = this.revision;
    this.initialization = this.hydrate(startingRevision).finally(() => {
      this.initialization = null;
    });
    return this.initialization;
  }

  async updateSettings(patch: SettingsPatch, settingKey = 'settings'): Promise<void> {
    const current = this.state.settings;
    const candidate: AppSettings = {
      ...current,
      ...patch,
      sound: { ...current.sound, ...patch.sound },
      accessibility: { ...current.accessibility, ...patch.accessibility },
    };
    const nextSettings = sanitizeSettings(candidate);

    if (JSON.stringify(current) === JSON.stringify(nextSettings)) return;

    this.revision += 1;
    this.commit(nextSettings, true);
    await this.persist(nextSettings);
    this.events.emit('settings:change', { settingKey });
  }

  async setVolume(channel: VolumeChannel, value: number): Promise<void> {
    const current = this.state.settings.sound;
    let currentValue: number;

    if (channel === 'master') currentValue = current.masterMuted ? current.previousMasterVolume : current.masterVolume;
    else if (channel === 'music') currentValue = current.musicVolume;
    else if (channel === 'sfx') currentValue = current.sfxVolume;
    else currentValue = current.ambientVolume;

    const nextValue = clampVolume(value, currentValue);

    if (channel === 'master') {
      await this.updateSettings({
        sound: current.masterMuted
          ? { previousMasterVolume: nextValue }
          : {
            masterVolume: nextValue,
            previousMasterVolume: nextValue > 0 ? nextValue : current.previousMasterVolume,
          },
      }, 'sound.masterVolume');
      return;
    }

    const volumeKey = channel === 'music'
      ? 'musicVolume'
      : channel === 'sfx'
        ? 'sfxVolume'
        : 'ambientVolume';
    await this.updateSettings({ sound: { [volumeKey]: nextValue } }, 'sound.' + volumeKey);
  }

  async setMasterMuted(muted: boolean): Promise<void> {
    const current = this.state.settings.sound;
    if (current.masterMuted === muted) return;

    if (muted) {
      const previousMasterVolume = current.masterVolume > 0
        ? current.masterVolume
        : current.previousMasterVolume;
      await this.updateSettings({
        sound: { masterMuted: true, masterVolume: 0, previousMasterVolume },
      }, 'sound.masterMuted');
      return;
    }

    const restoredVolume = clampVolume(
      current.previousMasterVolume,
      DEFAULT_SETTINGS.sound.masterVolume,
    );
    await this.updateSettings({
      sound: {
        masterMuted: false,
        masterVolume: restoredVolume,
        previousMasterVolume: restoredVolume,
      },
    }, 'sound.masterMuted');
  }

  async updateAccessibility(patch: Partial<AccessibilitySettings>): Promise<void> {
    await this.updateSettings({ accessibility: patch }, 'accessibility');
  }

  async setPerformanceMode(mode: PerformanceMode): Promise<void> {
    if (!PERFORMANCE_MODES.has(mode)) {
      throw new RangeError('Unknown performance mode: ' + String(mode));
    }
    await this.updateSettings({ performanceMode: mode }, 'performanceMode');
  }

  private async hydrate(startingRevision: number): Promise<SettingsEngineState> {
    let storedValue: unknown = null;

    try {
      storedValue = await this.storage.get<unknown>(this.storageKey);
    } catch (error) {
      this.reportError(error);
    }

    if (this.revision !== startingRevision) {
      if (!this.state.initialized) this.commit(this.state.settings, true);
      return this.state;
    }

    const decoded = decodeSettings(storedValue);
    this.commit(decoded.settings, true);
    if (decoded.shouldPersist) await this.persist(decoded.settings);

    return this.state;
  }

  private commit(settings: AppSettings, initialized: boolean): void {
    if (this.state.initialized === initialized && JSON.stringify(this.state.settings) === JSON.stringify(settings)) {
      return;
    }

    this.state = { settings, initialized };
    for (const listener of [...this.listeners]) {
      try {
        listener(this.state);
      } catch (error) {
        this.reportError(error);
      }
    }
  }

  private async persist(settings: AppSettings): Promise<void> {
    const document = {
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      settings,
    };
    const write = this.persistenceQueue.then(async () => {
      await this.storage.set(this.storageKey, document);
    });

    this.persistenceQueue = write.catch((error: unknown) => {
      this.reportError(error);
    });
    await this.persistenceQueue;
  }

  private reportError(error: unknown): void {
    try {
      this.onError(error);
    } catch {
      // Diagnostics must never interrupt a settings update.
    }
  }
}
