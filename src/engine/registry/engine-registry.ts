import type { EngineContract, EngineMapShape } from './engine-contract';

export class EngineRegistry<T extends EngineMapShape<T>> {
  private readonly engines = new Map<keyof T, T[keyof T]>();

  register<K extends keyof T>(key: K, engine: T[K]): void {
    if (this.engines.has(key)) {
      throw new Error(`Engine "${String(key)}" is already registered.`);
    }
    this.engines.set(key, engine);
  }

  get<K extends keyof T>(key: K): T[K] | undefined {
    return this.engines.get(key) as T[K] | undefined;
  }

  has(key: keyof T): boolean {
    return this.engines.has(key);
  }

  keys(): (keyof T)[] {
    return [...this.engines.keys()];
  }

  unregister(key: keyof T): boolean {
    return this.engines.delete(key);
  }

  clear(): void {
    this.engines.clear();
  }

  get size(): number {
    return this.engines.size;
  }
}

export type { EngineContract };
