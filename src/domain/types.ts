export type Language = 'ar' | 'en' | 'fr' | 'es';
export type Direction = 'rtl' | 'ltr';
export type OrientationMode = 'portrait' | 'landscape' | 'auto';
export type PerformanceMode = 'automatic' | 'balanced' | 'battery-saver' | 'safe-mode';
export type GameId = 'mafia' | 'outside' | 'who' | 'word' | 'charades' | 'most-likely' | 'word-chain' | 'draw';
export type ThemeId =
  | 'violetNight'
  | 'ember'
  | 'frost'
  | 'nebula'
  | 'darkNeon'
  | 'royalGold'
  | 'oceanBlue'
  | 'crimsonBlood'
  | 'emeraldForest'
  | 'cyberpunk';

export interface Localized { readonly ar: string; readonly en: string; readonly fr: string; readonly es: string; }
export type PlayerStatus = 'waiting' | 'ready' | 'playing' | 'eliminated' | 'silenced';
export interface Player {
  readonly id: string;
  readonly name: string;
  readonly avatar?: string;
  readonly isAlive?: boolean;
  readonly team?: string;
  readonly role?: string;
  readonly score?: number;
  readonly status?: PlayerStatus;
  readonly metadata?: Readonly<Record<string, unknown>>;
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
export interface ContentCard { readonly title: Localized; readonly prompt: Localized; readonly category?: string; readonly subcategory?: string; }
export interface ContentItem<T> { readonly id: string; readonly familyId: string; readonly value: T; }
export interface Preferences {
  readonly language: Language;
  readonly theme: ThemeId;
  readonly orientation: OrientationMode;
  readonly performanceMode: PerformanceMode;
  readonly sound: boolean;
  readonly haptics: boolean;
  readonly masterVolume: number;
  readonly musicVolume: number;
  readonly effectsVolume: number;
  readonly reducedMotion: boolean;
}
export const LANGUAGES: readonly Language[] = ['ar', 'en', 'fr', 'es'];
