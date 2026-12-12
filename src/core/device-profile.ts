export interface DeviceProfile {
  readonly webglSupported: boolean;
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly memoryGb: number | null;
  readonly cores: number;
  readonly reducedMotion: boolean;
  readonly coarsePointer: boolean;
}

export interface PerformanceProfile {
  readonly renderer: 'webgl' | 'canvas2d';
  readonly particleCount: number;
  readonly maxDpr: number;
  readonly frameRate: number;
  readonly parallax: number;
  readonly blur: number;
}

export function detectDeviceProfile(): DeviceProfile {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      webglSupported: false, width: 0, height: 0, dpr: 1,
      memoryGb: null, cores: 2, reducedMotion: true, coarsePointer: false,
    };
  }

  let webglSupported = false;
  try {
    const probe = document.createElement('canvas');
    const context = probe.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
    webglSupported = Boolean(context);
    context?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglSupported = false;
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const reduce = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    webglSupported,
    width: Math.max(0, window.innerWidth),
    height: Math.max(0, window.innerHeight),
    dpr: Math.max(1, Number.isFinite(window.devicePixelRatio) ? window.devicePixelRatio : 1),
    memoryGb: typeof nav.deviceMemory === 'number' && Number.isFinite(nav.deviceMemory) ? nav.deviceMemory : null,
    cores: Math.max(1, navigator.hardwareConcurrency || 2),
    reducedMotion: reduce,
    coarsePointer: typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches,
  };
}

export function resolvePerformanceProfile(
  mode: import('@/domain/types').PerformanceMode,
  device: DeviceProfile,
): PerformanceProfile {
  const renderer = mode === 'safe-mode' || !device.webglSupported ? 'canvas2d' : 'webgl';
  const compactDevice = (device.memoryGb !== null && device.memoryGb <= 3) || device.cores <= 4;

  if (mode === 'safe-mode') {
    return { renderer: 'canvas2d', particleCount: 14, maxDpr: 1, frameRate: 24, parallax: .1, blur: 0 };
  }
  if (mode === 'battery-saver') {
    return { renderer, particleCount: 32, maxDpr: 1, frameRate: 30, parallax: .18, blur: 2 };
  }
  if (mode === 'balanced') {
    return { renderer, particleCount: 78, maxDpr: 1.35, frameRate: 40, parallax: .35, blur: 4 };
  }
  if (device.coarsePointer) {
    // Keep the cinematic atmosphere on one frame for touch devices.
    // Reserve GPU time for card transitions, image decoding and gameplay.
    return { renderer, particleCount: 30, maxDpr: 1, frameRate: 0, parallax: 0, blur: 0 };
  }

  return compactDevice
    ? { renderer, particleCount: 46, maxDpr: 1.15, frameRate: 30, parallax: .2, blur: 3 }
    : { renderer, particleCount: 145, maxDpr: 1.7, frameRate: 50, parallax: .55, blur: 7 };
}
