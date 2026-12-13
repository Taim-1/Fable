import type { ContentItem, GameId } from '@/domain/types';
import { readStorage, readLargeStorage, writeLargeStorage } from '@/core/storage';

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
  const usedIds = Array.isArray(candidate.usedIds) ? [...new Set(candidate.usedIds.filter((item): item is string => typeof item === 'string' && item.length > 0))] : [];
  const usedFamilies = Array.isArray(candidate.usedFamilies) ? [...new Set(candidate.usedFamilies.filter((item): item is string => typeof item === 'string' && item.length > 0))] : [];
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
  private source: readonly ContentItem<T>[] | null = null;
  private available: ContentItem<T>[] = [];
  private positions = new Map<string, number>();
  private familyMembers = new Map<string, Set<string>>();
  private totalCount = 0;
  private readonly hydration: Promise<void>;

  constructor(gameId: GameId, scope?: string) {
    this.storageKey = scope ? 'history.' + gameId + '.' + scope : 'history.' + gameId;
    this.state = normalizeState(readStorage<unknown>(this.storageKey, fresh()));
    this.hydration = readLargeStorage<unknown>(this.storageKey, null).then(stored => {
      if (stored !== null) this.state = normalizeState(stored);
    });
  }

  ready(): Promise<void> { return this.hydration; }

  draw(items: readonly ContentItem<T>[], random: () => number = Math.random): Promise<PoolResult<T>> {
    const task = this.queue.then(async () => { await this.hydration; return this.drawNow(items, random); });
    this.queue = task.then(() => undefined, () => undefined);
    return task;
  }

  private prepare(source: readonly ContentItem<T>[], excludeFamily: string | null = null): void {
    const uniqueById = new Map<string, ContentItem<T>>();
    for (const item of source) {
      if (typeof item.id !== 'string' || item.id.trim().length === 0 || uniqueById.has(item.id)) continue;
      uniqueById.set(item.id, item);
    }
    const unique = [...uniqueById.values()];
    if (!unique.length) throw new RangeError('No content is available for this game and language.');
    this.totalCount = new Set(unique.map(family)).size;

    const usedIds = new Set(this.state.usedIds);
    const usedFamilies = new Set(this.state.usedFamilies);
    this.available = unique.filter(item =>
      !usedIds.has(item.id)
      && !usedFamilies.has(family(item))
      && family(item) !== excludeFamily,
    );
    this.positions = new Map(this.available.map((item, index) => [item.id, index]));
    this.familyMembers = new Map();
    for (const item of this.available) {
      const key = family(item);
      const members = this.familyMembers.get(key) ?? new Set<string>();
      members.add(item.id);
      this.familyMembers.set(key, members);
    }
    this.source = source;
  }

  private removeAvailable(item: ContentItem<T>): void {
    const memberIds = this.familyMembers.get(family(item));
    if (!memberIds) return;
    for (const id of memberIds) {
      const index = this.positions.get(id);
      if (index === undefined) continue;
      const lastIndex = this.available.length - 1;
      const last = this.available[lastIndex]!;
      if (index !== lastIndex) {
        this.available[index] = last;
        this.positions.set(last.id, index);
      }
      this.available.pop();
      this.positions.delete(id);
    }
    this.familyMembers.delete(family(item));
  }

  private async drawNow(source: readonly ContentItem<T>[], random: () => number): Promise<PoolResult<T>> {
    if (this.source !== source) this.prepare(source);
    if (!this.available.length) {
      const previous = this.state.lastFamily;
      this.state = fresh(this.state.cycle + 1);
      this.prepare(source, previous);
      if (!this.available.length) this.prepare(source);
      if (!this.available.length) throw new RangeError('No content is available for this game and language.');
      const selected = this.available[randomIndex(this.available.length, random)]!;
      this.removeAvailable(selected);
      await this.commit(selected);
      return { item: selected, cycle: this.state.cycle, remaining: this.familyMembers.size, total: this.totalCount, startedNewCycle: true };
    }

    const selected = this.available[randomIndex(this.available.length, random)]!;
    this.removeAvailable(selected);
    await this.commit(selected);
    return { item: selected, cycle: this.state.cycle, remaining: this.familyMembers.size, total: this.totalCount, startedNewCycle: false };
  }

  private async commit(selected: ContentItem<T>): Promise<void> {
    const selectedFamily = family(selected);
    // When the item ID is its own family key, usedFamilies already blocks that ID.
    // Avoid persisting the same identifier twice for large offline content packs.
    const usedIds = selectedFamily === selected.id
      ? this.state.usedIds
      : [...this.state.usedIds, selected.id];
    const usedFamilies = [...this.state.usedFamilies, selectedFamily];
    this.state = { schema: 1, cycle: this.state.cycle, usedIds, usedFamilies, lastFamily: selectedFamily };
    await writeLargeStorage(this.storageKey, this.state);
  }

  get cycle(): number { return this.state.cycle; }

  remaining(items: readonly ContentItem<T>[]): number {
    if (this.source === items) return this.familyMembers.size;
    const used = new Set(this.state.usedIds);
    const families = new Set(this.state.usedFamilies);
    return new Set(items
      .filter(item => !used.has(item.id) && !families.has(family(item)))
      .map(item => family(item))).size;
  }

  reset(): Promise<void> {
    const task = this.queue.then(async () => {
      await this.hydration;
      this.state = fresh(this.state.cycle + 1);
      this.source = null;
      this.available = [];
      this.positions.clear();
      this.familyMembers.clear();
      this.totalCount = 0;
      await writeLargeStorage(this.storageKey, this.state);
    });
    this.queue = task.then(() => undefined, () => undefined);
    return task;
  }
}
