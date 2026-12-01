import { describe, expect, it } from 'vitest';
import {
  NO_MAFIA_ELIMINATION,
  assignMafiaRoles,
  defaultMafiaRoleCounts,
  determineMafiaWinner,
  getTownVoterIds,
  isMafiaRole,
  isValidMafiaRoleCounts,
  resolveMafiaNight,
  resolveMafiaVotes,
  roleForPlayer,
  selectMafiaNightKiller,
  shouldOfferGoodLeaderReveal,
  type MafiaAssignment,
} from '@/games/mafia/rules';

const roster = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

describe('Mafia role distribution', () => {
  it('creates one fixed Boss, configured roles, and fills the remainder with citizens', () => {
    const counts = { mafia: 1, silencer: 1, doctor: 1, sniper: 1, goodLeader: 1 };
    const assignments = assignMafiaRoles(roster, counts, () => 0);
    expect(assignments).toHaveLength(roster.length);
    expect(assignments.filter(role => role.role === 'mafia-boss')).toHaveLength(1);
    expect(assignments.filter(role => role.role === 'mafia')).toHaveLength(1);
    expect(assignments.filter(role => role.role === 'silencer')).toHaveLength(1);
    expect(assignments.filter(role => role.role === 'doctor')).toHaveLength(1);
    expect(assignments.filter(role => role.role === 'sniper')).toHaveLength(1);
    expect(assignments.filter(role => role.role === 'good-leader')).toHaveLength(1);
    expect(assignments.filter(role => role.role === 'citizen')).toHaveLength(2);
  });

  it('keeps the role defaults valid for the supported player range', () => {
    for (let playerCount = 4; playerCount <= 18; playerCount += 1) {
      expect(isValidMafiaRoleCounts(playerCount, defaultMafiaRoleCounts(playerCount))).toBe(true);
    }
  });

  it('rejects fractional, negative, excessive, and citizen-less role counts', () => {
    expect(isValidMafiaRoleCounts(8, { mafia: 1.5, silencer: 0, doctor: 1, sniper: 0, goodLeader: 0 })).toBe(false);
    expect(isValidMafiaRoleCounts(8, { mafia: -1, silencer: 0, doctor: 1, sniper: 0, goodLeader: 0 })).toBe(false);
    expect(isValidMafiaRoleCounts(8, { mafia: 2, silencer: 2, doctor: 1, sniper: 1, goodLeader: 1 })).toBe(false);
    expect(isValidMafiaRoleCounts(8, { mafia: 1, silencer: 0, doctor: 1, sniper: 0, goodLeader: 2 })).toBe(false);
  });

  it('rejects duplicate player IDs before assigning secret roles', () => {
    expect(() => assignMafiaRoles(['same', 'same', 'b', 'c'], defaultMafiaRoleCounts(4))).toThrow(TypeError);
  });
});

describe('Mafia night actions', () => {
  const roles: readonly MafiaAssignment[] = [
    { playerId: 'boss', role: 'mafia-boss' },
    { playerId: 'mafia', role: 'mafia' },
    { playerId: 'silencer', role: 'silencer' },
    { playerId: 'doctor', role: 'doctor' },
    { playerId: 'sniper', role: 'sniper' },
    { playerId: 'leader', role: 'good-leader' },
    { playerId: 'citizen', role: 'citizen' },
  ];

  it('uses Boss, then regular Mafia, then Silencer as the night killer', () => {
    expect(selectMafiaNightKiller(roles, ['boss', 'mafia', 'silencer'])?.kind).toBe('boss');
    expect(selectMafiaNightKiller(roles, ['mafia', 'silencer'])?.kind).toBe('mafia');
    expect(selectMafiaNightKiller(roles, ['silencer'])?.kind).toBe('silencer-takeover');
    expect(selectMafiaNightKiller(roles, ['doctor', 'sniper'])).toBeNull();
  });

  it('lets the Doctor protect a player from the Mafia hit', () => {
    const result = resolveMafiaNight(roles, ['boss', 'mafia', 'silencer', 'doctor', 'sniper', 'leader', 'citizen'], {
      mafiaTargetId: 'leader',
      silencerKillTargetId: null,
      silencerTargetIds: [],
      doctorTargetIds: ['leader'],
      sniperShots: [],
    });
    expect(result.eliminatedPlayerIds).toEqual([]);
    expect(result.protectedPlayerIds).toEqual(['leader']);
  });

  it('makes a Sniper who shoots a town player die with the target unless the Doctor protects the target', () => {
    const result = resolveMafiaNight(roles, ['boss', 'mafia', 'silencer', 'doctor', 'sniper', 'leader', 'citizen'], {
      mafiaTargetId: null,
      silencerKillTargetId: null,
      silencerTargetIds: [],
      doctorTargetIds: ['citizen'],
      sniperShots: [{ sniperId: 'sniper', targetId: 'citizen' }],
    });
    expect(result.eliminatedPlayerIds).toContain('sniper');
    expect(result.eliminatedPlayerIds).not.toContain('citizen');
    expect(result.protectedPlayerIds).toContain('citizen');
  });

  it('lets the Sniper eliminate a Mafia target without killing themselves', () => {
    const result = resolveMafiaNight(roles, ['boss', 'mafia', 'silencer', 'doctor', 'sniper', 'leader', 'citizen'], {
      mafiaTargetId: null,
      silencerKillTargetId: null,
      silencerTargetIds: [],
      doctorTargetIds: [],
      sniperShots: [{ sniperId: 'sniper', targetId: 'mafia' }],
    });
    expect(result.eliminatedPlayerIds).toEqual(['mafia']);
  });

  it('allows the Silencer to target any living player, including a Mafia member or themselves', () => {
    const result = resolveMafiaNight(roles, ['boss', 'mafia', 'silencer', 'doctor', 'sniper', 'leader', 'citizen'], {
      mafiaTargetId: null,
      silencerKillTargetId: null,
      silencerTargetIds: ['silencer', 'mafia'],
      doctorTargetIds: [],
      sniperShots: [],
    });
    expect(result.silencedPlayerIds).toEqual(['silencer', 'mafia']);
  });
});

describe('Mafia daytime vote', () => {
  const roles: readonly MafiaAssignment[] = [
    { playerId: 'boss', role: 'mafia-boss' },
    { playerId: 'mafia', role: 'mafia' },
    { playerId: 'leader', role: 'good-leader' },
    { playerId: 'doctor', role: 'doctor' },
    { playerId: 'citizen', role: 'citizen' },
  ];

  it('limits public voting to the living town team and excludes silenced players', () => {
    expect(getTownVoterIds(roles, ['boss', 'mafia', 'leader', 'doctor', 'citizen'], ['doctor']).sort())
      .toEqual(['citizen', 'leader']);
  });

  it('supports a No Elimination vote and resolves a clear majority', () => {
    const result = resolveMafiaVotes([
      { voterId: 'leader', targetId: 'mafia' },
      { voterId: 'doctor', targetId: 'mafia' },
      { voterId: 'citizen', targetId: NO_MAFIA_ELIMINATION },
    ], roles, false);
    expect(result.eliminatedPlayerId).toBe('mafia');
    expect(result.noElimination).toBe(false);
  });

  it('does not eliminate anyone on a tied vote or when No Elimination wins', () => {
    const tied = resolveMafiaVotes([
      { voterId: 'leader', targetId: 'mafia' },
      { voterId: 'doctor', targetId: 'boss' },
    ], roles, false);
    const none = resolveMafiaVotes([
      { voterId: 'leader', targetId: NO_MAFIA_ELIMINATION },
      { voterId: 'doctor', targetId: NO_MAFIA_ELIMINATION },
      { voterId: 'citizen', targetId: 'mafia' },
    ], roles, false);
    expect(tied.tied).toBe(true);
    expect(tied.eliminatedPlayerId).toBeNull();
    expect(none.noElimination).toBe(true);
    expect(none.eliminatedPlayerId).toBeNull();
  });

  it('offers the Good Leader a reveal after another player votes for them', () => {
    const votes = [{ voterId: 'doctor', targetId: 'leader' }];
    expect(shouldOfferGoodLeaderReveal(roles, ['boss', 'mafia', 'leader', 'doctor', 'citizen'], votes, false)).toBe('leader');
    expect(shouldOfferGoodLeaderReveal(roles, ['boss', 'mafia', 'leader', 'doctor', 'citizen'], votes, true)).toBeNull();
  });

  it('counts the revealed Good Leader ballot as three votes', () => {
    const votes = [
      { voterId: 'leader', targetId: 'mafia' },
      { voterId: 'doctor', targetId: 'boss' },
      { voterId: 'citizen', targetId: 'boss' },
    ];
    expect(resolveMafiaVotes(votes, roles, false).eliminatedPlayerId).toBe('boss');
    expect(resolveMafiaVotes(votes, roles, true).eliminatedPlayerId).toBe('mafia');
  });
});

describe('Mafia win condition', () => {
  it('ends when all Mafia roles are gone or when Mafia reaches parity with Town', () => {
    const roles: readonly MafiaAssignment[] = [
      { playerId: 'boss', role: 'mafia-boss' },
      { playerId: 'mafia', role: 'mafia' },
      { playerId: 'silencer', role: 'silencer' },
      { playerId: 'doctor', role: 'doctor' },
      { playerId: 'sniper', role: 'sniper' },
    ];
    expect(isMafiaRole(roleForPlayer(roles, 'silencer'))).toBe(true);
    expect(determineMafiaWinner(roles, ['doctor', 'sniper'])).toBe('town');
    expect(determineMafiaWinner(roles, ['boss', 'mafia', 'doctor', 'sniper'])).toBe('mafia');
    expect(determineMafiaWinner(roles, ['boss', 'doctor', 'sniper'])).toBeNull();
  });
});
