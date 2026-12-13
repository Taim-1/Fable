import type { ContentCard, ContentItem } from '@/domain/types';
import { UniquePool } from '@/core/unique-pool';
import {
  OUTSIDE_CATEGORIES,
  type OutsideCategoryId,
} from '@/data/outside-categories';
import {
  getOutsideCategoryPackStatus,
  loadOutsideCategoryBank,
  OUTSIDE_TARGET_PER_CATEGORY,
  releaseOutsideCategoryBank,
  setOutsideAllSelectionStatus,
} from '@/data/outside-loader';

interface CachedCategory {
  readonly items: readonly ContentItem<ContentCard>[];
  readonly pool: UniquePool<ContentCard>;
  remaining: number;
  lastUsed: number;
}

export interface OutsideAllDraw {
  readonly item: ContentItem<ContentCard>;
  readonly category: OutsideCategoryId;
  readonly cycle: number;
  readonly remaining: number;
  readonly total: number;
  readonly startedNewCycle: boolean;
}

export interface OutsideAllPoolOptions {
  readonly categories?: readonly OutsideCategoryId[];
  readonly batchSize?: number;
  readonly cacheSize?: number;
  readonly targetPerCategory?: number;
  readonly random?: () => number;
  readonly loadCategory?: (id: OutsideCategoryId) => Promise<readonly ContentItem<ContentCard>[]>;
  readonly releaseCategory?: (id: OutsideCategoryId) => void;
}

function safeSample(random: () => number): number {
  const value = random();
  return Number.isFinite(value) ? Math.max(0, Math.min(0.999999999, value)) : 0;
}

/**
 * Streams the virtual All selection through category packs. Only a small LRU of
 * parsed packs is retained; usage history is persisted by one UniquePool per
 * category, so no 100k object array is constructed.
 */
export class OutsideAllPool {
  private readonly categories: readonly OutsideCategoryId[];
  private readonly batchSize: number;
  private readonly cacheSize: number;
  private readonly targetPerCategory: number;
  private readonly random: () => number;
  private readonly loadCategory: (id: OutsideCategoryId) => Promise<readonly ContentItem<ContentCard>[]>;
  private readonly releaseCategory: (id: OutsideCategoryId) => void;
  private readonly remainingByCategory = new Map<OutsideCategoryId, number>();
  private readonly visited = new Set<OutsideCategoryId>();
  private readonly loaded = new Map<OutsideCategoryId, CachedCategory>();
  private currentCategory: OutsideCategoryId | null = null;
  private drawsInBatch = 0;
  private lastCategory: OutsideCategoryId | null = null;
  private accessSequence = 0;
  private cycle = 1;
  private queue: Promise<unknown> = Promise.resolve();
  private disposed = false;

  constructor(options: OutsideAllPoolOptions = {}) {
    this.categories = options.categories ?? OUTSIDE_CATEGORIES.map(category => category.id);
    this.batchSize = Math.max(1, Math.floor(options.batchSize ?? 12));
    this.cacheSize = Math.max(1, Math.floor(options.cacheSize ?? 2));
    this.targetPerCategory = Math.max(1, Math.floor(options.targetPerCategory ?? OUTSIDE_TARGET_PER_CATEGORY));
    this.random = options.random ?? Math.random;
    this.loadCategory = options.loadCategory ?? loadOutsideCategoryBank;
    this.releaseCategory = options.releaseCategory ?? releaseOutsideCategoryBank;
  }

  get residentPackCount(): number {
    return this.loaded.size;
  }

  draw(): Promise<OutsideAllDraw> {
    const task = this.queue.then(() => this.drawNow());
    this.queue = task.then(() => undefined, () => undefined);
    return task;
  }

  dispose(): void {
    this.disposed = true;
    for (const id of this.loaded.keys()) this.releaseCategory(id);
    this.loaded.clear();
    this.currentCategory = null;
  }

  private chooseCategory(): OutsideCategoryId | null {
    const candidates = this.categories.filter(id => {
      if (this.remainingByCategory.has(id)) return (this.remainingByCategory.get(id) ?? 0) > 0;
      return !this.visited.has(id);
    });
    if (!candidates.length) return null;

    const alternatives = candidates.filter(id => id !== this.lastCategory);
    const choices = alternatives.length ? alternatives : candidates;
    const weights = choices.map(id => Math.max(1, this.remainingByCategory.get(id) ?? this.targetPerCategory));
    const totalWeight = weights.reduce((sum, value) => sum + value, 0);
    let cursor = safeSample(this.random) * totalWeight;
    for (let index = 0; index < choices.length; index += 1) {
      cursor -= weights[index]!;
      if (cursor < 0) return choices[index]!;
    }
    return choices[choices.length - 1]!;
  }

  private async getCategory(id: OutsideCategoryId): Promise<CachedCategory> {
    const existing = this.loaded.get(id);
    if (existing) {
      existing.lastUsed = ++this.accessSequence;
      return existing;
    }

    const items = await this.loadCategory(id);
    if (this.disposed) {
      this.releaseCategory(id);
      throw new Error('Outside All pool was disposed while loading a category.');
    }
    const pool = new UniquePool<ContentCard>('outside', id);
    await pool.ready();
    const cached: CachedCategory = {
      items,
      pool,
      remaining: pool.remaining(items),
      lastUsed: ++this.accessSequence,
    };
    this.visited.add(id);
    this.remainingByCategory.set(id, cached.remaining);
    this.loaded.set(id, cached);
    this.updateStatus();
    this.evictOverflow(id);
    return cached;
  }

  private evictOverflow(keep: OutsideCategoryId): void {
    while (this.loaded.size > this.cacheSize) {
      let oldestId: OutsideCategoryId | null = null;
      let oldestAccess = Number.POSITIVE_INFINITY;
      for (const [id, value] of this.loaded) {
        if (id === keep || id === this.currentCategory) continue;
        if (value.lastUsed < oldestAccess) {
          oldestId = id;
          oldestAccess = value.lastUsed;
        }
      }
      if (!oldestId) return;
      this.loaded.delete(oldestId);
      this.releaseCategory(oldestId);
    }
  }

  private updateStatus(): void {
    const statuses = this.categories.map(getOutsideCategoryPackStatus);
    if (statuses.some(status => status === 'starter')) {
      setOutsideAllSelectionStatus('starter');
    } else if (statuses.every(status => status === 'complete')) {
      setOutsideAllSelectionStatus('complete');
    } else {
      setOutsideAllSelectionStatus('loading');
    }
  }

  private async resetAllCategories(): Promise<void> {
    for (const id of this.categories) {
      await new UniquePool<ContentCard>('outside', id).reset();
    }
    for (const id of this.loaded.keys()) this.releaseCategory(id);
    this.loaded.clear();
    this.remainingByCategory.clear();
    this.visited.clear();
    this.currentCategory = null;
    this.drawsInBatch = 0;
    this.lastCategory = null;
    this.cycle += 1;
  }

  private estimatedRemaining(): number {
    let count = 0;
    for (const id of this.categories) {
      count += this.remainingByCategory.has(id)
        ? this.remainingByCategory.get(id) ?? 0
        : this.targetPerCategory;
    }
    return count;
  }

  private async drawNow(): Promise<OutsideAllDraw> {
    if (this.disposed) throw new Error('Outside All pool is disposed.');
    let startedNewCycle = false;

    for (let attempts = 0; attempts <= this.categories.length; attempts += 1) {
      let category = this.currentCategory;
      const currentRemaining = category ? this.remainingByCategory.get(category) ?? 0 : 0;
      if (!category || currentRemaining <= 0 || this.drawsInBatch >= this.batchSize) {
        this.currentCategory = null;
        this.drawsInBatch = 0;
        category = this.chooseCategory();
      }

      if (!category) {
        await this.resetAllCategories();
        startedNewCycle = true;
        category = this.chooseCategory();
      }
      if (!category) throw new RangeError('No Outside the Story category is available.');

      const cached = await this.getCategory(category);
      if (cached.remaining <= 0) {
        this.remainingByCategory.set(category, 0);
        this.currentCategory = null;
        continue;
      }

      const result = await cached.pool.draw(cached.items, this.random);
      cached.remaining = result.remaining;
      cached.lastUsed = ++this.accessSequence;
      this.remainingByCategory.set(category, result.remaining);
      this.lastCategory = category;
      this.currentCategory = result.remaining > 0 ? category : null;
      this.drawsInBatch = this.currentCategory ? this.drawsInBatch + 1 : 0;
      this.evictOverflow(category);

      return {
        item: result.item,
        category,
        cycle: this.cycle,
        remaining: this.estimatedRemaining(),
        total: this.categories.length * this.targetPerCategory,
        startedNewCycle,
      };
    }

    throw new RangeError('No unused Outside the Story entries remain in the current cycle.');
  }
}
