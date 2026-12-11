import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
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

function nativeHaptic(cue: HapticCue): Promise<void> {
  switch (cue) {
    case 'success':
    case 'victory':
      return Haptics.notification({ type: NotificationType.Success });
    case 'failure':
      return Haptics.notification({ type: NotificationType.Error });
    case 'elimination':
      return Haptics.notification({ type: NotificationType.Warning });
    case 'confirm':
    case 'reveal':
      return Haptics.impact({ style: ImpactStyle.Medium });
    case 'tap':
    default:
      return Haptics.impact({ style: ImpactStyle.Light });
  }
}

function webHaptic(cue: HapticCue): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate([...PATTERNS[cue]]);
  } catch {
    // Web vibration is best-effort and may be unavailable in the browser.
  }
}

/** Uses native Capacitor haptics on mobile and the Vibration API as a web fallback. */
export function triggerHaptic(enabled: boolean, cue: HapticCue = 'tap'): void {
  if (!enabled) return;
  if (Capacitor.isNativePlatform()) {
    void nativeHaptic(cue).catch(() => webHaptic(cue));
    return;
  }
  webHaptic(cue);
}

export function getWebHapticPattern(cue: HapticCue): readonly number[] {
  return PATTERNS[cue];
}
