import { Capacitor } from '@capacitor/core';

/**
 * Installs the cache-first offline shell for browser/PWA builds.
 * Native Capacitor builds already bundle every web asset locally.
 */
export function registerOfflineServiceWorker(): void {
  if (import.meta.env.PROD === false || Capacitor.isNativePlatform()) return;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;

  void navigator.serviceWorker
    .register('/sw.js', { scope: '/' })
    .catch(() => undefined);
}
