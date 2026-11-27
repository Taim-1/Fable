import { describe, expect, it } from 'vitest';
import {
  assignMafiaRoles,
  determineMafiaWinner,
  getLivingSilencerId,
  getNightKillerId,
  isMafiaRole,
  resolveMafiaActionTarget,
  resolveNight,
  resolveTownVote,
  shuffle,
  tallyVotes,
} from '@/games/mafia/rules';
import type { MafiaAssignment } from '@/games/mafia/rules';
import type { Player } from '@/domain/types';

const players: Player[] = Array.from({ length: 18 }, (_, index) => ({ id: 'p' + (index + 1), name: 'Player ' + (index + 1) }));

describe('Mafia rules', () => {
  it('assigns the Boss first, adds a regular Mafia member from seven players, and adds the Silencer from eleven', () => {
    for (let count = 4; count <= 18; count += 1) {
      const assignments = assignMafiaRoles(players.slice(0, count), () => 0);
      expect(assignments).toHaveLength(count);
      expect(new Set(assignments.map(item => item.playerId)).size).toBe(count);
      expect(assignments.filter(item => item.role === 'mafia-boss')).toHaveLength(1);
      expect(assignments.filter(item => item.role === 'mafia')).toHaveLength(count < 7 ? 0 : 1);
      expect(assignments.filter(item => item.role === 'silencer-mafia')).toHaveLength(count < 11 ? 0 : 1);
      expect(assignments.filter(item => isMafiaRole(item.role))).toHaveLength(count < 7 ? 1 : count < 11 ? 2 : 3);
      expect(assignments.filter(item => item.role === 'doctor')).toHaveLength(1);
      expect(assignments.filter(item => item.role === 'detective')).toHaveLength(1);
    }
  });

  it('rejects unsupported player counts and duplicate player IDs', () => {
    expect(() => assignMafiaRoles(players.slice(0, 3))).toThrow(RangeError);
    expect(() => assignMafiaRoles([...players, { id: 'p19', name: 'Player 19' }])).toThrow(RangeError);
    expect(() => assignMafiaRoles([{ id: 'same', name: 'One' }, { id: 'same', name: 'Two' }, ...players.slice(2, 4)])).toThrow(TypeError);
  });

  it('allows only the Boss to choose the kill while alive', () => {
    const roles: MafiaAssignment[] = [
      { playerId: 'boss', role: 'mafia-boss' },
      { playerId: 'silencer', role: 'silencer-mafia' },
      { playerId: 'regular', role: 'mafia' },
    ];
    expect(getNightKillerId(roles, ['boss', 'silencer', 'regular'])).toBe('boss');
  });

  it('hands the kill choice to a living regular Mafia member after the Boss dies', () => {
    const roles: MafiaAssignment[] = [
      { playerId: 'boss', role: 'mafia-boss' },
      { playerId: 'silencer', role: 'silencer-mafia' },
      { playerId: 'regular', role: 'mafia' },
    ];
    expect(getNightKillerId(roles, ['silencer', 'regular', 'town'])).toBe('regular');
  });

  it('does not turn the Silencer into the killer when no regular Mafia member remains', () => {
    const roles: MafiaAssignment[] = [
      { playerId: 'boss', role: 'mafia-boss' },
      { playerId: 'silencer', role: 'silencer-mafia' },
      { playerId: 'regular', role: 'mafia' },
    ];
    expect(getNightKillerId(roles, ['silencer', 'town'])).toBeNull();
    expect(getLivingSilencerId(roles, ['silencer', 'town'])).toBe('silencer');
  });

  it('validates one target for a Mafia action and rejects teammates or eliminated players', () => {
    expect(resolveMafiaActionTarget('town', ['boss', 'mafia', 'town'], ['boss', 'mafia'])).toBe('town');
    expect(() => resolveMafiaActionTarget('mafia', ['boss', 'mafia', 'town'], ['boss', 'mafia'])).toThrow(TypeError);
    expect(() => resolveMafiaActionTarget('gone', ['boss', 'mafia', 'town'], ['boss', 'mafia'])).toThrow(TypeError);
  });

  it('protects a chosen night target when the Doctor selects the same player', () => {
    expect(resolveNight('p2', 'p2', players.map(item => item.id))).toEqual({ eliminatedPlayerId: null, saved: true });
  });

  it('eliminates a living target when they are not saved and ignores eliminated targets', () => {
    expect(resolveNight('p2', null, ['p1', 'p2'])).toEqual({ eliminatedPlayerId: 'p2', saved: false });
    expect(resolveNight('p9', 'p9', ['p1', 'p2'])).toEqual({ eliminatedPlayerId: null, saved: false });
  });

  it('counts every Mafia role toward the faction win condition', () => {
    const roles: MafiaAssignment[] = [
      { playerId: 'p1', role: 'mafia-boss' },
      { playerId: 'p2', role: 'silencer-mafia' },
      { playerId: 'p3', role: 'citizen' },
      { playerId: 'p4', role: 'doctor' },
    ];
    expect(determineMafiaWinner(roles, ['p1', 'p2', 'p3', 'p4'])).toBe('mafia');
    expect(determineMafiaWinner(roles, ['p2', 'p3', 'p4'])).toBeNull();
    expect(determineMafiaWinner(roles, ['p3', 'p4'])).toBe('town');
  });

  it('requires every living player to vote once for another living player', () => {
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
    expect(tallyVotes(['a', 'b', 'a'])).toEqual({ winner: 'a', tied: false });
  });

  it('keeps shuffle deterministic for invalid random samples', () => {
    expect(shuffle([1, 2, 3], () => Number.NaN)).toEqual([2, 3, 1]);
  });
});
