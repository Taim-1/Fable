export type LocaleLanguage = 'en' | 'ar' | 'fr' | 'es';
export type LocaleDirection = 'ltr' | 'rtl';
export type LocaleNamespace = 'common' | 'mafia' | 'outsideStory' | 'whoAmI' | 'guessWord';
export type TranslationValue = string | number | Date;
export type TranslationVariables = Readonly<Record<string, TranslationValue>>;
export type LocaleResource = Record<string, unknown>;

export interface LocalizationState {
  readonly language: LocaleLanguage;
  readonly direction: LocaleDirection;
  readonly initialized: boolean;
}

const SUPPORTED_LOCALE_LANGUAGES = new Set<LocaleLanguage>(['en', 'ar', 'fr', 'es']);

export function isLocaleLanguage(value: unknown): value is LocaleLanguage {
  return typeof value === 'string' && SUPPORTED_LOCALE_LANGUAGES.has(value as LocaleLanguage);
}
