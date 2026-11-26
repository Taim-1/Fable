import type { ContentItem, GameId } from '@/domain/types';
import { readStorage, writeStorage } from '@/core/storage';

interface PoolState {
  readonly schema: 1;
  readonly cycle: number;
  readonly usedIds: readonly string[];
  readonly usedFamilies: readonly string[];
  readonly lastFamily: string | null;
}
export interface PoolResult<T> {
  readonly item: ContentItem<T>;
  readonly cycle: number;
  readonly remaining: number;
  readonly total: number;
  readonly startedNewCycle: boolean;
}
const fresh = (cycle = 1): PoolState => ({ schema: 1, cycle, usedIds: [], usedFamilies: [], lastFamily: null });
const family = <T,>(item: ContentItem<T>): string =>
  typeof item.familyId === 'string' && item.familyId.trim() ? item.familyId : item.id;

function normalizeState(value: unknown): PoolState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return fresh();
  const candidate = value as Record<string, unknown>;
  if (candidate.schema !== 1) return fresh();
  const cycle = Number.isSafeInteger(candidate.cycle) && (candidate.cycle as number) > 0 ? candidate.cycle as number : 1;
  const usedIds = Array.isArray(candidate.usedIds) ? candidate.usedIds.filter((item): item is string => typeof item === 'string' && item.length > 0) : [];
  const usedFamilies = Array.isArray(candidate.usedFamilies) ? candidate.usedFamilies.filter((item): item is string => typeof item === 'string' && item.length > 0) : [];
  const lastFamily = typeof candidate.lastFamily === 'string' && candidate.lastFamily.length > 0 ? candidate.lastFamily : null;
  return { schema: 1, cycle, usedIds, usedFamilies, lastFamily };
}

function randomIndex(length: number, random: () => number): number {
  const sample = random();
  const safe = Number.isFinite(sample) ? Math.max(0, Math.min(0.999999999, sample)) : 0;
  return Math.floor(safe * length);
}

export class UniquePool<T> {
  private state: PoolState;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly storageKey: string;

  constructor(gameId: GameId, scope?: string) {
    this.storageKey = scope ? 'history.' + gameId + '.' + scope : 'history.' + gameId;
    this.state = normalizeState(readStorage<unknown>(this.storageKey, fresh()));
  }

  draw(items: readonly ContentItem<T>[], random: () => number = Math.random): Promise<PoolResult<T>> {
    const task = this.queue.then(() => this.drawNow(items, random));
    this.queue = task.then(() => undefined, () => undefined);
    return task;
  }

  private drawNow(source: readonly ContentItem<T>[], random: () => number): PoolResult<T> {
    const items = [...new Map(source
      .filter(item => typeof item.id === 'string' && item.id.trim().length > 0)
      .map(item => [item.id, item])).values()];
    if (!items.length) throw new RangeError('No content is available for this game and language.');

    const used = new Set(this.state.usedIds);
    const families = new Set(this.state.usedFamilies);
    let available = items.filter(item => !used.has(item.id) && !families.has(family(item)));
    let startedNewCycle = false;
    if (!available.length) {
      startedNewCycle = true;
      const previous = this.state.lastFamily;
      this.state = fresh(this.state.cycle + 1);
      available = items.filter(item => family(item) !== previous);
      if (!available.length) available = items;
    }

    const selected = available[randomIndex(available.length, random)]!;
    const usedIds = [...this.state.usedIds, selected.id];
    const usedFamilies = [...this.state.usedFamilies, family(selected)];
    this.state = { schema: 1, cycle: this.state.cycle, usedIds, usedFamilies, lastFamily: family(selected) };
    writeStorage(this.storageKey, this.state);

    const usedSet = new Set(usedFamilies);
    const usedIdSet = new Set(usedIds);
    const remaining = items.filter(item => !usedIdSet.has(item.id) && !usedSet.has(family(item))).length;
    return { item: selected, cycle: this.state.cycle, remaining, total: items.length, startedNewCycle };
  }

  get cycle(): number { return this.state.cycle; }

  remaining(items: readonly ContentItem<T>[]): number {
    const used = new Set(this.state.usedIds);
    const families = new Set(this.state.usedFamilies);
    return items.filter(item => !used.has(item.id) && !families.has(family(item))).length;
  }

  reset(): void {
    this.state = fresh(this.state.cycle + 1);
    writeStorage(this.storageKey, this.state);
  }
}
