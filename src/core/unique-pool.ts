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

const fresh = (cycle = 1): PoolState => ({schema:1,cycle,usedIds:[],usedFamilies:[],lastFamily:null});
const family = <T,>(item:ContentItem<T>):string => item.familyId || item.id;

export class UniquePool<T> {
  private state: PoolState;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly gameId:GameId) {
    const saved = readStorage<PoolState>(`history.${gameId}`, fresh());
    this.state = saved?.schema === 1 && Array.isArray(saved.usedIds) && Array.isArray(saved.usedFamilies)
      ? saved : fresh();
  }

  draw(items:readonly ContentItem<T>[], random:()=>number=Math.random):Promise<PoolResult<T>> {
    const task = this.queue.then(() => this.drawNow(items, random));
    this.queue = task.then(() => undefined, () => undefined);
    return task;
  }

  private drawNow(source:readonly ContentItem<T>[], random:()=>number):PoolResult<T> {
    const items = [...new Map(source.filter(item=>item.id.trim()).map(item=>[item.id,item])).values()];
    if (!items.length) throw new RangeError('No content is available for this game and language.');
    const used = new Set(this.state.usedIds);
    const families = new Set(this.state.usedFamilies);
    let available = items.filter(item=>!used.has(item.id)&&!families.has(family(item)));
    let startedNewCycle = false;

    if (!available.length) {
      startedNewCycle = true;
      const previous = this.state.lastFamily;
      this.state = fresh(this.state.cycle + 1);
      available = items.filter(item=>family(item)!==previous);
      if (!available.length) available = items;
    }

    const safeRandom = Math.min(0.999999999, Math.max(0, random()));
    const selected = available[Math.floor(safeRandom * available.length)]!;
    const usedIds = [...this.state.usedIds, selected.id];
    const usedFamilies = [...this.state.usedFamilies, family(selected)];
    this.state = {
      schema:1, cycle:this.state.cycle, usedIds, usedFamilies, lastFamily:family(selected),
    };
    writeStorage(`history.${this.gameId}`, this.state);
    const usedSet = new Set(usedFamilies);
    const remaining = items.filter(item=>!usedIds.includes(item.id)&&!usedSet.has(family(item))).length;
    return {item:selected,cycle:this.state.cycle,remaining,total:items.length,startedNewCycle};
  }

  get cycle():number { return this.state.cycle; }
  remaining(items:readonly ContentItem<T>[]):number {
    const used = new Set(this.state.usedIds);
    const families = new Set(this.state.usedFamilies);
    return items.filter(item=>!used.has(item.id)&&!families.has(family(item))).length;
  }

  reset():void {
    this.state = fresh(this.state.cycle + 1);
    writeStorage(`history.${this.gameId}`, this.state);
  }
}