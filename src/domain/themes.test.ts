import { describe, expect, it } from 'vitest';
import { FABLE_THEME } from '@/domain/themes';
import type { Language } from '@/domain/types';

const languages: readonly Language[] = ['ar', 'en', 'fr', 'es'];

describe('FABLE fixed visual identity', () => {
  it('uses one permanent cinematic FABLE identity', () => {
    expect(FABLE_THEME.id).toBe('nightverse');
    expect(FABLE_THEME.name.en).toBe('FABLE');
    expect(FABLE_THEME.name.ar).toBe('أجواء FABLE');
  });

  it('provides a localized identity name in all supported languages', () => {
    for (const language of languages) {
      expect(FABLE_THEME.name[language].trim().length).toBeGreaterThan(0);
    }
  });

  it('uses the approved deep-night palette and readable surfaces', () => {
    expect(FABLE_THEME.background).toBe('#080F22');
    expect(FABLE_THEME.surface).toBe('#121F3D');
    expect(FABLE_THEME.panel).toBe('#1C2C50');
    expect(FABLE_THEME.accent).toBe('#8EA4FF');
    expect(FABLE_THEME.accent2).toBe('#C99DFF');
    expect(FABLE_THEME.text).toBe('#F4F5FF');
    expect(FABLE_THEME.muted).toBe('#B8C4E8');
    expect(FABLE_THEME.atmosphere).toContain('linear-gradient');
  });
});
