import type { ComponentType } from 'react';
import type { ContentCard, ContentItem, GameDefinition, Language, Player } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import type { OutsideCategory, OutsideSelectionId } from '@/data/outside-categories';
import type { OutsideCategoryPackStatus } from '@/data/outside-loader';
type OutsideCategoryId = import('@/data/outside-categories').OutsideCategoryId;
export interface GameSessionProps {
  readonly sessionId?: string; readonly game: GameDefinition; readonly players: readonly Player[]; readonly language: Language;
  readonly onExit: () => void;
  readonly onAward: (playerName: string, points: number, gameId: GameDefinition['id']) => void;
  readonly tournament: readonly PlayerTournamentScore[]; readonly onResetTournament: () => boolean;
}
export interface OutsidePoolDraw { readonly item: ContentItem<ContentCard>; readonly cycle: number; readonly remaining: number; }
export interface OutsideAllPoolLike { draw(): Promise<OutsidePoolDraw>; dispose(): void; }
export interface OutsideSessionFeatures {
  readonly categories: readonly OutsideCategory[];
  readonly createAllPool: (language: Language) => OutsideAllPoolLike;
  readonly getSelectionPackStatus: (selection: OutsideSelectionId) => OutsideCategoryPackStatus;
  readonly getStarterBank: (selection: OutsideSelectionId, language: Language) => readonly ContentItem<ContentCard>[];
  readonly loadSelectionBank: (selection: OutsideSelectionId, language: Language) => Promise<readonly ContentItem<ContentCard>[]>;
  readonly releaseCategoryBank: (category: OutsideCategoryId) => void;
}
type OutsideRules = Pick<typeof import('@/games/outside/rules'),'selectOutsider'|'resolveOutsiderVote'|'isOutsideGuessCorrect'>;
type WhoRules = Pick<typeof import('@/games/who/rules'),'selectIdentityPlayer'|'evaluateIdentityGuess'|'advanceIdentityHandoff'>;
type CharadesRules = Pick<typeof import('@/games/charades/rules'),'scoreCharade'>;
type DrawRules = Pick<typeof import('@/games/draw/rules'),'scoreDrawing'|'selectDrawingPlayer'>;
type MostLikelyRules = Pick<typeof import('@/games/most-likely/rules'),'tallyMostLikelyVotes'>;
type WordChainRules = Pick<typeof import('@/games/word-chain/rules'),'isRetryableChainInput'|'validateNextWord'>;
export interface StandardGameFeatures {
  readonly loadContentBank: () => Promise<readonly ContentItem<ContentCard>[]>;
  readonly rules: { readonly outside?: OutsideRules; readonly who?: WhoRules; readonly charades?: CharadesRules; readonly draw?: DrawRules; readonly mostLikely?: MostLikelyRules; readonly wordChain?: WordChainRules; };
  readonly outside?: OutsideSessionFeatures;
  readonly DrawingBoard?: ComponentType<{ readonly onSnapshot: (image: string) => void; readonly language: Language }>;
}
export interface StandardGameSessionProps extends GameSessionProps { readonly features: StandardGameFeatures; }
