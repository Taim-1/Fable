import { describe, expect, it } from 'vitest';
import { resolveNativeBackAction, type NativeBackSnapshot } from '@/core/navigation';

const base: NativeBackSnapshot = {
  hasSession: false,
  hasSelectedGame: false,
  page: 'home',
  canGoBack: false,
};

describe('native back-button navigation', () => {
  it('leaves the active game before considering other navigation', () => {
    expect(resolveNativeBackAction({ ...base, hasSession: true, page: 'settings', hasSelectedGame: true })).toBe('exit-session');
  });

  it('closes the player setup screen before returning home', () => {
    expect(resolveNativeBackAction({ ...base, hasSelectedGame: true })).toBe('close-setup');
  });

  it('returns from settings and themes to the home screen', () => {
    expect(resolveNativeBackAction({ ...base, page: 'settings' })).toBe('home');
    expect(resolveNativeBackAction({ ...base, page: 'themes' })).toBe('home');
  });

  it('uses browser history only after all app-level screens are closed', () => {
    expect(resolveNativeBackAction({ ...base, canGoBack: true })).toBe('browser-history');
  });

  it('exits the native app from its home screen when there is no history', () => {
    expect(resolveNativeBackAction(base)).toBe('exit-app');
  });
});
