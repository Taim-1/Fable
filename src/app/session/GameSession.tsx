import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameId } from '@/domain/types';
import type { GameSessionProps } from './session-types';
type SessionModule = { readonly default: ComponentType<GameSessionProps> };
type SessionLoader = () => Promise<SessionModule>;
const sessionLoaders: Readonly<Record<GameId, SessionLoader>> = {
  mafia: () => import('./entries/MafiaSessionEntry'),
  outside: () => import('./entries/OutsideSessionEntry'),
  who: () => import('./entries/WhoSessionEntry'),
  word: () => import('./entries/WordSessionEntry'),
  charades: () => import('./entries/CharadesSessionEntry'),
  'most-likely': () => import('./entries/MostLikelySessionEntry'),
  'word-chain': () => import('./entries/WordChainSessionEntry'),
  draw: () => import('./entries/DrawSessionEntry'),
};
type LazySession = LazyExoticComponent<ComponentType<GameSessionProps>>;
const lazySessions: Readonly<Record<GameId, LazySession>> = {
  mafia: lazy(sessionLoaders.mafia), outside: lazy(sessionLoaders.outside),
  who: lazy(sessionLoaders.who), word: lazy(sessionLoaders.word),
  charades: lazy(sessionLoaders.charades), 'most-likely': lazy(sessionLoaders['most-likely']),
  'word-chain': lazy(sessionLoaders['word-chain']), draw: lazy(sessionLoaders.draw),
};
export const GAME_SESSION_ENTRY_IDS: readonly GameId[] = ['mafia','outside','who','word','charades','most-likely','word-chain','draw'];
export function preloadGameSession(gameId: GameId): Promise<void> {
  return sessionLoaders[gameId]().then(() => undefined);
}
export function GameSession(props: GameSessionProps): JSX.Element {
  const SelectedSession = lazySessions[props.game.id];
  return <SelectedSession {...props} />;
}
