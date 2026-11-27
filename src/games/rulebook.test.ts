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
  it('explains the configurable Mafia roles, full succession order, and both moderator modes in every language', () => {
    const required: Record<Language, readonly string[]> = {
      ar: ['شيخ المافيا', 'مافيا التسكيت', 'القتل والتسكيت معاً', 'شاشة الحكم'],
      en: ['Mafia Boss', 'Silencer Mafia', 'silenced and selected for the kill', 'external human moderator'],
      fr: ['Chef de la Mafia', 'Mafieux silencieux', 'réduite au silence et choisie pour le meurtre', 'console'],
      es: ['Jefe de la Mafia', 'Mafia Silenciadora', 'silenciado y también es elegido para el asesinato', 'panel'],
    };
    for (const language of languages) {
      const content = [
        GAME_RULEBOOK.mafia[language].goal,
        ...GAME_RULEBOOK.mafia[language].steps,
        GAME_RULEBOOK.mafia[language].scoring,
      ].join(' ');
      for (const phrase of required[language]) {
        expect(content, 'mafia:' + language + ':' + phrase).toContain(phrase);
      }
    }
  });

});
