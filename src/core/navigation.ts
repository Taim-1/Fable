export type AppPage = 'home' | 'themes' | 'settings';

export interface NativeBackSnapshot {
  readonly hasSession: boolean;
  readonly hasSelectedGame: boolean;
  readonly page: AppPage;
  readonly canGoBack: boolean;
}

export type NativeBackAction =
  | 'exit-session'
  | 'close-setup'
  | 'home'
  | 'browser-history'
  | 'exit-app';

/**
 * Resolve Android back-button behaviour from the visible app state.
 * A private game session is closed before leaving setup or settings,
 * so a single hardware-back press never unexpectedly exits a live game.
 */
export function resolveNativeBackAction(snapshot: NativeBackSnapshot): NativeBackAction {
  if (snapshot.hasSession) return 'exit-session';
  if (snapshot.hasSelectedGame) return 'close-setup';
  if (snapshot.page !== 'home') return 'home';
  if (snapshot.canGoBack) return 'browser-history';
  return 'exit-app';
}
