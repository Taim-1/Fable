import { describe, expect, it } from 'vitest';
import { resolvePerformanceProfile, type DeviceProfile } from '@/core/device-profile';

const strongDevice: DeviceProfile = {
  webglSupported: true,
  width: 1440,
  height: 900,
  dpr: 2,
  memoryGb: 8,
  cores: 8,
  reducedMotion: false,
  coarsePointer: false,
};

describe('performance profiles', () => {
  it('uses the WebGL renderer by default on a capable device', () => {
    const profile = resolvePerformanceProfile('automatic', strongDevice);
    expect(profile.renderer).toBe('webgl');
    expect(profile.particleCount).toBeGreaterThan(100);
  });

  it('keeps WebGL in balanced and battery-saver modes when supported', () => {
    expect(resolvePerformanceProfile('balanced', strongDevice).renderer).toBe('webgl');
    const saver = resolvePerformanceProfile('battery-saver', strongDevice);
    expect(saver.renderer).toBe('webgl');
    expect(saver.frameRate).toBeLessThanOrEqual(30);
  });

  it('uses Canvas2D as the safe-mode renderer', () => {
    expect(resolvePerformanceProfile('safe-mode', strongDevice).renderer).toBe('canvas2d');
  });

  it('falls back to Canvas2D when WebGL is not available', () => {
    const profile = resolvePerformanceProfile('automatic', { ...strongDevice, webglSupported: false });
    expect(profile.renderer).toBe('canvas2d');
  });

  it('reduces particle count on lower-memory devices in automatic mode', () => {
    const profile = resolvePerformanceProfile('automatic', { ...strongDevice, memoryGb: 2, cores: 4 });
    expect(profile.particleCount).toBeLessThan(80);
  });
});
