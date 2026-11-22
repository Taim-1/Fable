import { useSettingsStore } from '@/stores/settings-store';

export function useSettings() {
  const settings = useSettingsStore((state) => state.settings);
  const initialized = useSettingsStore((state) => state.initialized);
  const initialize = useSettingsStore((state) => state.initialize);
  const updateSettings = useSettingsStore((state) => state.updateSettings);
  const setVolume = useSettingsStore((state) => state.setVolume);
  const setMasterMuted = useSettingsStore((state) => state.setMasterMuted);
  const updateAccessibility = useSettingsStore((state) => state.updateAccessibility);
  const setPerformanceMode = useSettingsStore((state) => state.setPerformanceMode);

  return {
    settings,
    initialized,
    initialize,
    updateSettings,
    setVolume,
    setMasterMuted,
    updateAccessibility,
    setPerformanceMode,
  };
}
