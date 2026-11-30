import { describe, expect, it } from 'vitest';
import type { Preferences } from '@/domain/types';
import { normalizePreferences } from '@/core/preferences';

const defaults: Preferences = {
  language: 'ar',
  theme: 'aurora',
  orientation: 'auto',
  sound: true,
  reducedMotion: false,
};

describe('normalizePreferences', () => {
  it('keeps a complete valid preference object', () => {
    const value: Preferences = { language: 'fr', theme: 'ice', orientation: 'landscape', sound: false, reducedMotion: true };
    expect(normalizePreferences(value, defaults)).toEqual(value);
  });

  it('falls back safely when storage contains malformed data', () => {
    expect(normalizePreferences(null, defaults)).toEqual(defaults);
    expect(normalizePreferences([], defaults)).toEqual(defaults);
    expect(normalizePreferences('not-json-shaped-data', defaults)).toEqual(defaults);
  });

  it('repairs unknown language and theme values without discarding valid toggles', () => {
    expect(normalizePreferences({
      language: 'de', theme: 'purple-palace', orientation: 'auto', sound: false, reducedMotion: true,
    }, defaults)).toEqual({
      language: 'ar', theme: 'aurora', orientation: 'auto', sound: false, reducedMotion: true,
    });
  });

  it('repairs invalid individual fields independently', () => {
    expect(normalizePreferences({
      language: 'en', theme: 'midnight', orientation: 'diagonal', sound: 'off', reducedMotion: 0,
    }, defaults)).toEqual({
      language: 'en', theme: 'midnight', orientation: 'auto', sound: true, reducedMotion: false,
    });
  });
});

describe('orientation preference migration', () => {
  it.each(['portrait', 'landscape', 'auto'] as const)('accepts %s orientation', orientation => {
    expect(normalizePreferences({ ...defaults, orientation }, defaults).orientation).toBe(orientation);
  });

  it('falls back safely for invalid or missing orientation values', () => {
    expect(normalizePreferences({ ...defaults, orientation: 'sideways' }, defaults).orientation).toBe('auto');
    expect(normalizePreferences({ language: 'ar' }, defaults).orientation).toBe('auto');
  });
});
