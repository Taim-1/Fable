import { describe, expect, it } from 'vitest';
import { IDENTITY_BANKS, TOPIC_BANKS, WORD_BANKS } from '@/games/content/content-banks';
import type { LocaleLanguage } from '@/types/localization';

const languages: readonly LocaleLanguage[] = ['en', 'ar', 'fr', 'es'];

describe('offline multilingual game content', () => {
  it.each(languages)('%s has a useful word bank with unique entries', language => {
    expect(WORD_BANKS[language].length).toBeGreaterThanOrEqual(220);
    expect(new Set(WORD_BANKS[language]).size).toBe(WORD_BANKS[language].length);
    expect(WORD_BANKS[language].every(value => value.trim().length > 0)).toBe(true);
  });
  it.each(languages)('%s has a local topic bank', language => {
    expect(TOPIC_BANKS[language].length).toBeGreaterThanOrEqual(110);
    expect(new Set(TOPIC_BANKS[language]).size).toBe(TOPIC_BANKS[language].length);
  });
  it.each(languages)('%s has a local identity bank', language => {
    expect(IDENTITY_BANKS[language].length).toBeGreaterThanOrEqual(155);
    expect(new Set(IDENTITY_BANKS[language]).size).toBe(IDENTITY_BANKS[language].length);
  });
});
