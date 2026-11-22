import { describe, expect, it } from 'vitest';
import { getTheme, getThemeStyle, isThemeId, THEME_IDS, THEMES } from './theme';

describe('theme catalog', () => {
  it('provides ten distinct themes', () => {
    expect(THEME_IDS).toHaveLength(10);
    expect(new Set(THEME_IDS).size).toBe(10);
  });

  it('returns a safe default for an unknown theme', () => {
    expect(getTheme('not-a-theme')).toBe(THEMES.obsidian);
  });

  it('validates theme ids without accepting inherited object keys', () => {
    expect(isThemeId('ocean')).toBe(true);
    expect(isThemeId('toString')).toBe(false);
    expect(isThemeId(null)).toBe(false);
  });

  it('converts theme tokens to CSS custom properties', () => {
    const style = getThemeStyle(THEMES.amethyst);
    expect(style['--bg']).toBe(THEMES.amethyst.colors.background);
    expect(style['--accent']).toBe(THEMES.amethyst.colors.accent);
  });
});
