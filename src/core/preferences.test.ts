import { describe, expect, it } from 'vitest';
import type { Preferences } from '@/domain/types';
import { normalizePreferences } from '@/core/preferences';

const defaults: Preferences = {
  language: 'ar',
  theme: 'nebula',
  orientation: 'auto',
  performanceMode: 'automatic',
  sound: true,
  haptics: true,
  masterVolume: 0.8,
  musicVolume: 0.24,
  effectsVolume: 0.72,
  reducedMotion: false,
};

describe('normalizePreferences', () => {
  it('keeps a complete valid preference object', () => {
    const value: Preferences = {
      language: 'fr', theme: 'frost', orientation: 'landscape',
      performanceMode: 'balanced', sound: false, haptics: false,
      masterVolume: 0.64, musicVolume: 0.18, effectsVolume: 0.9, reducedMotion: true,
    };
    expect(normalizePreferences(value, defaults)).toEqual(value);
  });

  it('falls back safely when storage contains malformed data', () => {
    expect(normalizePreferences(null, defaults)).toEqual(defaults);
    expect(normalizePreferences([], defaults)).toEqual(defaults);
    expect(normalizePreferences('not-json-shaped-data', defaults)).toEqual(defaults);
  });

  it('migrates the former single-theme preference to the new default', () => {
    const migrated = normalizePreferences({
      language: 'en', theme: 'aurora', orientation: 'portrait',
      sound: true, reducedMotion: false,
    }, defaults);
    expect(migrated.theme).toBe('nebula');
    expect(migrated.language).toBe('en');
    expect(migrated.orientation).toBe('portrait');
    expect(migrated.performanceMode).toBe('automatic');
  });

  it('repairs unknown theme, mode and language values without discarding valid settings', () => {
    expect(normalizePreferences({
      language: 'de', theme: 'purple-palace', orientation: 'auto',
      performanceMode: 'ultra', sound: false, haptics: true,
      masterVolume: 0.4, musicVolume: 0.2, effectsVolume: 0.7, reducedMotion: true,
    }, defaults)).toEqual({
      ...defaults,
      sound: false,
      haptics: true,
      masterVolume: 0.4,
      musicVolume: 0.2,
      effectsVolume: 0.7,
      reducedMotion: true,
    });
  });

  it('clamps volume values and independently repairs malformed fields', () => {
    expect(normalizePreferences({
      ...defaults,
      masterVolume: 3,
      musicVolume: -1,
      effectsVolume: Number.NaN,
      orientation: 'diagonal',
      haptics: 'vibrate',
    }, defaults)).toEqual({
      ...defaults,
      masterVolume: 1,
      musicVolume: 0,
    });
  });

  it.each(['portrait', 'landscape', 'auto'] as const)('accepts %s orientation', orientation => {
    expect(normalizePreferences({ ...defaults, orientation }, defaults).orientation).toBe(orientation);
  });

  it.each(['automatic', 'balanced', 'battery-saver', 'safe-mode'] as const)('accepts %s performance mode', performanceMode => {
    expect(normalizePreferences({ ...defaults, performanceMode }, defaults).performanceMode).toBe(performanceMode);
  });
});
