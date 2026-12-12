import { describe, expect, it } from 'vitest';
import { FABLE_THEME } from '@/domain/themes';
import type { Language } from '@/domain/types';

const languages: readonly Language[] = ['ar', 'en', 'fr', 'es'];

describe('FABLE fixed visual identity', () => {
  it('uses one permanent Midnight Sapphire identity', () => {
    expect(FABLE_THEME.id).toBe('midnightSapphire');
    expect(FABLE_THEME.name.en).toBe('Midnight Sapphire');
  });

  it('provides a localized identity name in all supported languages', () => {
    for (const language of languages) {
      expect(FABLE_THEME.name[language].trim().length).toBeGreaterThan(0);
    }
  });

  it('matches the approved product palette exactly', () => {
    expect(FABLE_THEME.background).toBe('#1C2D4A');
    expect(FABLE_THEME.surface).toBe('#2B4262');
    expect(FABLE_THEME.panel).toBe('#344F78');
    expect(FABLE_THEME.text).toBe('#F4F5F3');
    expect(FABLE_THEME.accent).toBe('#7ACFC3');
    expect(FABLE_THEME.accent2).toBe('#E5A097');
    expect(FABLE_THEME.muted).toBe('#C1CAD7');
    expect(FABLE_THEME.particle).toBe('#7ACFC3');
    expect(FABLE_THEME.atmosphere).toContain('linear-gradient');
  });
});
