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
