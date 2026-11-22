import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME_ID, getTheme, getThemeStyle, isThemeId, THEME_IDS, THEMES } from './theme';

describe('theme catalog', () => {
  it('provides the ten specified themes', () => {
    expect(THEME_IDS).toEqual([
      'darkNeon',
      'purpleGalaxy',
      'midnight',
      'royalGold',
      'oceanBlue',
      'crimsonBlood',
      'emeraldForest',
      'cyberpunk',
      'sunset',
      'iceCrystal',
    ]);
  });

  it('uses Purple Galaxy as the default theme', () => {
    expect(DEFAULT_THEME_ID).toBe('purpleGalaxy');
    expect(getTheme('unknown-theme')).toBe(THEMES.purpleGalaxy);
  });

  it('validates theme ids without accepting inherited object keys', () => {
    expect(isThemeId('oceanBlue')).toBe(true);
    expect(isThemeId('toString')).toBe(false);
    expect(isThemeId(null)).toBe(false);
  });

  it('converts palette tokens to CSS custom properties', () => {
    const style = getThemeStyle(THEMES.purpleGalaxy);
    expect(style['--primary']).toBe('#9D4EDD');
    expect(style['--secondary']).toBe('#240046');
    expect(style['--accent']).toBe('#FF61D2');
  });
});
