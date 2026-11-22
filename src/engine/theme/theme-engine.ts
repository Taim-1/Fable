import { STORAGE_PREFIX } from '@/constants/app';
import { EventBus } from '@/engine/event-bus/event-bus';
import type { StorageAdapter } from '@/types/storage';
import { DEFAULT_THEME_ID, isThemeId, type ThemeId } from '@/theme/theme';

export interface ThemeEngineState {
  readonly themeId: ThemeId;
  readonly initialized: boolean;
}

export type ThemeStateListener = (state: ThemeEngineState) => void;
export type ThemeErrorReporter = (error: unknown) => void;

export interface ThemeEngineOptions {
  readonly storage: StorageAdapter;
  readonly events?: EventBus;
  readonly storageKey?: string;
  readonly onError?: ThemeErrorReporter;
}

const DEFAULT_STORAGE_KEY = STORAGE_PREFIX + 'settings:theme';

export class ThemeEngine {
  private state: ThemeEngineState = { themeId: DEFAULT_THEME_ID, initialized: false };
  private readonly listeners = new Set<ThemeStateListener>();
  private initialization: Promise<ThemeEngineState> | null = null;
  private persistenceQueue: Promise<void> = Promise.resolve();
  private revision = 0;

  private readonly storage: StorageAdapter;
  private readonly events: EventBus;
  private readonly storageKey: string;
  private readonly onError: ThemeErrorReporter;

  constructor(options: ThemeEngineOptions) {
    this.storage = options.storage;
    this.events = options.events ?? new EventBus();
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
    this.onError = options.onError ?? (() => undefined);
  }

  getSnapshot(): ThemeEngineState {
    return this.state;
  }

  subscribe(listener: ThemeStateListener): () => void {
    this.listeners.add(listener);
    let active = true;

    return () => {
      if (!active) return;
      active = false;
      this.listeners.delete(listener);
    };
  }

  initialize(fallbackTheme?: ThemeId): Promise<ThemeEngineState> {
    if (this.state.initialized) return Promise.resolve(this.state);
    if (this.initialization !== null) return this.initialization;

    const startingRevision = this.revision;
    this.initialization = this.hydrate(fallbackTheme, startingRevision).finally(() => {
      this.initialization = null;
    });
    return this.initialization;
  }

  async setTheme(themeId: ThemeId): Promise<void> {
    if (!isThemeId(themeId)) throw new RangeError('Unknown theme id: ' + String(themeId));

    this.revision += 1;
    this.commit(themeId, true, true);
    await this.persist(themeId);
  }

  private async hydrate(fallbackTheme: ThemeId | undefined, startingRevision: number): Promise<ThemeEngineState> {
    let persistedTheme: unknown = null;

    try {
      persistedTheme = await this.storage.get<unknown>(this.storageKey);
    } catch (error) {
      this.reportError(error);
    }

    if (this.revision !== startingRevision) {
      if (!this.state.initialized) this.commit(this.state.themeId, true, false);
      return this.state;
    }

    const resolvedTheme = isThemeId(persistedTheme)
      ? persistedTheme
      : isThemeId(fallbackTheme)
        ? fallbackTheme
        : DEFAULT_THEME_ID;

    this.commit(resolvedTheme, true, true);

    // Migrate a legacy appearance preference into the theme engine's own key.
    if (persistedTheme === null && fallbackTheme !== undefined && isThemeId(fallbackTheme)) {
      await this.persist(resolvedTheme);
    }

    return this.state;
  }

  private commit(themeId: ThemeId, initialized: boolean, emitEvent: boolean): void {
    const previousTheme = this.state.themeId;
    const changed = previousTheme !== themeId || this.state.initialized !== initialized;
    if (!changed) return;

    this.state = { themeId, initialized };
    for (const listener of [...this.listeners]) {
      try {
        listener(this.state);
      } catch (error) {
        this.reportError(error);
      }
    }

    if (emitEvent && previousTheme !== themeId) {
      this.events.emit('theme:change', { themeId });
    }
  }

  private async persist(themeId: ThemeId): Promise<void> {
    const write = this.persistenceQueue.then(async () => {
      await this.storage.set(this.storageKey, themeId);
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
      // Diagnostics must never interrupt theme selection or hydration.
    }
  }
}
