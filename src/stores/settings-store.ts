import { create } from 'zustand';
import { appEventBus } from '@/engine/event-bus/app-event-bus';
import { SettingsEngine, type SettingsEngineState } from '@/engine/settings/settings-engine';
import { storageService } from '@/services/storage/storage-service';
import type { AccessibilitySettings, PerformanceMode, SettingsPatch, VolumeChannel } from '@/types/settings';

export interface SettingsStoreState extends SettingsEngineState {
  initialize: () => Promise<void>;
  updateSettings: (patch: SettingsPatch) => Promise<void>;
  setVolume: (channel: VolumeChannel, value: number) => Promise<void>;
  setMasterMuted: (muted: boolean) => Promise<void>;
  updateAccessibility: (patch: Partial<AccessibilitySettings>) => Promise<void>;
  setPerformanceMode: (mode: PerformanceMode) => Promise<void>;
}

export const settingsEngine = new SettingsEngine({
  storage: storageService,
  events: appEventBus,
});

export const useSettingsStore = create<SettingsStoreState>((set) => ({
  ...settingsEngine.getSnapshot(),
  initialize: async () => {
    set(await settingsEngine.initialize());
  },
  updateSettings: (patch) => settingsEngine.updateSettings(patch),
  setVolume: (channel, value) => settingsEngine.setVolume(channel, value),
  setMasterMuted: (muted) => settingsEngine.setMasterMuted(muted),
  updateAccessibility: (patch) => settingsEngine.updateAccessibility(patch),
  setPerformanceMode: (mode) => settingsEngine.setPerformanceMode(mode),
}));

settingsEngine.subscribe((state) => {
  useSettingsStore.setState(state);
});
