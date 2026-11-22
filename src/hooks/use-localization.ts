import { localizationEngine, useLocalizationStore } from '@/stores/localization-store';
import type { LocaleNamespace, TranslationVariables } from '@/types/localization';

export function useLocalization() {
  const language = useLocalizationStore((state) => state.language);
  const direction = useLocalizationStore((state) => state.direction);
  const initialized = useLocalizationStore((state) => state.initialized);
  const initialize = useLocalizationStore((state) => state.initialize);
  const setLanguage = useLocalizationStore((state) => state.setLanguage);
  const loadNamespace = useLocalizationStore((state) => state.loadNamespace);

  return {
    language,
    direction,
    initialized,
    initialize,
    setLanguage,
    loadNamespace,
    t: (key: string, namespace: LocaleNamespace = 'common', variables?: TranslationVariables) =>
      localizationEngine.t(key, namespace, variables),
    tp: (key: string, count: number, namespace: LocaleNamespace = 'common', variables?: TranslationVariables) =>
      localizationEngine.tp(key, count, namespace, variables),
    formatNumber: (value: number, useArabicIndicDigits = true) =>
      localizationEngine.formatNumber(value, undefined, useArabicIndicDigits),
    formatDate: (value: Date | number) => localizationEngine.formatDate(value),
  };
}
