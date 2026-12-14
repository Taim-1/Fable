const DIAGNOSTICS_STORAGE_KEY = 'fable.perfDiagnostics';
const STARTUP_MEASURE = 'fable:document-to-react-ready';

interface FablePerformanceWindow extends Window {
  __FABLE_APP_READY__?: boolean;
}

export function isPerformanceDiagnosticsEnabled(search: string, storageFlag: string | null): boolean {
  return new URLSearchParams(search).get('fablePerf') === '1' || storageFlag === '1';
}

function diagnosticsEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  let storageFlag: string | null = null;
  try {
    storageFlag = window.localStorage.getItem(DIAGNOSTICS_STORAGE_KEY);
  } catch {
    storageFlag = null;
  }
  return isPerformanceDiagnosticsEnabled(window.location.search, storageFlag);
}

/** Marks the first committed React app screen; safe to call more than once. */
export function markAppReady(): void {
  if (typeof window === 'undefined') return;
  const target = window as FablePerformanceWindow;
  if (target.__FABLE_APP_READY__) return;
  target.__FABLE_APP_READY__ = true;
  if (typeof performance === 'undefined' || typeof performance.mark !== 'function') return;

  performance.mark('fable:react-ready');
  const hasDocumentStart = performance.getEntriesByName('fable:document-start', 'mark').length > 0;
  if (!hasDocumentStart) return;
  performance.measure(STARTUP_MEASURE, 'fable:document-start', 'fable:react-ready');
  if (!diagnosticsEnabled()) return;

  const measurements = performance.getEntriesByName(STARTUP_MEASURE, 'measure');
  const measurement = measurements[measurements.length - 1];
  if (measurement) {
    console.info('[FABLE performance] document-to-React-ready', measurement.duration.toFixed(1) + ' ms');
  }
}

/** Optional five-second FPS and long-task sampler; never runs during normal play. */
export function startPerformanceDiagnostics(): () => void {
  if (typeof window === 'undefined' || typeof performance === 'undefined' || !diagnosticsEnabled()) return () => undefined;

  let frameCount = 0;
  let sampleStartedAt = performance.now();
  let longTaskCount = 0;
  let longestLongTask = 0;
  let frameRequest = 0;
  let active = document.visibilityState === 'visible';
  let observer: PerformanceObserver | null = null;

  if (typeof PerformanceObserver !== 'undefined'
    && PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
    try {
      observer = new PerformanceObserver(entries => {
        for (const entry of entries.getEntries()) {
          longTaskCount += 1;
          longestLongTask = Math.max(longestLongTask, entry.duration);
        }
      });
      observer.observe({ type: 'longtask', buffered: true });
    } catch {
      observer = null;
    }
  }

  const sampleFrame = (now: number): void => {
    if (!active) return;
    frameCount += 1;
    const elapsed = now - sampleStartedAt;
    if (elapsed >= 5_000) {
      console.info('[FABLE performance] five-second sample', {
        averageFps: Number((frameCount * 1_000 / elapsed).toFixed(1)),
        longTasks: longTaskCount,
        longestLongTaskMs: Number(longestLongTask.toFixed(1)),
      });
      frameCount = 0;
      longTaskCount = 0;
      longestLongTask = 0;
      sampleStartedAt = now;
    }
    frameRequest = window.requestAnimationFrame(sampleFrame);
  };

  const resume = (): void => {
    if (active) return;
    active = true;
    frameCount = 0;
    sampleStartedAt = performance.now();
    frameRequest = window.requestAnimationFrame(sampleFrame);
  };
  const pause = (): void => {
    active = false;
    if (frameRequest) window.cancelAnimationFrame(frameRequest);
  };
  const onVisibilityChange = (): void => {
    if (document.visibilityState === 'visible') resume();
    else pause();
  };

  if (active) frameRequest = window.requestAnimationFrame(sampleFrame);
  document.addEventListener('visibilitychange', onVisibilityChange);
  return () => {
    pause();
    observer?.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
