export type Language = 'ar' | 'en' | 'fr' | 'es';
export type Direction = 'rtl' | 'ltr';
export type GameId =
  | 'mafia' | 'outside' | 'who' | 'word'
  | 'charades' | 'draw' | 'case' | 'mission' | 'memory' | 'letter';

export type ThemeId =
  | 'aurora' | 'midnight' | 'royal' | 'ocean' | 'crimson'
  | 'emerald' | 'rose' | 'cyber' | 'sunset' | 'ice';

export interface Localized {
  readonly ar: string;
  readonly en: string;
  readonly fr: string;
  readonly es: string;
}

export interface Player {
  readonly id: string;
  readonly name: string;
}

export interface GameDefinition {
  readonly id: GameId;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly accent: string;
  readonly icon: string;
  readonly name: Localized;
  readonly tagline: Localized;
  readonly description: Localized;
}

export interface ContentCard {
  readonly title: Localized;
  readonly prompt: Localized;
  readonly answer?: Localized;
  readonly category?: Localized;
  readonly clues?: readonly Localized[];
  readonly suspects?: readonly Suspect[];
  readonly culpritId?: string;
  readonly solution?: Localized;
  readonly sequence?: Readonly<Record<Language, readonly string[]>>;
  readonly letter?: Readonly<Record<Language, string>>;
  readonly missionReveal?: Localized;
}

export interface Suspect {
  readonly id: string;
  readonly name: Localized;
  readonly detail: Localized;
}

export interface ContentItem<T> {
  readonly id: string;
  readonly familyId: string;
  readonly value: T;
}

export interface Preferences {
  readonly language: Language;
  readonly theme: ThemeId;
  readonly sound: boolean;
  readonly reducedMotion: boolean;
}

export const LANGUAGES: readonly Language[] = ['ar', 'en', 'fr', 'es'];