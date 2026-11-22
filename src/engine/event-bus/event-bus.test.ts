import { describe, expect, it, vi } from 'vitest';
import { EventBus } from './event-bus';

describe('EventBus', () => {
  it('delivers typed events only to matching listeners', () => {
    const bus = new EventBus();
    const onTheme = vi.fn();
    const onScreen = vi.fn();
    bus.on('theme:change', onTheme);
    bus.on('screen:change', onScreen);

    bus.emit('theme:change', { themeId: 'royalGold' });

    expect(onTheme).toHaveBeenCalledWith({ themeId: 'royalGold' });
    expect(onScreen).not.toHaveBeenCalled();
  });

  it('returns an idempotent unsubscribe function', () => {
    const bus = new EventBus();
    const listener = vi.fn();
    const unsubscribe = bus.on('timer:end', listener);
    unsubscribe();
    unsubscribe();
    bus.emit('timer:end', { timerId: 'round-clock' });

    expect(listener).not.toHaveBeenCalled();
    expect(bus.listenerCount()).toBe(0);
  });

  it('uses a snapshot when listeners subscribe or unsubscribe during delivery', () => {
    const bus = new EventBus();
    const calls: string[] = [];
    let unsubscribeSecond = (): void => undefined;
    bus.on('app:pause', () => {
      calls.push('first');
      unsubscribeSecond();
      bus.on('app:pause', () => calls.push('late'));
    });
    unsubscribeSecond = bus.on('app:pause', () => calls.push('second'));

    bus.emit('app:pause', { at: 1 });
    expect(calls).toEqual(['first', 'second']);

    calls.length = 0;
    bus.emit('app:pause', { at: 2 });
    expect(calls).toEqual(['first', 'late']);
  });

  it('isolates listener failures and continues dispatching', () => {
    const onError = vi.fn();
    const bus = new EventBus(onError);
    const laterListener = vi.fn();
    const failure = new Error('listener failed');
    bus.on('player:add', () => { throw failure; });
    bus.on('player:add', laterListener);

    expect(() => bus.emit('player:add', { playerId: 'p1', name: 'Alex' })).not.toThrow();
    expect(onError).toHaveBeenCalledWith(failure, 'player:add');
    expect(laterListener).toHaveBeenCalledOnce();
  });

  it('does not let a failing error reporter break event delivery', () => {
    const bus = new EventBus(() => { throw new Error('reporter failed'); });
    const listener = vi.fn();
    bus.on('timer:end', () => { throw new Error('listener failed'); });
    bus.on('timer:end', listener);
    bus.emit('timer:end', { timerId: 't1' });
    expect(listener).toHaveBeenCalledOnce();
  });

  it('clears one event or all listeners', () => {
    const bus = new EventBus();
    bus.on('theme:change', vi.fn());
    bus.on('screen:change', vi.fn());
    bus.clear('theme:change');
    expect(bus.listenerCount('theme:change')).toBe(0);
    expect(bus.listenerCount()).toBe(1);
    bus.clear();
    expect(bus.listenerCount()).toBe(0);
  });
});
