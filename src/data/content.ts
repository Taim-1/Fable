import type { ContentCard, ContentItem, GameId, Language } from '@/domain/types';
import { OUTSIDE_CONTENT } from '@/data/content-banks/outside';
import { WHO_CONTENT } from '@/data/content-banks/who';
import { WORD_CONTENT } from '@/data/content-banks/word';
import { CHARADES_CONTENT } from '@/data/content-banks/charades';
import { MOST_LIKELY_CONTENT } from '@/data/content-banks/most-likely';
import { WORD_CHAIN_CONTENT } from '@/data/content-banks/word-chain';
import { DRAW_CONTENT } from '@/data/content-banks/draw';

/** Synchronous compatibility API for validation and tests. Runtime sessions import one bank only. */
export function getContentBank(gameId: GameId, language: Language): readonly ContentItem<ContentCard>[] {
  void language;
  switch (gameId) {
    case 'mafia': return [];
    case 'outside': return OUTSIDE_CONTENT;
    case 'who': return WHO_CONTENT;
    case 'word': return WORD_CONTENT;
    case 'charades': return CHARADES_CONTENT;
    case 'most-likely': return MOST_LIKELY_CONTENT;
    case 'word-chain': return WORD_CHAIN_CONTENT;
    case 'draw': return DRAW_CONTENT;
  }
}
export const CONTENT_COUNTS: Readonly<Record<GameId, number>> = {
  mafia: 0, outside: OUTSIDE_CONTENT.length, who: WHO_CONTENT.length, word: WORD_CONTENT.length,
  charades: CHARADES_CONTENT.length, 'most-likely': MOST_LIKELY_CONTENT.length,
  'word-chain': WORD_CHAIN_CONTENT.length, draw: DRAW_CONTENT.length,
};
