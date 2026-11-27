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

  it('keeps every game’s key gameplay constraints aligned across all four translations', () => {
    const expectations: Record<Language, Partial<Record<keyof typeof GAME_RULEBOOK, readonly string[]>>> = {
      ar: {
        outside: ['التصنيفات العشرة', 'لا يجوز التصويت للنفس'],
        who: ['خمسة أسئلة بالضبط', 'بعد إجابة السؤال الخامس'],
        word: ['45 ثانية', 'نقطة شخصية ونقطة لفريقه'],
        charades: ['60 ثانية', '3 كحد أقصى'],
        'most-likely': ['يمكن التصويت للنفس', 'لا يحصل أحد على نقاط'],
        'word-chain': ['لا يوجد مؤقت', 'المجموعة تتحقق من صحة الكلمة'],
        draw: ['حتى 60 ثانية', 'نقطة واحدة'],
      },
      en: {
        outside: ['ten categories', 'self-voting is not allowed'],
        who: ['exactly five questions', 'after the fifth answer'],
        word: ['45 seconds', 'one personal point and their team one point'],
        charades: ['60 seconds', 'maximum of 3 points'],
        'most-likely': ['voting for yourself is allowed', 'nobody receives points'],
        'word-chain': ['There is no timer', 'the group confirms that the word is valid'],
        draw: ['up to 60 seconds', 'one point'],
      },
      fr: {
        outside: ['dix catégories', 'il est interdit de voter pour soi-même'],
        who: ['exactement cinq questions', 'après la cinquième réponse'],
        word: ['45 secondes', 'un point personnel'],
        charades: ['60 secondes au maximum', 'jusqu’à 3 points au maximum'],
        'most-likely': ['voter pour soi-même est autorisé', 'personne ne marque'],
        'word-chain': ['Il n’y a pas de chronomètre', 'le groupe confirme la validité du mot'],
        draw: ['60 secondes au maximum', 'un point'],
      },
      es: {
        outside: ['diez categorías', 'no se puede votar a uno mismo'],
        who: ['exactamente cinco preguntas', 'después de la quinta respuesta'],
        word: ['45 segundos', 'un punto personal'],
        charades: ['60 segundos', 'máximo de 3 puntos'],
        'most-likely': ['está permitido votarse a sí mismo', 'nadie suma puntos'],
        'word-chain': ['No hay temporizador', 'el grupo confirma que la palabra es válida'],
        draw: ['60 segundos', 'un punto'],
      },
    };

    for (const language of languages) {
      for (const [gameId, phrases] of Object.entries(expectations[language])) {
        const rules = GAME_RULEBOOK[gameId as keyof typeof GAME_RULEBOOK][language];
        const text = [rules.goal, ...rules.steps, rules.scoring].join(' ');
        for (const phrase of phrases ?? []) {
          expect(text, gameId + ':' + language + ':' + phrase).toContain(phrase);
        }
      }
    }
  });

});
