import { describe, expect, it } from 'vitest';
import { GAME_RULEBOOK } from '@/games/rulebook';
import { GAMES } from '@/domain/catalog';
import type { Language } from '@/domain/types';

const languages: readonly Language[] = ['ar', 'en', 'fr', 'es'];

describe('FABLE game rulebook', () => {
  it('contains one complete rulebook for every approved game and language', () => {
    expect(Object.keys(GAME_RULEBOOK).sort()).toEqual(GAMES.map(game => game.id).sort());
    for (const game of GAMES) {
      for (const language of languages) {
        const rules = GAME_RULEBOOK[game.id][language];
        expect(rules.goal.trim(), game.id + ':' + language).not.toBe('');
        expect(rules.steps.length, game.id + ':' + language).toBeGreaterThanOrEqual(2);
        expect(rules.steps.every(step => step.trim().length > 0), game.id + ':' + language).toBe(true);
        expect(rules.scoring.trim(), game.id + ':' + language).not.toBe('');
      }
    }
  });
});
