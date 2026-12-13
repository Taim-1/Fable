import { describe, expect, it } from 'vitest';
import { GAME_SESSION_ENTRY_IDS, preloadGameSession } from '@/app/session/GameSession';

describe('independent FABLE game session entries', () => {
  it('registers exactly the eight approved game modules', () => {
    expect(GAME_SESSION_ENTRY_IDS).toEqual([
      'mafia', 'outside', 'who', 'word', 'charades', 'most-likely', 'word-chain', 'draw',
    ]);
  });
  it.each(GAME_SESSION_ENTRY_IDS)('preloads the selected %s entry', async (gameId) => {
    await expect(preloadGameSession(gameId)).resolves.toBeUndefined();
  });
});
