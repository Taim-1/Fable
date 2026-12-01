import { beforeEach, describe, expect, it } from 'vitest';
import type { ContentCard, ContentItem, Localized } from '@/domain/types';
import { OutsideAllPool } from '@/core/outside-all-pool';
import { UniquePool } from '@/core/unique-pool';
import type { OutsideCategoryId } from '@/data/outside-categories';

const localized = (value: string): Localized => ({
  ar: 'مفهوم ' + value,
  en: 'Concept ' + value,
  fr: 'Concept ' + value,
  es: 'Concepto ' + value,
});
const pack = (category: OutsideCategoryId, count = 2): readonly ContentItem<ContentCard>[] =>
  Array.from({ length: count }, (_, index) => {
    const id = category + '-' + index;
    return {
      id,
      familyId: id,
      value: {
        title: localized(id),
        prompt: localized('prompt'),
        category,
      },
    };
  });

beforeEach(() => localStorage.clear());

describe('OutsideAllPool', () => {
  it('draws across categories without repeating before the whole virtual pack is exhausted', async () => {
    const categories: readonly OutsideCategoryId[] = ['food', 'drinks'];
    const pool = new OutsideAllPool({
      categories,
      targetPerCategory: 2,
      batchSize: 1,
      cacheSize: 1,
      random: () => 0,
      loadCategory: async id => pack(id, 1),
      releaseCategory: () => undefined,
    });

    const first = await pool.draw();
    const second = await pool.draw();
    expect(first.item.id).not.toBe(second.item.id);
    expect(first.cycle).toBe(1);
    expect(second.cycle).toBe(1);

    const third = await pool.draw();
    expect(third.cycle).toBe(2);
    expect(third.startedNewCycle).toBe(true);
    pool.dispose();
  });

  it('keeps at most the configured number of parsed category packs resident', async () => {
    const released: OutsideCategoryId[] = [];
    const categories: readonly OutsideCategoryId[] = ['food', 'drinks', 'places'];
    const pool = new OutsideAllPool({
      categories,
      batchSize: 1,
      cacheSize: 1,
      random: () => 0,
      loadCategory: async id => pack(id, 4),
      releaseCategory: id => released.push(id),
    });

    await pool.draw();
    await pool.draw();
    await pool.draw();
    expect(pool.residentPackCount).toBeLessThanOrEqual(1);
    expect(released.length).toBeGreaterThanOrEqual(2);
    pool.dispose();
  });

  it('uses the same per-category history as the category-only game mode', async () => {
    const categories: readonly OutsideCategoryId[] = ['food', 'drinks'];
    const first = new OutsideAllPool({
      categories,
      batchSize: 1,
      cacheSize: 1,
      random: () => 0,
      loadCategory: async id => pack(id, 2),
      releaseCategory: () => undefined,
    });
    const firstDraw = await first.draw();
    const secondDraw = await first.draw();
    first.dispose();

    const categoryPool = new UniquePool<ContentCard>('outside', firstDraw.category);
    const categoryPack = pack(firstDraw.category, 2);
    const next = await categoryPool.draw(categoryPack, () => 0);
    expect(next.item.id).not.toBe(firstDraw.item.id);
    expect(firstDraw.category).not.toBe('');
    expect(secondDraw.item.id).not.toBe(firstDraw.item.id);
  });

  it('serializes overlapping draw requests', async () => {
    const pool = new OutsideAllPool({
      categories: ['food'],
      batchSize: 8,
      random: () => 0,
      loadCategory: async id => pack(id, 2),
    });
    const [one, two] = await Promise.all([pool.draw(), pool.draw()]);
    expect(one.item.id).not.toBe(two.item.id);
    pool.dispose();
  });
});
