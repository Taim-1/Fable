import { describe, expect, it } from 'vitest';
import { isPerformanceDiagnosticsEnabled } from '@/core/performance-metrics';

describe('opt-in performance diagnostics', () => {
  it('is disabled by default', () => {
    expect(isPerformanceDiagnosticsEnabled('', null)).toBe(false);
  });

  it('can be enabled through an explicit query flag', () => {
    expect(isPerformanceDiagnosticsEnabled('?fablePerf=1', null)).toBe(true);
    expect(isPerformanceDiagnosticsEnabled('?fablePerf=0', null)).toBe(false);
  });

  it('can be enabled through a local diagnostic flag', () => {
    expect(isPerformanceDiagnosticsEnabled('', '1')).toBe(true);
  });
});
