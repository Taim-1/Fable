import { beforeEach, describe, expect, it } from 'vitest';
import { UniquePool } from '@/core/unique-pool';
import type { ContentItem } from '@/domain/types';

interface Demo { readonly prompt: string }
const items: readonly ContentItem<Demo>[] = [
  { id: 'one', familyId: 'family-one', value: { prompt: 'A lighthouse' } },
  { id: 'two', familyId: 'family-two', value: { prompt: 'A glass garden' } },
  { id: 'three', familyId: 'family-three', value: { prompt: 'A clockwork bird' } },
];

beforeEach(() => localStorage.clear());

describe('UniquePool', () => {
  it('does not repeat a prompt within the same cycle', async () => {
    const pool = new UniquePool<Demo>('charades');
    const drawn = [];
    for (let index = 0; index < items.length; index += 1) drawn.push(await pool.draw(items, () => 0));
    expect(new Set(drawn.map(item => item.item.id)).size).toBe(items.length);
    expect(drawn.map(item => item.cycle)).toEqual([1, 1, 1]);
    expect(drawn[2]?.remaining).toBe(0);
  });
  it('persists history after a new pool instance is created', async () => {
    await new UniquePool<Demo>('word').draw(items, () => 0);
    const next = await new UniquePool<Demo>('word').draw(items, () => 0);
    expect(next.item.id).toBe('two');
  });
  it('skips semantically related family variants in the same cycle', async () => {
    const pool = new UniquePool<Demo>('outside');
    const bank = [
      { id: 'topic-a-en', familyId: 'same-topic', value: { prompt: 'A space observatory' } },
      { id: 'topic-a-ar', familyId: 'same-topic', value: { prompt: 'مرصد فضائي' } },
      { id: 'topic-b', familyId: 'other-topic', value: { prompt: 'An underwater station' } },
    ];
    await pool.draw(bank, () => 0);
    const next = await pool.draw(bank, () => 0);
    expect(next.item.familyId).toBe('other-topic');
  });
  it('starts a new cycle only after all families have been used', async () => {
    const pool = new UniquePool<Demo>('draw');
    const first = await pool.draw(items, () => 0);
    const second = await pool.draw(items, () => 0);
    const third = await pool.draw(items, () => 0);
    const fourth = await pool.draw(items, () => 0);
    expect([first.cycle, second.cycle, third.cycle, fourth.cycle]).toEqual([1, 1, 1, 2]);
    expect(fourth.item.familyId).not.toBe(third.item.familyId);
  });
  it('keeps producing rounds through many complete cycles without exhausting the pool', async () => {
    const pool = new UniquePool<Demo>('outside', 'food');
    const results = [];
    for (let index = 0; index < 120; index += 1) results.push(await pool.draw(items, () => 0));

    expect(results[results.length - 1]?.cycle).toBe(40);
    expect(results.filter(result => result.startedNewCycle)).toHaveLength(39);
    for (let cycle = 1; cycle <= 40; cycle += 1) {
      const cycleItems = results.filter(result => result.cycle === cycle);
      expect(cycleItems).toHaveLength(items.length);
      expect(new Set(cycleItems.map(result => result.item.familyId)).size).toBe(items.length);
    }
    for (let index = 1; index < results.length; index += 1) {
      if (results[index]?.startedNewCycle) {
        expect(results[index]?.item.familyId).not.toBe(results[index - 1]?.item.familyId);
      }
    }
  });

  it('continues cycling even when a valid pack contains only one item', async () => {
    const pool = new UniquePool<Demo>('who');
    const onlyItem = [items[0]!];
    const results = [];
    for (let index = 0; index < 12; index += 1) results.push(await pool.draw(onlyItem, () => 0));

    expect(results[results.length - 1]?.cycle).toBe(12);
    expect(results.every(result => result.item.id === 'one')).toBe(true);
    expect(results.slice(1).every(result => result.startedNewCycle)).toBe(true);
  });

  it('keeps category histories isolated from each other', async () => {
    const food = new UniquePool<Demo>('outside', 'food');
    const drinks = new UniquePool<Demo>('outside', 'drinks');
    const firstFood = await food.draw(items, () => 0);
    const firstDrink = await drinks.draw(items, () => 0);
    const secondFood = await new UniquePool<Demo>('outside', 'food').draw(items, () => 0);
    expect(firstFood.item.id).toBe('one');
    expect(firstDrink.item.id).toBe('one');
    expect(secondFood.item.id).toBe('two');
  });
  it('rejects an empty content pack', async () => {
    const pool = new UniquePool<Demo>('word-chain');
    await expect(pool.draw([])).rejects.toThrow('No content is available');
  });
  it('repairs malformed persisted history instead of trusting its shape', async () => {
    localStorage.setItem('fable.v1.history.charades', JSON.stringify({
      schema: 1, cycle: 'corrupt', usedIds: ['one', null, 7], usedFamilies: 'not-an-array', lastFamily: 42,
    }));
    const pool = new UniquePool<Demo>('charades');
    expect(pool.cycle).toBe(1);
    expect(pool.remaining(items)).toBe(2);
    const next = await pool.draw(items, () => 0);
    expect(next.item.id).toBe('two');
  });
  it('falls back safely when the random source returns a non-finite value', async () => {
    const pool = new UniquePool<Demo>('draw');
    const result = await pool.draw(items, () => Number.NaN);
    expect(result.item.id).toBe('one');
  });
});
