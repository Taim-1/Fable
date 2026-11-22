import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '@/engine/event-bus/event-bus';
import { loadLocaleNamespace } from '@/locales/loader';
import { LocalStorageService } from '@/services/storage/storage-service';
import type { LocaleLanguage, LocaleNamespace, LocaleResource } from '@/types/localization';
import { LocalizationEngine } from './localization-engine';

const STORAGE_KEY = 'fb_settings:language';

describe('LocalizationEngine', () => {
  let storage: LocalStorageService;
  let events: EventBus;

  beforeEach(() => {
    storage = new LocalStorageService(null);
    events = new EventBus();
  });

  it('starts in English and applies left-to-right direction', async () => {
    const engine = new LocalizationEngine({ storage, events });
    await engine.initialize();

    expect(engine.getSnapshot()).toEqual({
      language: 'en',
      direction: 'ltr',
      initialized: true,
    });
    expect(engine.t('home.kicker')).toBe('The table is yours');
  });

  it('hydrates a saved language and restores right-to-left direction', async () => {
    await storage.set(STORAGE_KEY, 'ar');
    const engine = new LocalizationEngine({ storage, events });

    await engine.initialize();

    expect(engine.getSnapshot().language).toBe('ar');
    expect(engine.getSnapshot().direction).toBe('rtl');
    expect(engine.t('home.kicker')).toBe('الطاولة إلكم');
  });

  it('uses all six Arabic plural categories', async () => {
    const engine = new LocalizationEngine({ storage, events });
    await engine.initialize('ar');

    expect(engine.tp('players', 0)).toBe('لا يوجد لاعبون');
    expect(engine.tp('players', 1)).toBe('لاعب واحد');
    expect(engine.tp('players', 2)).toBe('لاعبان');
    expect(engine.tp('players', 3)).toBe('٣ لاعبين');
    expect(engine.tp('players', 11)).toBe('١١ لاعباً');
    expect(engine.tp('players', 100)).toBe('١٠٠ لاعب');
  });

  it('treats zero and one as singular in French', async () => {
    const engine = new LocalizationEngine({ storage, events });
    await engine.initialize('fr');

    expect(engine.tp('players', 0)).toBe('0 joueur');
    expect(engine.tp('players', 1)).toBe('1 joueur');
    expect(engine.tp('players', 2)).toBe('2 joueurs');
  });

  it('uses the one category only for count one in Spanish and English', async () => {
    const engine = new LocalizationEngine({ storage, events });
    await engine.initialize('es');

    expect(engine.tp('players', 1)).toBe('1 jugador');
    expect(engine.tp('players', 0)).toBe('0 jugadores');
    expect(engine.tp('players', 2)).toBe('2 jugadores');

    await engine.setLanguage('en');
    expect(engine.tp('players', 1)).toBe('1 player');
    expect(engine.tp('players', 2)).toBe('2 players');
  });

  it('loads game namespaces only when requested', async () => {
    const loaded: string[] = [];
    const loader = async (language: LocaleLanguage, namespace: LocaleNamespace): Promise<LocaleResource> => {
      loaded.push(language + ':' + namespace);
      return loadLocaleNamespace(language, namespace);
    };
    const engine = new LocalizationEngine({ storage, events, loader });
    await engine.initialize('en');

    expect(loaded).toEqual(['en:common']);
    await engine.loadNamespace('mafia');
    expect(loaded).toEqual(['en:common', 'en:mafia']);
    expect(engine.t('title', 'mafia')).toBe('Mafia');
  });

  it('falls back to English when an individual locale namespace fails', async () => {
    const loader = async (language: LocaleLanguage, namespace: LocaleNamespace): Promise<LocaleResource> => {
      if (language === 'fr') throw new Error('French bundle unavailable');
      return loadLocaleNamespace(language, namespace);
    };
    const errors: unknown[] = [];
    const engine = new LocalizationEngine({ storage, events, loader, onError: (error) => errors.push(error) });
    await engine.initialize('fr');

    expect(engine.getSnapshot().language).toBe('fr');
    expect(engine.getSnapshot().direction).toBe('ltr');
    expect(engine.t('home.kicker')).toBe('The table is yours');
    expect(errors).toHaveLength(1);
  });

  it('returns missing keys and warns once in development', async () => {
    const warning = vi.fn();
    const engine = new LocalizationEngine({
      storage,
      events,
      devMode: true,
      onMissingTranslation: warning,
    });
    await engine.initialize();

    expect(engine.t('missing.key')).toBe('missing.key');
    expect(engine.t('missing.key')).toBe('missing.key');
    expect(warning).toHaveBeenCalledTimes(1);
  });

  it('formats numbers and dates with the active locale', async () => {
    const engine = new LocalizationEngine({ storage, events });
    await engine.initialize('en');

    expect(engine.formatNumber(1234.5)).toBe('1,234.5');
    expect(engine.formatDate(new Date('2024-01-02T12:00:00Z'), { timeZone: 'UTC' })).toContain('2024');

    await engine.setLanguage('ar');
    expect(engine.formatNumber(1234, undefined, false)).toContain('1');
  });

  it('emits a typed event when the language changes', async () => {
    const engine = new LocalizationEngine({ storage, events });
    const listener = vi.fn();
    events.on('language:change', listener);
    await engine.initialize();

    await engine.setLanguage('fr');

    expect(listener).toHaveBeenCalledWith({ language: 'fr' });
  });

  it('continues with a safe language if storage fails', async () => {
    const failingStorage = {
      get: async () => { throw new Error('storage unavailable'); },
      set: async () => { throw new Error('storage unavailable'); },
      remove: async () => undefined,
      clearCategory: async () => undefined,
    };
    const errors: unknown[] = [];
    const engine = new LocalizationEngine({
      storage: failingStorage,
      events,
      onError: (error) => errors.push(error),
    });

    await engine.initialize();
    await engine.setLanguage('es');

    expect(engine.getSnapshot().language).toBe('es');
    expect(errors.length).toBeGreaterThan(0);
  });
});
