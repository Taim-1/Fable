export type SupportedLanguage = 'ar' | 'en' | 'fr' | 'es';

export interface AppEventMap {
  'game:start': { readonly gameId: string; readonly playerIds: readonly string[] };
  'game:end': { readonly gameId: string; readonly winnerId?: string };
  'round:start': { readonly gameId: string; readonly round: number };
  'round:end': { readonly gameId: string; readonly round: number };
  'player:add': { readonly playerId: string; readonly name: string };
  'player:remove': { readonly playerId: string };
  'player:roleassign': { readonly playerId: string; readonly roleId: string };
  'action:submit': { readonly gameId: string; readonly playerId: string; readonly actionId: string };
  'timer:start': { readonly timerId: string; readonly durationMs: number };
  'timer:end': { readonly timerId: string };
  'theme:change': { readonly themeId: string };
  'language:change': { readonly language: SupportedLanguage };
  'settings:change': { readonly settingKey: string };
  'app:pause': { readonly at: number };
  'app:resume': { readonly at: number };
  'screen:change': { readonly screenId: string };
}

export type AppEventName = keyof AppEventMap;
export type EventHandler<K extends AppEventName> = (payload: AppEventMap[K]) => void;
export type Unsubscribe = () => void;
