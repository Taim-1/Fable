import type { HapticCue } from '@/core/sound';

const PATTERNS: Readonly<Record<HapticCue, readonly number[]>> = {
  tap: [8],
  confirm: [12],
  reveal: [10, 34, 18],
  success: [18, 38, 28],
  failure: [35, 45, 35],
  elimination: [28, 55, 42],
  victory: [18, 45, 22, 45, 48],
};

/** Uses the device vibration API when supported; the app remains usable without it. */
export function triggerHaptic(enabled: boolean, cue: HapticCue = 'tap'): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate([...PATTERNS[cue]]);
  } catch {
    // Haptics are optional and platform-dependent.
  }
}
