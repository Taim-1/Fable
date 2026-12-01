import { describe, expect, it } from 'vitest';
import { GAME_RULEBOOK } from '@/games/rulebook';
import { GAMES } from '@/domain/catalog';
import type { Language } from '@/domain/types';

const languages: readonly Language[] = ['ar', 'en', 'fr', 'es'];
const rulebookGameIds = GAMES.map(game => game.id);

describe('FABLE in-game rulebook', () => {
  it('provides complete localized rules for every non-Mafia game', () => {
    expect(Object.keys(GAME_RULEBOOK).sort()).toEqual([...rulebookGameIds].sort());
    for (const id of rulebookGameIds) {
      for (const language of languages) {
        const rule = GAME_RULEBOOK[id]![language];
        expect(rule.goal.trim(), id + ':' + language).not.toBe('');
        expect(rule.steps.length, id + ':' + language).toBeGreaterThanOrEqual(2);
        expect(rule.steps.every(step => step.trim().length > 0), id + ':' + language).toBe(true);
        expect(rule.scoring.trim(), id + ':' + language).not.toBe('');
      }
    }
  });

  it('uses the current eight-category Outside the Story configuration in every language', () => {
    const expected: Record<Language, string> = {
      ar: 'التصنيفات الثمانية',
      en: 'eight categories',
      fr: 'huit catégories',
      es: 'ocho categorías',
    };
    for (const language of languages) {
      const rule = GAME_RULEBOOK.outside![language];
      const text = [rule.goal, ...rule.steps, rule.scoring].join(' ');
      expect(text).toContain(expected[language]);
      expect(text).not.toMatch(/ten categories|dix catégories|diez categorías|التصنيفات العشرة/);
    }
  });

  it('documents the implemented Mafia roles, town-only voting, sniper action, and Good Leader reveal', () => {
    const required: Record<Language, readonly string[]> = {
      ar: ['شيخ المافيا', 'القنّاص', 'القائد الجيد', 'المواطنون والقائد الجيد فقط', 'عدم إقصاء أحد', 'بثلاثة أصوات'],
      en: ['Mafia Boss', 'Sniper', 'Good Leader', 'Only Citizens and the Good Leader vote', 'no elimination', 'three votes'],
      fr: ['Chef de la Mafia', 'Tireur d’élite', 'Bon leader', 'Seuls les Citoyens et le Bon leader votent', 'n’éliminer personne', 'compte triple'],
      es: ['Jefe de la Mafia', 'Francotirador', 'Buen líder', 'Solo votan los Ciudadanos y el Buen líder', 'no eliminar a nadie', 'tres votos'],
    };
    for (const language of languages) {
      const rule = GAME_RULEBOOK.mafia![language];
      const text = [rule.goal, ...rule.steps, rule.scoring].join(' ');
      for (const phrase of required[language]) expect(text, 'mafia:' + language).toContain(phrase);
    }
  });

  it('documents five questions, the correct timers, and the manual word-validity check', () => {
    const required: Record<Language, Partial<Record<string, string[]>>> = {
      ar: {
        who: ['خمسة أسئلة بالضبط'],
        word: ['45 ثانية'],
        charades: ['60 ثانية'],
        'word-chain': ['لا يوجد مؤقت', 'المجموعة تتحقق من صحة الكلمة'],
        draw: ['60 ثانية'],
      },
      en: {
        who: ['exactly five questions'],
        word: ['45 seconds'],
        charades: ['60 seconds'],
        'word-chain': ['There is no timer', 'the group confirms that the word is valid'],
        draw: ['60 seconds'],
      },
      fr: {
        who: ['exactement cinq questions'],
        word: ['45 secondes'],
        charades: ['60 secondes'],
        'word-chain': ['Il n’y a pas de chronomètre', 'le groupe confirme la validité du mot'],
        draw: ['60 secondes'],
      },
      es: {
        who: ['exactamente cinco preguntas'],
        word: ['45 segundos'],
        charades: ['60 segundos'],
        'word-chain': ['No hay temporizador', 'el grupo confirma que la palabra es válida'],
        draw: ['60 segundos'],
      },
    };
    for (const language of languages) {
      for (const [id, phrases] of Object.entries(required[language])) {
        const rule = GAME_RULEBOOK[id as keyof typeof GAME_RULEBOOK]![language];
        const text = [rule.goal, ...rule.steps, rule.scoring].join(' ');
        for (const phrase of phrases!) expect(text, id + ':' + language).toContain(phrase);
      }
    }
  });
});
