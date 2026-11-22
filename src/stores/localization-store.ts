import { create } from 'zustand';
import { appEventBus } from '@/engine/event-bus/app-event-bus';
import { LocalizationEngine } from '@/engine/localization/localization-engine';
import { storageService } from '@/services/storage/storage-service';
import type {
  LocaleLanguage,
  LocaleNamespace,
  LocaleResource,
  LocalizationState,
} from '@/types/localization';

export interface LocalizationStoreState extends LocalizationState {
  initialize: (fallbackLanguage?: LocaleLanguage) => Promise<void>;
  setLanguage: (language: LocaleLanguage) => Promise<void>;
  loadNamespace: (namespace: LocaleNamespace) => Promise<LocaleResource>;
}

export const localizationEngine = new LocalizationEngine({
  storage: storageService,
  events: appEventBus,
  devMode: import.meta.env.DEV,
});

export const useLocalizationStore = create<LocalizationStoreState>((set) => ({
  ...localizationEngine.getSnapshot(),
  initialize: async (fallbackLanguage) => {
    set(await localizationEngine.initialize(fallbackLanguage));
  },
  setLanguage: (language) => localizationEngine.setLanguage(language),
  loadNamespace: (namespace) => localizationEngine.loadNamespace(namespace),
}));

localizationEngine.subscribe((state) => {
  useLocalizationStore.setState(state);
});
