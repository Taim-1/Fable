import { describe, expect, it } from 'vitest';
import { paginateGames } from '@/app/screens/home-pagination';

const GAMES = [
  'mafia',
  'outside',
  'who',
  'word',
  'charades',
  'most-likely',
  'word-chain',
  'draw',
] as const;

describe('NightVerse home game pages', () => {
  it('shows the first four games on page one', () => {
    const page = paginateGames(GAMES, 0);

    expect(page.pageCount).toBe(2);
    expect(page.activePage).toBe(0);
    expect(page.items).toEqual(['mafia', 'outside', 'who', 'word']);
  });

  it('shows the remaining four games on page two without losing catalogue order', () => {
    const page = paginateGames(GAMES, 1);

    expect(page.pageCount).toBe(2);
    expect(page.activePage).toBe(1);
    expect(page.items).toEqual(['charades', 'most-likely', 'word-chain', 'draw']);
  });

  it('clamps a page index after the last available page', () => {
    const page = paginateGames(GAMES, 100);

    expect(page.activePage).toBe(1);
    expect(page.items).toHaveLength(4);
  });

  it('keeps an empty catalogue stable with one empty page', () => {
    const page = paginateGames([], 0);

    expect(page.pageCount).toBe(1);
    expect(page.activePage).toBe(0);
    expect(page.items).toEqual([]);
  });

  it('rejects invalid page sizes', () => {
    expect(() => paginateGames(GAMES, 0, 0)).toThrow(RangeError);
    expect(() => paginateGames(GAMES, 0, 2.5)).toThrow(RangeError);
  });
});
