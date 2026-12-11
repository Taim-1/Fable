import { describe, expect, it } from 'vitest';
import { getWebHapticPattern } from '@/core/haptics';
import type { HapticCue } from '@/core/sound';

describe('shared haptic feedback patterns', () => {
  const cues: readonly HapticCue[] = ['tap', 'confirm', 'reveal', 'success', 'failure', 'elimination', 'victory'];

  it('defines a bounded, non-empty pattern for every haptic event', () => {
    for (const cue of cues) {
      const pattern = getWebHapticPattern(cue);
      expect(pattern.length).toBeGreaterThan(0);
      expect(pattern.every(duration => duration > 0 && duration <= 100)).toBe(true);
    }
  });

  it('keeps quick UI taps subtle and reserves longer feedback for major events', () => {
    expect(getWebHapticPattern('tap')).toEqual([8]);
    expect(getWebHapticPattern('victory').length).toBeGreaterThan(getWebHapticPattern('tap').length);
    expect(getWebHapticPattern('failure')).not.toEqual(getWebHapticPattern('success'));
  });
});
