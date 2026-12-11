import type { Language, OrientationMode, PerformanceMode, Preferences } from '@/domain/types';
import { DEFAULT_THEME, isThemeId } from '@/domain/themes';

const languages: readonly Language[] = ['ar', 'en', 'fr', 'es'];
const orientations: readonly OrientationMode[] = ['portrait', 'landscape', 'auto'];
const performanceModes: readonly PerformanceMode[] = ['automatic', 'balanced', 'battery-saver', 'safe-mode'];

function normalizeVolume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : fallback;
}

/**
 * Treat browser storage as untrusted input. Upgrade legacy preferences in place
 * without discarding valid language, orientation, or accessibility choices.
 */
export function normalizePreferences(value: unknown, fallback: Preferences): Preferences {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return fallback;

  const candidate = value as Record<string, unknown>;
  return {
    language: languages.includes(candidate.language as Language) ? candidate.language as Language : fallback.language,
    theme: isThemeId(candidate.theme) ? candidate.theme : (candidate.theme === 'aurora' ? fallback.theme : fallback.theme),
    orientation: orientations.includes(candidate.orientation as OrientationMode) ? candidate.orientation as OrientationMode : fallback.orientation,
    performanceMode: performanceModes.includes(candidate.performanceMode as PerformanceMode)
      ? candidate.performanceMode as PerformanceMode
      : fallback.performanceMode,
    sound: typeof candidate.sound === 'boolean' ? candidate.sound : fallback.sound,
    haptics: typeof candidate.haptics === 'boolean' ? candidate.haptics : fallback.haptics,
    masterVolume: normalizeVolume(candidate.masterVolume, fallback.masterVolume),
    musicVolume: normalizeVolume(candidate.musicVolume, fallback.musicVolume),
    effectsVolume: normalizeVolume(candidate.effectsVolume, fallback.effectsVolume),
    reducedMotion: typeof candidate.reducedMotion === 'boolean' ? candidate.reducedMotion : fallback.reducedMotion,
  };
}
