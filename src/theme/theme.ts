import type { CSSProperties } from 'react';

export interface ThemeColors {
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly background: string;
  readonly surface: string;
  readonly surfaceRaised: string;
  readonly glass: string;
  readonly glassStrong: string;
  readonly line: string;
  readonly text: string;
  readonly muted: string;
  readonly accentSoft: string;
  readonly glow: string;
  readonly buttonText: string;
}

export interface ThemeNames {
  readonly en: string;
  readonly ar: string;
  readonly fr: string;
  readonly es: string;
}

export interface ThemeDefinition {
  readonly id: string;
  readonly names: ThemeNames;
  readonly colors: ThemeColors;
}

export const THEMES = {
  darkNeon: {
    id: 'darkNeon',
    names: { en: 'Dark Neon', ar: 'النيون الداكن', fr: 'Néon sombre', es: 'Neón oscuro' },
    colors: {
      primary: '#FF00E4', secondary: '#00F0FF', accent: '#FFEA00',
      background: '#050505', surface: '#121212', surfaceRaised: '#202020',
      glass: 'rgb(24 24 24 / 68%)', glassStrong: 'rgb(15 15 15 / 92%)',
      line: 'rgb(255 255 255 / 12%)', text: '#FFFFFF', muted: '#B3B3B3',
      accentSoft: 'rgb(255 0 228 / 15%)', glow: 'rgb(255 0 228 / 25%)', buttonText: '#090909',
    },
  },
  purpleGalaxy: {
    id: 'purpleGalaxy',
    names: { en: 'Purple Galaxy', ar: 'المجرة البنفسجية', fr: 'Galaxie violette', es: 'Galaxia púrpura' },
    colors: {
      primary: '#9D4EDD', secondary: '#240046', accent: '#FF61D2',
      background: '#10002B', surface: '#1B0338', surfaceRaised: '#2A1150',
      glass: 'rgb(38 15 65 / 66%)', glassStrong: 'rgb(25 5 52 / 92%)',
      line: 'rgb(225 196 255 / 13%)', text: '#FBF5FF', muted: '#B9A4CC',
      accentSoft: 'rgb(157 78 221 / 17%)', glow: 'rgb(157 78 221 / 27%)', buttonText: '#FFFFFF',
    },
  },
  midnight: {
    id: 'midnight',
    names: { en: 'Midnight', ar: 'منتصف الليل', fr: 'Minuit', es: 'Medianoche' },
    colors: {
      primary: '#4361EE', secondary: '#1B1F5E', accent: '#8EA2FF',
      background: '#060818', surface: '#0E1230', surfaceRaised: '#19204A',
      glass: 'rgb(20 27 66 / 67%)', glassStrong: 'rgb(10 15 43 / 92%)',
      line: 'rgb(190 201 255 / 14%)', text: '#F4F6FF', muted: '#A6B0D5',
      accentSoft: 'rgb(67 97 238 / 16%)', glow: 'rgb(67 97 238 / 25%)', buttonText: '#FFFFFF',
    },
  },
  royalGold: {
    id: 'royalGold',
    names: { en: 'Royal Gold', ar: 'الذهب الملكي', fr: 'Or royal', es: 'Oro real' },
    colors: {
      primary: '#D4AF37', secondary: '#4A0E0E', accent: '#F4E5C2',
      background: '#16130D', surface: '#241E0F', surfaceRaised: '#352B16',
      glass: 'rgb(50 39 19 / 66%)', glassStrong: 'rgb(31 25 12 / 92%)',
      line: 'rgb(244 229 194 / 14%)', text: '#FFF9EA', muted: '#C9B98E',
      accentSoft: 'rgb(212 175 55 / 16%)', glow: 'rgb(212 175 55 / 23%)', buttonText: '#211805',
    },
  },
  oceanBlue: {
    id: 'oceanBlue',
    names: { en: 'Ocean Blue', ar: 'أزرق المحيط', fr: 'Bleu océan', es: 'Azul océano' },
    colors: {
      primary: '#0096C7', secondary: '#023047', accent: '#90E0EF',
      background: '#011627', surface: '#012A3D', surfaceRaised: '#06415A',
      glass: 'rgb(4 53 74 / 68%)', glassStrong: 'rgb(2 35 54 / 93%)',
      line: 'rgb(176 235 250 / 14%)', text: '#F0FCFF', muted: '#9CC6D4',
      accentSoft: 'rgb(0 150 199 / 17%)', glow: 'rgb(0 150 199 / 25%)', buttonText: '#FFFFFF',
    },
  },
  crimsonBlood: {
    id: 'crimsonBlood',
    names: { en: 'Crimson Blood', ar: 'دم قرمزي', fr: 'Sang cramoisi', es: 'Sangre carmesí' },
    colors: {
      primary: '#C1121F', secondary: '#370617', accent: '#FF6B6B',
      background: '#0D0000', surface: '#1A0508', surfaceRaised: '#2D0A11',
      glass: 'rgb(48 7 15 / 67%)', glassStrong: 'rgb(23 3 8 / 93%)',
      line: 'rgb(255 190 190 / 13%)', text: '#FFF4F4', muted: '#C9A3A5',
      accentSoft: 'rgb(193 18 31 / 17%)', glow: 'rgb(193 18 31 / 26%)', buttonText: '#FFFFFF',
    },
  },
  emeraldForest: {
    id: 'emeraldForest',
    names: { en: 'Emerald Forest', ar: 'غابة الزمرد', fr: 'Forêt émeraude', es: 'Bosque esmeralda' },
    colors: {
      primary: '#2D6A4F', secondary: '#081C15', accent: '#74C69D',
      background: '#071510', surface: '#10241C', surfaceRaised: '#1B392B',
      glass: 'rgb(23 57 42 / 67%)', glassStrong: 'rgb(10 31 22 / 93%)',
      line: 'rgb(180 235 202 / 13%)', text: '#F1FFF6', muted: '#A4C4B0',
      accentSoft: 'rgb(45 106 79 / 18%)', glow: 'rgb(45 106 79 / 25%)', buttonText: '#FFFFFF',
    },
  },
  cyberpunk: {
    id: 'cyberpunk',
    names: { en: 'Cyberpunk', ar: 'سايبربانك', fr: 'Cyberpunk', es: 'Cyberpunk' },
    colors: {
      primary: '#FCEE0C', secondary: '#00F0FF', accent: '#FF003C',
      background: '#0D0D0D', surface: '#1A1A1A', surfaceRaised: '#282828',
      glass: 'rgb(34 34 34 / 69%)', glassStrong: 'rgb(16 16 16 / 93%)',
      line: 'rgb(255 255 255 / 13%)', text: '#FFFFFF', muted: '#B6B6B6',
      accentSoft: 'rgb(252 238 12 / 14%)', glow: 'rgb(252 238 12 / 22%)', buttonText: '#151515',
    },
  },
  sunset: {
    id: 'sunset',
    names: { en: 'Sunset', ar: 'الغروب', fr: 'Coucher de soleil', es: 'Atardecer' },
    colors: {
      primary: '#FF6B35', secondary: '#7A1E48', accent: '#FFBA08',
      background: '#1A0E12', surface: '#2B1620', surfaceRaised: '#402333',
      glass: 'rgb(64 31 47 / 68%)', glassStrong: 'rgb(37 17 27 / 93%)',
      line: 'rgb(255 215 180 / 14%)', text: '#FFF7F1', muted: '#D1AFA7',
      accentSoft: 'rgb(255 107 53 / 16%)', glow: 'rgb(255 107 53 / 25%)', buttonText: '#24100B',
    },
  },
  iceCrystal: {
    id: 'iceCrystal',
    names: { en: 'Ice Crystal', ar: 'بلّور الجليد', fr: 'Cristal de glace', es: 'Cristal de hielo' },
    colors: {
      primary: '#48CAE4', secondary: '#023E8A', accent: '#CAF0F8',
      background: '#0A1929', surface: '#14283D', surfaceRaised: '#203B55',
      glass: 'rgb(24 54 78 / 67%)', glassStrong: 'rgb(12 32 52 / 93%)',
      line: 'rgb(202 240 248 / 15%)', text: '#F3FCFF', muted: '#A9C7D8',
      accentSoft: 'rgb(72 202 228 / 16%)', glow: 'rgb(72 202 228 / 24%)', buttonText: '#082333',
    },
  },
} as const satisfies Record<string, ThemeDefinition>;

export type ThemeId = keyof typeof THEMES;

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];
export const DEFAULT_THEME_ID: ThemeId = 'purpleGalaxy';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(THEMES, value);
}

export function getTheme(value: string): ThemeDefinition {
  return isThemeId(value) ? THEMES[value] : THEMES[DEFAULT_THEME_ID];
}

export type ThemeStyle = CSSProperties & {
  readonly '--bg': string;
  readonly '--surface': string;
  readonly '--surface-raised': string;
  readonly '--glass': string;
  readonly '--glass-strong': string;
  readonly '--line': string;
  readonly '--text': string;
  readonly '--muted': string;
  readonly '--primary': string;
  readonly '--secondary': string;
  readonly '--accent': string;
  readonly '--accent-secondary': string;
  readonly '--accent-soft': string;
  readonly '--glow': string;
  readonly '--button-text': string;
};

export function getThemeStyle(theme: ThemeDefinition): ThemeStyle {
  return {
    '--bg': theme.colors.background,
    '--surface': theme.colors.surface,
    '--surface-raised': theme.colors.surfaceRaised,
    '--glass': theme.colors.glass,
    '--glass-strong': theme.colors.glassStrong,
    '--line': theme.colors.line,
    '--text': theme.colors.text,
    '--muted': theme.colors.muted,
    '--primary': theme.colors.primary,
    '--secondary': theme.colors.secondary,
    '--accent': theme.colors.accent,
    '--accent-secondary': theme.colors.secondary,
    '--accent-soft': theme.colors.accentSoft,
    '--glow': theme.colors.glow,
    '--button-text': theme.colors.buttonText,
  };
}
