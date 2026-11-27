import { describe, expect, it } from 'vitest';
import {
  assignMafiaRoles,
  defaultMafiaRoleCounts,
  determineMafiaWinner,
  getLivingRoleIds,
  getLivingSilencerId,
  getNightKillerId,
  isMafiaRole,
  resolveMafiaActionTarget,
  resolveNight,
  resolveSilencerTarget,
  resolveTownVote,
  shuffle,
  tallyVotes,
  validateMafiaRoleCounts,
} from '@/games/mafia/rules';
import type { MafiaAssignment } from '@/games/mafia/rules';
import type { Player } from '@/domain/types';

const players: Player[] = Array.from({ length: 18 }, (_, index) => ({ id: 'p' + (index + 1), name: 'Player ' + (index + 1) }));

describe('Mafia rules', () => {
  it('keeps the original default role distribution for every supported player count', () => {
    for (let count = 4; count <= 18; count += 1) {
      const defaults = defaultMafiaRoleCounts(count);
      const assignments = assignMafiaRoles(players.slice(0, count), () => 0, defaults);
      expect(assignments).toHaveLength(count);
      expect(new Set(assignments.map(item => item.playerId)).size).toBe(count);
      expect(assignments.filter(item => item.role === 'mafia-boss')).toHaveLength(1);
      expect(assignments.filter(item => item.role === 'mafia')).toHaveLength(count < 7 ? 0 : 1);
      expect(assignments.filter(item => item.role === 'silencer-mafia')).toHaveLength(count < 11 ? 0 : 1);
      expect(assignments.filter(item => isMafiaRole(item.role))).toHaveLength(count < 7 ? 1 : count < 11 ? 2 : 3);
      expect(assignments.filter(item => item.role === 'doctor')).toHaveLength(1);
      expect(assignments.filter(item => item.role === 'detective')).toHaveLength(1);
      expect(assignments.filter(item => item.role === 'citizen').length).toBeGreaterThanOrEqual(1);
    }
  });

  it('supports custom counts for every configurable role and fills remaining seats with Citizens', () => {
    const counts = { regularMafia: 2, silencerMafia: 1, doctors: 2, detectives: 1 };
    validateMafiaRoleCounts(12, counts);
    const assignments = assignMafiaRoles(players.slice(0, 12), () => 0, counts);
    expect(assignments.filter(item => item.role === 'mafia-boss')).toHaveLength(1);
    expect(assignments.filter(item => item.role === 'mafia')).toHaveLength(2);
    expect(assignments.filter(item => item.role === 'silencer-mafia')).toHaveLength(1);
    expect(assignments.filter(item => item.role === 'doctor')).toHaveLength(2);
    expect(assignments.filter(item => item.role === 'detective')).toHaveLength(1);
    expect(assignments.filter(item => item.role === 'citizen')).toHaveLength(5);
  });

  it('rejects invalid custom distributions, over-allocation, and a Mafia majority at game start', () => {
    expect(() => validateMafiaRoleCounts(4, { regularMafia: 1, silencerMafia: 1, doctors: 1, detectives: 1 })).toThrow(RangeError);
    expect(() => validateMafiaRoleCounts(8, { regularMafia: 2, silencerMafia: 0, doctors: 3, detectives: 2 })).toThrow(RangeError);
    expect(() => validateMafiaRoleCounts(8, { regularMafia: -1, silencerMafia: 0, doctors: 1, detectives: 1 })).toThrow(RangeError);
    expect(() => validateMafiaRoleCounts(8, { regularMafia: 0.5, silencerMafia: 0, doctors: 1, detectives: 1 })).toThrow(RangeError);
    expect(() => validateMafiaRoleCounts(8, { regularMafia: 4, silencerMafia: 0, doctors: 0, detectives: 0 })).toThrow(RangeError);
  });

  it('rejects duplicate player IDs', () => {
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

  it('rotates the successor kill choice among multiple living regular Mafia members', () => {
    const roles: MafiaAssignment[] = [
      { playerId: 'boss', role: 'mafia-boss' },
      { playerId: 'regular-1', role: 'mafia' },
      { playerId: 'regular-2', role: 'mafia' },
      { playerId: 'silencer', role: 'silencer-mafia' },
    ];
    const survivors = ['regular-1', 'regular-2', 'silencer', 'town-1', 'town-2', 'town-3'];
    expect(getNightKillerId(roles, survivors, 1)).toBe('regular-1');
    expect(getNightKillerId(roles, survivors, 2)).toBe('regular-2');
    expect(getNightKillerId(roles, survivors, 3)).toBe('regular-1');
    expect(() => getNightKillerId(roles, survivors, 0)).toThrow(RangeError);
  });

  it('hands both the kill and silence action to the Silencer after Boss and regular Mafia are out', () => {
    const roles: MafiaAssignment[] = [
      { playerId: 'boss', role: 'mafia-boss' },
      { playerId: 'silencer', role: 'silencer-mafia' },
      { playerId: 'regular', role: 'mafia' },
    ];
    const survivors = ['silencer', 'town'];
    expect(getNightKillerId(roles, survivors)).toBe('silencer');
    expect(getLivingSilencerId(roles, survivors)).toBe('silencer');
    expect(getLivingRoleIds(roles, survivors, 'silencer-mafia')).toEqual(['silencer']);
  });

  it('keeps the last Silencer target silenced even when a Doctor saves them from the kill', () => {
    const alive = ['silencer', 'town'];
    const mafia = ['silencer'];
    const sharedTarget = resolveSilencerTarget('town', [], alive, mafia);
    const outcome = resolveNight(sharedTarget, ['town'], alive);
    const silencedForDay = [sharedTarget].filter(id => outcome.eliminatedPlayerId !== id);
    expect(outcome).toEqual({ eliminatedPlayerId: null, saved: true });
    expect(silencedForDay).toEqual(['town']);
  });

  it('rotates the final kill choice among multiple living Silencers and gives every other Silencer a separate silence action', () => {
    const roles: MafiaAssignment[] = [
      { playerId: 'boss', role: 'mafia-boss' },
      { playerId: 'regular', role: 'mafia' },
      { playerId: 'silencer-1', role: 'silencer-mafia' },
      { playerId: 'silencer-2', role: 'silencer-mafia' },
    ];
    const survivors = ['silencer-1', 'silencer-2', 'town-1', 'town-2', 'town-3', 'town-4'];
    expect(getNightKillerId(roles, survivors, 1)).toBe('silencer-1');
    expect(getNightKillerId(roles, survivors, 2)).toBe('silencer-2');
    const mafiaIds = ['silencer-1', 'silencer-2'];
    expect(resolveSilencerTarget('town-1', ['town-2'], survivors, mafiaIds)).toBe('town-1');
    expect(() => resolveSilencerTarget('town-2', ['town-2'], survivors, mafiaIds)).toThrow(TypeError);
  });

  it('supports multiple protection choices, with any matching Doctor save preventing the kill', () => {
    expect(resolveNight('p3', ['p1', 'p3'], ['p1', 'p2', 'p3', 'p4']))
      .toEqual({ eliminatedPlayerId: null, saved: true });
    expect(resolveNight('p3', ['p1', 'p2'], ['p1', 'p2', 'p3', 'p4']))
      .toEqual({ eliminatedPlayerId: 'p3', saved: false });
  });

  it('validates one target for a Mafia action and rejects teammates or eliminated players', () => {
    expect(resolveMafiaActionTarget('town', ['boss', 'mafia', 'town'], ['boss', 'mafia'])).toBe('town');
    expect(() => resolveMafiaActionTarget('mafia', ['boss', 'mafia', 'town'], ['boss', 'mafia'])).toThrow(TypeError);
    expect(() => resolveMafiaActionTarget('gone', ['boss', 'mafia', 'town'], ['boss', 'mafia'])).toThrow(TypeError);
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
