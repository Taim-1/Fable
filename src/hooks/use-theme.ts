import { getTheme, type ThemeId } from '@/theme/theme';
import { useThemeStore } from '@/stores/theme-store';

export function useTheme() {
  const themeId = useThemeStore((state) => state.themeId);
  const initialized = useThemeStore((state) => state.initialized);
  const initialize = useThemeStore((state) => state.initialize);
  const setTheme = useThemeStore((state) => state.setTheme);

  return {
    themeId,
    theme: getTheme(themeId),
    initialized,
    initialize,
    setTheme: (nextTheme: ThemeId) => setTheme(nextTheme),
  };
}
