import { describe, expect, it } from 'vitest';
import { createCountdownDeadline, getCountdownRemaining } from './countdown';

describe('countdown clock', () => {
  it('creates a deadline from seconds without mutating the duration', () => {
    expect(createCountdownDeadline(60, 1_000)).toBe(61_000);
  });

  it('rounds remaining time up so a visible second is not skipped', () => {
    expect(getCountdownRemaining(61_000, 1_000)).toBe(60);
    expect(getCountdownRemaining(61_000, 1_001)).toBe(60);
    expect(getCountdownRemaining(61_000, 2_001)).toBe(59);
  });

  it('keeps consuming time while the app is in the background', () => {
    const deadline = createCountdownDeadline(45, 1_000);
    expect(getCountdownRemaining(deadline, 18_000)).toBe(28);
  });

  it('never returns negative time after expiry', () => {
    expect(getCountdownRemaining(10_000, 10_001)).toBe(0);
  });

  it('handles invalid values and negative durations safely', () => {
    expect(createCountdownDeadline(-5, 1_000)).toBe(1_000);
    expect(createCountdownDeadline(Number.NaN, 1_000)).toBe(1_000);
    expect(getCountdownRemaining(Number.NaN, 1_000)).toBe(0);
    expect(getCountdownRemaining(1_000, Number.NaN)).toBe(0);
  });
});
