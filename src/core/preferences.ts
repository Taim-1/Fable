import type { Language, OrientationMode, Preferences, ThemeId } from '@/domain/types';

const languages: readonly Language[] = ['ar', 'en', 'fr', 'es'];
const orientations: readonly OrientationMode[] = ['portrait', 'landscape', 'auto'];
const themes: readonly ThemeId[] = [
  'aurora', 'midnight', 'royal', 'ocean', 'crimson',
  'emerald', 'rose', 'cyber', 'sunset', 'ice',
];

/**
 * Treat browser storage as untrusted input: old app versions, manual edits,
 * or partial writes must never crash the settings or localization screens.
 */
export function normalizePreferences(value: unknown, fallback: Preferences): Preferences {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return fallback;

  const candidate = value as Record<string, unknown>;
  return {
    language: languages.includes(candidate.language as Language) ? candidate.language as Language : fallback.language,
    theme: themes.includes(candidate.theme as ThemeId) ? candidate.theme as ThemeId : fallback.theme,
    orientation: orientations.includes(candidate.orientation as OrientationMode) ? candidate.orientation as OrientationMode : fallback.orientation,
    sound: typeof candidate.sound === 'boolean' ? candidate.sound : fallback.sound,
    reducedMotion: typeof candidate.reducedMotion === 'boolean' ? candidate.reducedMotion : fallback.reducedMotion,
  };
}
