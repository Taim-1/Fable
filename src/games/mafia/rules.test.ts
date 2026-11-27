import { describe, expect, it } from 'vitest';
import { assignMafiaRoles, determineMafiaWinner, resolveMafiaTargetVote, resolveNight, resolveTownVote, shuffle, tallyVotes } from '@/games/mafia/rules';
import type { Player } from '@/domain/types';

const players: Player[] = Array.from({ length: 18 }, (_, index) => ({ id: 'p' + (index + 1), name: 'Player ' + (index + 1) }));

describe('Mafia rules', () => {
  it('assigns a complete, unique role set for every supported player count', () => {
    for (let count = 4; count <= 18; count += 1) {
      const assignments = assignMafiaRoles(players.slice(0, count), () => 0);
      expect(assignments).toHaveLength(count);
      expect(new Set(assignments.map(item => item.playerId)).size).toBe(count);
      expect(assignments.filter(item => item.role === 'mafia')).toHaveLength(count < 7 ? 1 : count < 11 ? 2 : 3);
      expect(assignments.filter(item => item.role === 'doctor')).toHaveLength(1);
      expect(assignments.filter(item => item.role === 'detective')).toHaveLength(1);
    }
  });
  it('rejects a player count below the game minimum', () => {
    expect(() => assignMafiaRoles(players.slice(0, 3))).toThrow(RangeError);
  });
  it('rejects counts above the supported maximum and duplicate player IDs', () => {
    expect(() => assignMafiaRoles([...players, { id: 'p19', name: 'Player 19' }])).toThrow(RangeError);
    expect(() => assignMafiaRoles([{ id: 'same', name: 'One' }, { id: 'same', name: 'Two' }, ...players.slice(2, 4)])).toThrow(TypeError);
  });
  it('prevents a night elimination when the doctor saves the target', () => {
    expect(resolveNight('p2', 'p2', players.map(item => item.id))).toEqual({ eliminatedPlayerId: null, saved: true });
  });
  it('eliminates a living target when they are not saved', () => {
    expect(resolveNight('p2', null, ['p1', 'p2'])).toEqual({ eliminatedPlayerId: 'p2', saved: false });
  });
  it('ignores a target who is already out of the game', () => {
    expect(resolveNight('p9', 'p9', ['p1', 'p2'])).toEqual({ eliminatedPlayerId: null, saved: false });
  });
  it('ends the game when the town has eliminated every Mafia member', () => {
    const roles = [
      { playerId: 'p1', role: 'mafia' as const },
      { playerId: 'p2', role: 'doctor' as const },
      { playerId: 'p3', role: 'citizen' as const },
      { playerId: 'p4', role: 'detective' as const },
    ];
    expect(determineMafiaWinner(roles, ['p2', 'p3', 'p4'])).toBe('town');
  });
  it('ends the game when Mafia reaches parity with the town', () => {
    const roles = [
      { playerId: 'p1', role: 'mafia' as const },
      { playerId: 'p2', role: 'mafia' as const },
      { playerId: 'p3', role: 'citizen' as const },
      { playerId: 'p4', role: 'doctor' as const },
    ];
    expect(determineMafiaWinner(roles, ['p1', 'p2', 'p3', 'p4'])).toBe('mafia');
  });
  it('requires every living Mafia member to vote for a living non-Mafia target', () => {
    expect(resolveMafiaTargetVote(['p3', 'p3'], ['p1', 'p2', 'p3', 'p4'], ['p1', 'p2']))
      .toEqual({ targetPlayerId: 'p3', tied: false, counts: { p3: 2 } });
    expect(() => resolveMafiaTargetVote(['p3'], ['p1', 'p2', 'p3', 'p4'], ['p1', 'p2']))
      .toThrow(RangeError);
    expect(() => resolveMafiaTargetVote(['p2', 'p3'], ['p1', 'p2', 'p3', 'p4'], ['p1', 'p2']))
      .toThrow(TypeError);
    expect(() => resolveMafiaTargetVote(['p4', 'p4'], ['p1', 'p2', 'p3'], ['p1', 'p2']))
      .toThrow(TypeError);
  });
  it('does not select a target when living Mafia votes are tied', () => {
    expect(resolveMafiaTargetVote(['p3', 'p4'], ['p1', 'p2', 'p3', 'p4'], ['p1', 'p2']))
      .toEqual({ targetPlayerId: null, tied: true, counts: { p3: 1, p4: 1 } });
  });
  it('requires each living player to vote once for another living player', () => {
    expect(resolveTownVote(['p1', 'p2', 'p3'], ['p2', 'p1', 'p2'], ['p1', 'p2', 'p3']))
      .toEqual({ winner: 'p2', tied: false });
    expect(() => resolveTownVote(['p1', 'p2'], ['p2', 'p1'], ['p1', 'p2', 'p3']))
      .toThrow(RangeError);
    expect(() => resolveTownVote(['p1', 'p1', 'p3'], ['p2', 'p1', 'p2'], ['p1', 'p2', 'p3']))
      .toThrow(TypeError);
    expect(() => resolveTownVote(['p1', 'p2', 'p3'], ['p1', 'p1', 'p2'], ['p1', 'p2', 'p3']))
      .toThrow(TypeError);
  });
  it('keeps daytime votes tied when the highest target counts match', () => {
    expect(resolveTownVote(['p1', 'p2', 'p3', 'p4'], ['p2', 'p1', 'p4', 'p3'], ['p1', 'p2', 'p3', 'p4']))
      .toEqual({ winner: null, tied: true });
  });
  it('reports a tie instead of randomly eliminating a player', () => {
    expect(tallyVotes(['a', 'b'])).toEqual({ winner: null, tied: true });
  });
  it('returns a clear winner when one vote target leads', () => {
    expect(tallyVotes(['a', 'b', 'a'])).toEqual({ winner: 'a', tied: false });
  });
  it('keeps shuffle deterministic for invalid random samples', () => {
    expect(shuffle([1, 2, 3], () => Number.NaN)).toEqual([2, 3, 1]);
  });
});
