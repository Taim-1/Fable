export type Language = 'ar' | 'en' | 'fr' | 'es';
export type Direction = 'rtl' | 'ltr';
export type OrientationMode = 'portrait' | 'landscape' | 'auto';
export type GameId = 'mafia' | 'outside' | 'who' | 'word' | 'charades' | 'most-likely' | 'word-chain' | 'draw';
export type ThemeId = 'aurora' | 'midnight' | 'royal' | 'ocean' | 'crimson' | 'emerald' | 'rose' | 'cyber' | 'sunset' | 'ice';
export interface Localized { readonly ar:string; readonly en:string; readonly fr:string; readonly es:string; }
export interface Player { readonly id:string; readonly name:string; }
export interface GameDefinition {
 readonly id:GameId; readonly minPlayers:number; readonly maxPlayers:number; readonly accent:string; readonly icon:string;
 readonly name:Localized; readonly tagline:Localized; readonly description:Localized;
}
export interface ContentCard { readonly title:Localized; readonly prompt:Localized; readonly category?:string; }
export interface ContentItem<T> { readonly id:string; readonly familyId:string; readonly value:T; }
export interface Preferences { readonly language:Language; readonly theme:ThemeId; readonly orientation:OrientationMode; readonly sound:boolean; readonly reducedMotion:boolean; }
export const LANGUAGES:readonly Language[]=['ar','en','fr','es'];
