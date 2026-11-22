import { create } from 'zustand';
import { appEventBus } from '@/engine/event-bus/app-event-bus';
import { ThemeEngine, type ThemeEngineState } from '@/engine/theme/theme-engine';
import { storageService } from '@/services/storage/storage-service';
import type { ThemeId } from '@/theme/theme';

export interface ThemeStoreState extends ThemeEngineState {
  initialize: (fallbackTheme?: ThemeId) => Promise<void>;
  setTheme: (themeId: ThemeId) => Promise<void>;
}

export const themeEngine = new ThemeEngine({
  storage: storageService,
  events: appEventBus,
});

export const useThemeStore = create<ThemeStoreState>((set) => ({
  ...themeEngine.getSnapshot(),
  initialize: async (fallbackTheme) => {
    set(await themeEngine.initialize(fallbackTheme));
  },
  setTheme: (themeId) => themeEngine.setTheme(themeId),
}));

themeEngine.subscribe((state) => {
  useThemeStore.setState(state);
});
