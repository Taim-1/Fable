/** Monotonic countdown math kept separate so pause/resume behavior is testable. */
export function createCountdownDeadline(durationSeconds: number, nowMs: number): number {
  const safeDuration = Number.isFinite(durationSeconds) ? Math.max(0, durationSeconds) : 0;
  const safeNow = Number.isFinite(nowMs) ? nowMs : 0;
  return safeNow + safeDuration * 1_000;
}

/** Return whole seconds remaining, rounding up so a visible second is never skipped. */
export function getCountdownRemaining(deadlineMs: number, nowMs: number): number {
  if (!Number.isFinite(deadlineMs) || !Number.isFinite(nowMs)) return 0;
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1_000));
}
