import { describe, expect, it } from 'vitest';
import { THEMES } from '@/domain/themes';
import type { Language } from '@/domain/types';

const languages: readonly Language[] = ['ar', 'en', 'fr', 'es'];

describe('FABLE theme registry', () => {
  it('contains exactly ten unique themes', () => {
    expect(THEMES).toHaveLength(10);
    expect(new Set(THEMES.map(theme => theme.id)).size).toBe(10);
  });

  it('provides complete localized names and atmospheric tokens for every theme', () => {
    for (const theme of THEMES) {
      for (const language of languages) {
        expect(theme.name[language].trim().length).toBeGreaterThan(0);
      }
      expect(theme.background).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.surface).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.panel).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.atmosphere).toContain('gradient');
      expect(theme.particle).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('gives every theme its own accent and particle color', () => {
    expect(new Set(THEMES.map(theme => theme.accent)).size).toBe(10);
    expect(new Set(THEMES.map(theme => theme.particle)).size).toBe(10);
  });
});
