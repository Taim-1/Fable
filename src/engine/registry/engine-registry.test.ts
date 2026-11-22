import { describe, expect, it, vi } from 'vitest';
import { EngineRegistry, type EngineContract } from './engine-registry';

interface TestEngines {
  theme: EngineContract;
  audio: EngineContract;
}

function createEngine(): EngineContract {
  return { initialize: vi.fn(async () => undefined), destroy: vi.fn() };
}

describe('EngineRegistry', () => {
  it('registers and retrieves engines by their typed key', () => {
    const registry = new EngineRegistry<TestEngines>();
    const theme = createEngine();
    registry.register('theme', theme);

    expect(registry.get('theme')).toBe(theme);
    expect(registry.has('theme')).toBe(true);
    expect(registry.keys()).toEqual(['theme']);
    expect(registry.size).toBe(1);
  });

  it('rejects duplicate engine keys', () => {
    const registry = new EngineRegistry<TestEngines>();
    registry.register('theme', createEngine());
    expect(() => registry.register('theme', createEngine())).toThrow('already registered');
  });

  it('unregisters one engine without affecting others', () => {
    const registry = new EngineRegistry<TestEngines>();
    registry.register('theme', createEngine());
    registry.register('audio', createEngine());

    expect(registry.unregister('theme')).toBe(true);
    expect(registry.unregister('theme')).toBe(false);
    expect(registry.has('audio')).toBe(true);
    expect(registry.size).toBe(1);
  });

  it('clears all registrations without invoking lifecycle methods', () => {
    const registry = new EngineRegistry<TestEngines>();
    const engine = createEngine();
    registry.register('theme', engine);
    registry.clear();

    expect(registry.size).toBe(0);
    expect(engine.destroy).not.toHaveBeenCalled();
  });
});
