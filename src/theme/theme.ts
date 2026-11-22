import type { CSSProperties } from 'react';

export interface ThemeColors {
  readonly background: string;
  readonly surface: string;
  readonly surfaceRaised: string;
  readonly glass: string;
  readonly glassStrong: string;
  readonly line: string;
  readonly text: string;
  readonly muted: string;
  readonly accent: string;
  readonly accentSecondary: string;
  readonly accentSoft: string;
  readonly glow: string;
  readonly buttonText: string;
}

export interface ThemeDefinition {
  readonly id: string;
  readonly name: string;
  readonly mood: string;
  readonly colors: ThemeColors;
}

export const THEMES = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian',
    mood: 'Quiet luxury',
    colors: {
      background: '#090810', surface: '#151320', surfaceRaised: '#201d2c',
      glass: 'rgb(27 24 39 / 62%)', glassStrong: 'rgb(24 21 35 / 88%)',
      line: 'rgb(255 255 255 / 10%)', text: '#f7f3ff', muted: '#a9a2b8',
      accent: '#b99aff', accentSecondary: '#e4c8a4', accentSoft: 'rgb(185 154 255 / 15%)',
      glow: 'rgb(151 103 235 / 25%)', buttonText: '#171020',
    },
  },
  amethyst: {
    id: 'amethyst', name: 'Amethyst', mood: 'Soft and expressive',
    colors: {
      background: '#10091a', surface: '#21142f', surfaceRaised: '#302044',
      glass: 'rgb(48 30 67 / 63%)', glassStrong: 'rgb(32 20 46 / 90%)',
      line: 'rgb(225 196 255 / 13%)', text: '#fbf5ff', muted: '#c1a9d4',
      accent: '#d0a5ff', accentSecondary: '#f0c8d8', accentSoft: 'rgb(208 165 255 / 16%)',
      glow: 'rgb(180 112 255 / 27%)', buttonText: '#21102f',
    },
  },
  ocean: {
    id: 'ocean', name: 'Deep Ocean', mood: 'Cool and focused',
    colors: {
      background: '#06121b', surface: '#102331', surfaceRaised: '#173447',
      glass: 'rgb(19 49 67 / 63%)', glassStrong: 'rgb(12 34 48 / 90%)',
      line: 'rgb(169 224 245 / 13%)', text: '#effaff', muted: '#9bb9c8',
      accent: '#8bdcff', accentSecondary: '#8ed9c5', accentSoft: 'rgb(139 220 255 / 15%)',
      glow: 'rgb(58 174 220 / 25%)', buttonText: '#071722',
    },
  },
  emerald: {
    id: 'emerald', name: 'Evergreen', mood: 'Grounded and calm',
    colors: {
      background: '#08130f', surface: '#14251d', surfaceRaised: '#1d3529',
      glass: 'rgb(25 54 41 / 62%)', glassStrong: 'rgb(16 38 28 / 90%)',
      line: 'rgb(187 236 205 / 12%)', text: '#f0fff5', muted: '#a5c2af',
      accent: '#9de2b5', accentSecondary: '#e2c98e', accentSoft: 'rgb(157 226 181 / 15%)',
      glow: 'rgb(88 194 131 / 23%)', buttonText: '#0c2115',
    },
  },
  rose: {
    id: 'rose', name: 'Rose Quartz', mood: 'Warm and gentle',
    colors: {
      background: '#190d14', surface: '#2a1722', surfaceRaised: '#3b2230',
      glass: 'rgb(62 34 49 / 60%)', glassStrong: 'rgb(39 21 31 / 90%)',
      line: 'rgb(255 213 229 / 13%)', text: '#fff5f8', muted: '#d0aebb',
      accent: '#ffb5cd', accentSecondary: '#f2d29f', accentSoft: 'rgb(255 181 205 / 15%)',
      glow: 'rgb(245 124 169 / 23%)', buttonText: '#2a101d',
    },
  },
  ember: {
    id: 'ember', name: 'Ember', mood: 'Bold and lively',
    colors: {
      background: '#180d0a', surface: '#2a1914', surfaceRaised: '#3b251d',
      glass: 'rgb(63 36 26 / 61%)', glassStrong: 'rgb(40 23 17 / 91%)',
      line: 'rgb(255 218 183 / 13%)', text: '#fff8f0', muted: '#d1b29d',
      accent: '#ffbd82', accentSecondary: '#f0d18a', accentSoft: 'rgb(255 189 130 / 15%)',
      glow: 'rgb(244 125 64 / 24%)', buttonText: '#2c160d',
    },
  },
  arctic: {
    id: 'arctic', name: 'Arctic', mood: 'Bright and crisp',
    colors: {
      background: '#0a1218', surface: '#17252e', surfaceRaised: '#223641',
      glass: 'rgb(34 54 66 / 63%)', glassStrong: 'rgb(20 36 46 / 91%)',
      line: 'rgb(217 241 255 / 15%)', text: '#f5fbff', muted: '#afc1cc',
      accent: '#c0e9ff', accentSecondary: '#b5dfd2', accentSoft: 'rgb(192 233 255 / 15%)',
      glow: 'rgb(121 196 232 / 22%)', buttonText: '#132630',
    },
  },
  graphite: {
    id: 'graphite', name: 'Graphite', mood: 'Minimal and precise',
    colors: {
      background: '#0d0e10', surface: '#1a1b1e', surfaceRaised: '#27292d',
      glass: 'rgb(39 41 45 / 68%)', glassStrong: 'rgb(26 27 30 / 92%)',
      line: 'rgb(255 255 255 / 10%)', text: '#f5f5f4', muted: '#a7aaae',
      accent: '#d3d5dc', accentSecondary: '#b6a8c9', accentSoft: 'rgb(211 213 220 / 13%)',
      glow: 'rgb(170 180 196 / 17%)', buttonText: '#17181a',
    },
  },
  solar: {
    id: 'solar', name: 'Solar', mood: 'Golden hour',
    colors: {
      background: '#171108', surface: '#292011', surfaceRaised: '#3a2e17',
      glass: 'rgb(61 46 22 / 63%)', glassStrong: 'rgb(39 30 13 / 91%)',
      line: 'rgb(255 235 190 / 14%)', text: '#fff9e9', muted: '#cbbd99',
      accent: '#f4d27f', accentSecondary: '#efb68d', accentSoft: 'rgb(244 210 127 / 16%)',
      glow: 'rgb(231 177 77 / 23%)', buttonText: '#281d09',
    },
  },
  aurora: {
    id: 'aurora', name: 'Aurora', mood: 'Fresh and unexpected',
    colors: {
      background: '#09131a', surface: '#14232b', surfaceRaised: '#1f343b',
      glass: 'rgb(25 51 57 / 64%)', glassStrong: 'rgb(16 37 43 / 91%)',
      line: 'rgb(196 246 236 / 13%)', text: '#f1fffc', muted: '#a9c9c2',
      accent: '#8de3d2', accentSecondary: '#c9a8ff', accentSoft: 'rgb(141 227 210 / 15%)',
      glow: 'rgb(78 204 178 / 23%)', buttonText: '#09221e',
    },
  },
} as const satisfies Record<string, ThemeDefinition>;

export type ThemeId = keyof typeof THEMES;

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(THEMES, value);
}

export function getTheme(value: string): ThemeDefinition {
  return isThemeId(value) ? THEMES[value] : THEMES.obsidian;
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
    '--accent': theme.colors.accent,
    '--accent-secondary': theme.colors.accentSecondary,
    '--accent-soft': theme.colors.accentSoft,
    '--glow': theme.colors.glow,
    '--button-text': theme.colors.buttonText,
  };
}
