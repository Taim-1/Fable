import { describe, expect, it, vi } from 'vitest';
import type { GameEngine, Seat } from '@/core/game-engine';
import { LocalTransport } from '@/core/local-transport';

interface State {
  readonly count: number;
  readonly secret: string;
}

type Action = { readonly type: 'increment' } | { readonly type: 'reject' };
interface Viewer {
  readonly seatId: string;
}
interface View {
  readonly count: number;
  readonly ownSecret?: string;
}

const seats: readonly Seat[] = [
  { id: 'seat-a', playerId: 'player-a', deviceId: 'device-1' },
  { id: 'seat-b', playerId: 'player-b', deviceId: 'device-1' },
];

const engine: GameEngine<null, State, Action, Viewer, View> = {
  init: () => ({ count: 0, secret: 'private-value' }),
  reduce: (state, action, context) => {
    if (action.type === 'reject') {
      return { ok: false, error: { code: 'invalid-action', message: 'Rejected.' } };
    }
    if (context.seat.id !== 'seat-a') {
      return { ok: false, error: { code: 'not-authorized', message: 'Not this seat.' } };
    }
    return { ok: true, value: { ...state, count: state.count + 1 } };
  },
  view: (state, viewer) => ({
    count: state.count,
    ...(viewer.seatId === 'seat-a' ? { ownSecret: state.secret } : {}),
  }),
};

describe('LocalTransport', () => {
  it('keeps raw state private and returns viewer-specific projections', () => {
    const transport = new LocalTransport(engine, null, () => 0.5, seats);
    expect(transport.getView({ seatId: 'seat-a' })).toEqual({
      count: 0,
      ownSecret: 'private-value',
    });
    expect(transport.getView({ seatId: 'seat-b' })).toEqual({ count: 0 });
    expect(JSON.stringify(transport.getView({ seatId: 'seat-b' }))).not.toContain('private-value');
    expect('state' in transport).toBe(false);
  });

  it('accepts a valid action and publishes a revision without exposing state', () => {
    const transport = new LocalTransport(engine, null, () => 0.5, seats);
    const listener = vi.fn();
    transport.subscribe(listener);

    expect(transport.dispatch('seat-a', { type: 'increment' }, 100)).toEqual({
      ok: true,
      value: undefined,
    });
    expect(transport.revision).toBe(1);
    expect(listener).toHaveBeenCalledWith(1);
    expect(transport.getView({ seatId: 'seat-a' }).count).toBe(1);
  });

  it('rejects unknown seats and invalid timestamps without changing state', () => {
    const transport = new LocalTransport(engine, null, () => 0.5, seats);
    expect(transport.dispatch('missing', { type: 'increment' }, 100).ok).toBe(false);
    expect(transport.dispatch('seat-a', { type: 'increment' }, Number.NaN).ok).toBe(false);
    expect(transport.revision).toBe(0);
    expect(transport.getView({ seatId: 'seat-a' }).count).toBe(0);
  });

  it('does not publish revisions for engine-rejected actions', () => {
    const transport = new LocalTransport(engine, null, () => 0.5, seats);
    const listener = vi.fn();
    transport.subscribe(listener);

    expect(transport.dispatch('seat-a', { type: 'reject' }, 100).ok).toBe(false);
    expect(transport.revision).toBe(0);
    expect(listener).not.toHaveBeenCalled();
  });

  it('isolates subscriber failures from accepted actions', () => {
    const transport = new LocalTransport(engine, null, () => 0.5, seats);
    transport.subscribe(() => {
      throw new Error('subscriber failure');
    });

    expect(transport.dispatch('seat-a', { type: 'increment' }, 100).ok).toBe(true);
    expect(transport.revision).toBe(1);
  });

  it('requires complete unique seat identities', () => {
    expect(() => new LocalTransport(engine, null, () => 0.5, [
      seats[0]!,
      seats[0]!,
    ])).toThrow(TypeError);
  });
});
