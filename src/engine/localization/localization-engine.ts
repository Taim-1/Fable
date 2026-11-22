import { STORAGE_PREFIX } from '@/constants/app';
import { appEventBus } from '@/engine/event-bus/app-event-bus';
import type { EventBus } from '@/engine/event-bus/event-bus';
import { loadLocaleNamespace } from '@/locales/loader';
import type { StorageAdapter } from '@/types/storage';
import type {
  LocaleDirection,
  LocaleLanguage,
  LocaleNamespace,
  LocaleResource,
  LocalizationState,
  TranslationVariables,
} from '@/types/localization';

export type LocaleNamespaceLoader = (
  language: LocaleLanguage,
  namespace: LocaleNamespace,
) => Promise<LocaleResource>;

export type LocalizationErrorReporter = (error: unknown) => void;
export type MissingTranslationReporter = (message: string) => void;

export interface LocalizationEngineOptions {
  readonly storage: StorageAdapter;
  readonly events?: EventBus;
  readonly loader?: LocaleNamespaceLoader;
  readonly storageKey?: string;
  readonly defaultLanguage?: LocaleLanguage;
  readonly devMode?: boolean;
  readonly onError?: LocalizationErrorReporter;
  readonly onMissingTranslation?: MissingTranslationReporter;
}

export type LocalizationStateListener = (state: LocalizationState) => void;

const DEFAULT_STORAGE_KEY = STORAGE_PREFIX + 'settings:language';
const SUPPORTED_LANGUAGES = new Set<LocaleLanguage>(['en', 'ar', 'fr', 'es']);
const DEFAULT_LANGUAGE: LocaleLanguage = 'en';

function directionFor(language: LocaleLanguage): LocaleDirection {
  return language === 'ar' ? 'rtl' : 'ltr';
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function resolvePath(resource: LocaleResource, key: string): unknown {
  let current: unknown = resource;

  for (const segment of key.split('.')) {
    const record = asRecord(current);
    if (record === null || !(segment in record)) return undefined;
    current = record[segment];
  }

  return current;
}

export function isLocaleLanguage(value: unknown): value is LocaleLanguage {
  return typeof value === 'string' && SUPPORTED_LANGUAGES.has(value as LocaleLanguage);
}

export class LocalizationEngine {
  private state: LocalizationState = {
    language: DEFAULT_LANGUAGE,
    direction: 'ltr',
    initialized: false,
  };
  private readonly listeners = new Set<LocalizationStateListener>();
  private readonly resources = new Map<LocaleLanguage, Map<LocaleNamespace, LocaleResource>>();
  private readonly pendingLoads = new Map<string, Promise<LocaleResource>>();
  private readonly warnedMissingKeys = new Set<string>();
  private initialization: Promise<LocalizationState> | null = null;
  private persistenceQueue: Promise<void> = Promise.resolve();
  private revision = 0;

  private readonly storage: StorageAdapter;
  private readonly events: EventBus;
  private readonly loader: LocaleNamespaceLoader;
  private readonly storageKey: string;
  private readonly defaultLanguage: LocaleLanguage;
  private readonly devMode: boolean;
  private readonly onError: LocalizationErrorReporter;
  private readonly onMissingTranslation: MissingTranslationReporter;

  constructor(options: LocalizationEngineOptions) {
    this.storage = options.storage;
    this.events = options.events ?? appEventBus;
    this.loader = options.loader ?? loadLocaleNamespace;
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
    this.defaultLanguage = options.defaultLanguage ?? DEFAULT_LANGUAGE;
    this.devMode = options.devMode ?? false;
    this.onError = options.onError ?? (() => undefined);
    this.onMissingTranslation = options.onMissingTranslation ?? ((message) => console.warn(message));
  }

  getSnapshot(): LocalizationState {
    return this.state;
  }

  subscribe(listener: LocalizationStateListener): () => void {
    this.listeners.add(listener);
    let active = true;

    return () => {
      if (!active) return;
      active = false;
      this.listeners.delete(listener);
    };
  }

  initialize(fallbackLanguage?: LocaleLanguage): Promise<LocalizationState> {
    if (this.state.initialized) return Promise.resolve(this.state);
    if (this.initialization !== null) return this.initialization;

    const startingRevision = this.revision;
    this.initialization = this.hydrate(fallbackLanguage, startingRevision).finally(() => {
      this.initialization = null;
    });
    return this.initialization;
  }

  async setLanguage(language: LocaleLanguage): Promise<void> {
    if (!isLocaleLanguage(language)) {
      throw new RangeError('Unsupported language: ' + String(language));
    }
    if (!this.state.initialized) await this.initialize();
    if (this.state.language === language) return;

    const requestRevision = ++this.revision;
    await this.loadResource(language, 'common');
    if (requestRevision !== this.revision) return;

    const previousLanguage = this.state.language;
    this.commit(language, true);
    await this.persist(language);
    if (previousLanguage !== language) {
      this.events.emit('language:change', { language });
    }
  }

  async loadNamespace(namespace: LocaleNamespace): Promise<LocaleResource> {
    return this.loadResource(this.state.language, namespace);
  }

  t(
    key: string,
    namespace: LocaleNamespace = 'common',
    variables?: TranslationVariables,
  ): string {
    const resource = this.getCachedResource(this.state.language, namespace);
    if (resource === undefined) {
      void this.loadNamespace(namespace);
      return this.missingKey(key, namespace);
    }

    const value = resolvePath(resource, key);
    if (typeof value !== 'string') return this.missingKey(key, namespace);
    return this.interpolate(value, variables);
  }

  tp(
    key: string,
    count: number,
    namespace: LocaleNamespace = 'common',
    variables?: TranslationVariables,
  ): string {
    const resource = this.getCachedResource(this.state.language, namespace);
    if (resource === undefined) {
      void this.loadNamespace(namespace);
      return this.missingKey(key, namespace);
    }

    const pluralForms = asRecord(resolvePath(resource, key));
    if (pluralForms === null) return this.missingKey(key, namespace);

    const category = new Intl.PluralRules(this.state.language).select(count);
    const template = pluralForms[category] ?? pluralForms.other;
    if (typeof template !== 'string') return this.missingKey(key, namespace);

    return this.interpolate(template, { ...variables, count });
  }

  formatNumber(value: number, options?: Intl.NumberFormatOptions, useArabicIndicDigits = true): string {
    const locale = this.state.language === 'ar' && !useArabicIndicDigits
      ? 'ar-u-nu-latn'
      : this.state.language;
    return new Intl.NumberFormat(locale, options).format(value);
  }

  formatDate(value: Date | number, options?: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(this.state.language, options).format(value);
  }

  private async hydrate(
    fallbackLanguage: LocaleLanguage | undefined,
    startingRevision: number,
  ): Promise<LocalizationState> {
    let storedLanguage: unknown = null;

    try {
      storedLanguage = await this.storage.get<unknown>(this.storageKey);
    } catch (error) {
      this.reportError(error);
    }

    const selectedLanguage = isLocaleLanguage(storedLanguage)
      ? storedLanguage
      : isLocaleLanguage(fallbackLanguage)
        ? fallbackLanguage
        : this.defaultLanguage;

    await this.loadResource(selectedLanguage, 'common');

    if (this.revision !== startingRevision) return this.state;

    this.commit(selectedLanguage, true);

    if (storedLanguage === null && fallbackLanguage !== undefined && isLocaleLanguage(fallbackLanguage)) {
      await this.persist(selectedLanguage);
    }

    return this.state;
  }

  private async loadResource(
    language: LocaleLanguage,
    namespace: LocaleNamespace,
  ): Promise<LocaleResource> {
    const cached = this.getCachedResource(language, namespace);
    if (cached !== undefined) return cached;

    const cacheKey = language + ':' + namespace;
    const pending = this.pendingLoads.get(cacheKey);
    if (pending !== undefined) return pending;

    const task = this.loadWithFallback(language, namespace).finally(() => {
      this.pendingLoads.delete(cacheKey);
    });
    this.pendingLoads.set(cacheKey, task);
    return task;
  }

  private async loadWithFallback(
    language: LocaleLanguage,
    namespace: LocaleNamespace,
  ): Promise<LocaleResource> {
    try {
      const resource = await this.loader(language, namespace);
      this.cacheResource(language, namespace, resource);
      return resource;
    } catch (error) {
      this.reportError(error);

      if (language !== 'en') {
        try {
          const fallback = await this.loader('en', namespace);
          this.cacheResource(language, namespace, fallback);
          return fallback;
        } catch (fallbackError) {
          this.reportError(fallbackError);
        }
      }

      const emptyResource: LocaleResource = {};
      this.cacheResource(language, namespace, emptyResource);
      return emptyResource;
    }
  }

  private getCachedResource(
    language: LocaleLanguage,
    namespace: LocaleNamespace,
  ): LocaleResource | undefined {
    return this.resources.get(language)?.get(namespace);
  }

  private cacheResource(
    language: LocaleLanguage,
    namespace: LocaleNamespace,
    resource: LocaleResource,
  ): void {
    let namespaces = this.resources.get(language);
    if (namespaces === undefined) {
      namespaces = new Map<LocaleNamespace, LocaleResource>();
      this.resources.set(language, namespaces);
    }
    namespaces.set(namespace, resource);
  }

  private interpolate(template: string, variables?: TranslationVariables): string {
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (placeholder, name: string) => {
      const value = variables?.[name];
      if (value === undefined) return placeholder;
      if (value instanceof Date) return this.formatDate(value);
      if (typeof value === 'number') return this.formatNumber(value);
      return value;
    });
  }

  private missingKey(key: string, namespace: LocaleNamespace): string {
    const id = namespace + ':' + key;
    if (this.devMode && !this.warnedMissingKeys.has(id)) {
      this.warnedMissingKeys.add(id);
      this.onMissingTranslation('[FABLE i18n] Missing translation: ' + id);
    }
    return key;
  }

  private commit(language: LocaleLanguage, initialized: boolean): void {
    const changed = this.state.language !== language
      || this.state.direction !== directionFor(language)
      || this.state.initialized !== initialized;
    if (!changed) return;

    this.state = {
      language,
      direction: directionFor(language),
      initialized,
    };

    for (const listener of [...this.listeners]) {
      try {
        listener(this.state);
      } catch (error) {
        this.reportError(error);
      }
    }
  }

  private async persist(language: LocaleLanguage): Promise<void> {
    const write = this.persistenceQueue.then(async () => {
      await this.storage.set(this.storageKey, language);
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
      // Logging and diagnostics must never block a language change.
    }
  }
}
