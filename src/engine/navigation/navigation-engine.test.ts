import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '@/engine/event-bus/event-bus';
import type { BackInputAdapter } from '@/engine/navigation/back-input-adapter';
import type { NavigationParams } from '@/types/navigation';
import { NavigationEngine } from './navigation-engine';

describe('NavigationEngine', () => {
  let events: EventBus;

  beforeEach(() => {
    events = new EventBus();
  });

  it('starts with one root screen and never empties the screen stack', () => {
    const engine = new NavigationEngine({ events });

    expect(engine.getCurrentScreen().screenId).toBe('home');
    expect(engine.getSnapshot().screenStack).toHaveLength(1);
    expect(engine.canGoBack()).toBe(false);
    expect(engine.pop()).toBe(false);
    expect(engine.getSnapshot().screenStack).toHaveLength(1);
  });

  it('pushes screens and pops them in last-in-first-out order', () => {
    const engine = new NavigationEngine({ events });
    engine.push('settings');
    engine.push('about', { source: 'settings' });

    expect(engine.getCurrentScreen().screenId).toBe('about');
    expect(engine.pop()).toBe(true);
    expect(engine.getCurrentScreen().screenId).toBe('settings');
    expect(engine.pop()).toBe(true);
    expect(engine.getCurrentScreen().screenId).toBe('home');
    expect(engine.pop()).toBe(false);
  });

  it('replaces only the active screen and preserves its parent', () => {
    const engine = new NavigationEngine({ events });
    engine.push('settings');
    engine.replace('theme-gallery');

    expect(engine.getSnapshot().screenStack.map((entry) => entry.screenId))
      .toEqual(['home', 'theme-gallery']);
  });

  it('resets the screen stack and clears every modal', () => {
    const engine = new NavigationEngine({ events });
    engine.push('settings');
    engine.presentModal('confirm');
    engine.presentModal('help');

    engine.reset('home');

    expect(engine.getSnapshot().screenStack.map((entry) => entry.screenId)).toEqual(['home']);
    expect(engine.getSnapshot().modalStack).toHaveLength(0);
    expect(engine.canGoBack()).toBe(false);
  });

  it('unified back closes the top modal before popping a screen', () => {
    const engine = new NavigationEngine({ events });
    engine.push('settings');
    engine.presentModal('first');
    engine.presentModal('second');

    expect(engine.pop()).toBe(true);
    expect(engine.getCurrentModal()?.modalId).toBe('first');
    expect(engine.getCurrentScreen().screenId).toBe('settings');

    expect(engine.pop()).toBe(true);
    expect(engine.getSnapshot().modalStack).toHaveLength(0);
    expect(engine.getCurrentScreen().screenId).toBe('settings');

    expect(engine.pop()).toBe(true);
    expect(engine.getCurrentScreen().screenId).toBe('home');
  });

  it('dismissModal never falls through to the screen stack', () => {
    const engine = new NavigationEngine({ events });
    engine.push('settings');

    expect(engine.dismissModal()).toBe(false);
    expect(engine.getCurrentScreen().screenId).toBe('settings');
    expect(engine.getSnapshot().screenStack).toHaveLength(2);
  });

  it('emits screen:change for screen transitions but not modal transitions', () => {
    const engine = new NavigationEngine({ events });
    const listener = vi.fn();
    events.on('screen:change', listener);

    engine.push('settings');
    engine.presentModal('confirm');
    engine.pop();
    engine.pop();
    engine.replace('about');

    expect(listener.mock.calls.map((call) => call[0])).toEqual([
      { screenId: 'settings' },
      { screenId: 'home' },
      { screenId: 'about' },
    ]);
  });

  it('clones and freezes JSON navigation parameters', () => {
    const engine = new NavigationEngine({ events });
    const source = { player: { name: 'Ari' }, values: [1, 2] };
    const entry = engine.push('game', source);

    source.player.name = 'Changed';

    expect(entry.params.player).toEqual({ name: 'Ari' });
    expect(Object.isFrozen(entry.params)).toBe(true);
    expect(Object.isFrozen(entry.params.player)).toBe(true);
  });

  it('rejects invalid ids and circular navigation parameters', () => {
    const engine = new NavigationEngine({ events });
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect(() => engine.push('   ')).toThrow(TypeError);
    expect(() => engine.presentModal('')).toThrow(TypeError);
    expect(() => engine.push('game', circular as NavigationParams)).toThrow(TypeError);
  });

  it('attaches back adapters once and detaches them on destroy', async () => {
    let backHandler: (() => boolean) | undefined;
    const detach = vi.fn();
    const adapter: BackInputAdapter = {
      start: (onBack) => {
        backHandler = onBack;
        return detach;
      },
    };
    const engine = new NavigationEngine({ events, backAdapters: [adapter] });

    await engine.initialize();
    await engine.initialize();
    expect(engine.getSnapshot().initialized).toBe(true);
    expect(backHandler?.()).toBe(false);

    engine.push('settings');
    expect(backHandler?.()).toBe(true);
    expect(engine.getCurrentScreen().screenId).toBe('home');

    engine.destroy();
    engine.destroy();
    expect(detach).toHaveBeenCalledTimes(1);
    expect(engine.getSnapshot().initialized).toBe(false);
  });

  it('routes unhandled back actions to the injected root handler', async () => {
    let handleBack: (() => boolean) | undefined;
    let handleUnhandled: (() => void) | undefined;
    const rootBack = vi.fn();
    const adapter: BackInputAdapter = {
      start: (onBack, onUnhandledBack) => {
        handleBack = onBack;
        handleUnhandled = onUnhandledBack;
        return () => undefined;
      },
    };
    const engine = new NavigationEngine({ events, backAdapters: [adapter], onUnhandledBack: rootBack });

    await engine.initialize();
    expect(handleBack?.()).toBe(false);
    handleUnhandled?.();
    expect(rootBack).toHaveBeenCalledTimes(1);
  });

  it('isolates subscriber and adapter failures', async () => {
    const errors: unknown[] = [];
    const brokenAdapter: BackInputAdapter = {
      start: () => { throw new Error('adapter failed'); },
    };
    const engine = new NavigationEngine({
      events,
      backAdapters: [brokenAdapter],
      onError: (error) => errors.push(error),
    });

    engine.subscribe(() => { throw new Error('subscriber failed'); });
    await engine.initialize();
    engine.push('settings');

    expect(errors.map((error) => error instanceof Error ? error.message : String(error))).toEqual([
      'adapter failed',
      'subscriber failed',
      'subscriber failed',
    ]);
    expect(engine.getCurrentScreen().screenId).toBe('settings');
  });
});
