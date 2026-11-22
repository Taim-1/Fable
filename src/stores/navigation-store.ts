import { App as CapacitorApp } from '@capacitor/app';
import { create } from 'zustand';
import { BrowserEscapeBackAdapter } from '@/engine/navigation/browser-escape-back-adapter';
import { CapacitorAndroidBackAdapter } from '@/engine/navigation/capacitor-back-adapter';
import { NavigationEngine } from '@/engine/navigation/navigation-engine';
import type { NavigationParams, NavigationState } from '@/types/navigation';

export interface NavigationStoreState extends NavigationState {
  initialize: () => Promise<void>;
  push: (screenId: string, params?: NavigationParams) => void;
  replace: (screenId: string, params?: NavigationParams) => void;
  reset: (screenId: string, params?: NavigationParams) => void;
  presentModal: (modalId: string, params?: NavigationParams) => void;
  dismissModal: () => boolean;
  pop: () => boolean;
  canGoBack: () => boolean;
}

export const navigationEngine = new NavigationEngine({
  backAdapters: [
    new BrowserEscapeBackAdapter(),
    new CapacitorAndroidBackAdapter(),
  ],
  onUnhandledBack: () => {
    void CapacitorApp.minimizeApp().catch(() => undefined);
  },
});

export const useNavigationStore = create<NavigationStoreState>((set) => ({
  ...navigationEngine.getSnapshot(),
  initialize: async () => {
    await navigationEngine.initialize();
    set(navigationEngine.getSnapshot());
  },
  push: (screenId, params) => { navigationEngine.push(screenId, params); },
  replace: (screenId, params) => { navigationEngine.replace(screenId, params); },
  reset: (screenId, params) => { navigationEngine.reset(screenId, params); },
  presentModal: (modalId, params) => { navigationEngine.presentModal(modalId, params); },
  dismissModal: () => navigationEngine.dismissModal(),
  pop: () => navigationEngine.pop(),
  canGoBack: () => navigationEngine.canGoBack(),
}));

navigationEngine.subscribe((state) => {
  useNavigationStore.setState(state);
});
