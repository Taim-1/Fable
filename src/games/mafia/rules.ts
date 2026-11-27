import type { Player } from '@/domain/types';

export type MafiaRole = 'mafia-boss' | 'silencer-mafia' | 'mafia' | 'citizen' | 'doctor' | 'detective';
export interface MafiaAssignment { readonly playerId: string; readonly role: MafiaRole }
export interface MafiaNightResult {
  readonly eliminatedPlayerId: string | null;
  readonly saved: boolean;
}

export function isMafiaRole(role: MafiaRole): boolean {
  return role === 'mafia-boss' || role === 'silencer-mafia' || role === 'mafia';
}

function safeRandom(random: () => number): number {
  const sample = random();
  return Number.isFinite(sample) ? Math.max(0, Math.min(0.999999999, sample)) : 0;
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(safeRandom(random) * (index + 1));
    [result[index], result[target]] = [result[target]!, result[index]!];
  }
  return result;
}

export function assignMafiaRoles(players: readonly Player[], random: () => number = Math.random): readonly MafiaAssignment[] {
  if (players.length < 4 || players.length > 18) throw new RangeError('Mafia requires between four and eighteen players.');
  if (new Set(players.map(player => player.id)).size !== players.length) {
    throw new TypeError('Mafia players must have unique IDs.');
  }

  const mafiaCount = players.length < 7 ? 1 : players.length < 11 ? 2 : 3;
  const mafiaRoles: MafiaRole[] = ['mafia-boss'];
  if (mafiaCount >= 2) mafiaRoles.push('mafia');
  if (mafiaCount >= 3) mafiaRoles.push('silencer-mafia');

  const roles: MafiaRole[] = [
    ...mafiaRoles,
    'doctor',
    'detective',
    ...Array.from({ length: players.length - mafiaRoles.length - 2 }, () => 'citizen' as const),
  ];
  const shuffled = shuffle(roles, random);
  return players.map((player, index) => ({ playerId: player.id, role: shuffled[index] ?? 'citizen' }));
}

/** The Boss is the only killer while alive. A regular Mafia member takes over after the Boss is eliminated. */
export function getNightKillerId(assignments: readonly MafiaAssignment[], aliveIds: readonly string[]): string | null {
  const alive = new Set(aliveIds);
  const boss = assignments.find(item => item.role === 'mafia-boss' && alive.has(item.playerId));
  if (boss) return boss.playerId;
  return assignments.find(item => item.role === 'mafia' && alive.has(item.playerId))?.playerId ?? null;
}

export function getLivingSilencerId(assignments: readonly MafiaAssignment[], aliveIds: readonly string[]): string | null {
  const alive = new Set(aliveIds);
  return assignments.find(item => item.role === 'silencer-mafia' && alive.has(item.playerId))?.playerId ?? null;
}

/** Validates a single Mafia ability target. Mafia members cannot target one another. */
export function resolveMafiaActionTarget(
  targetId: string,
  aliveIds: readonly string[],
  livingMafiaIds: readonly string[],
): string {
  const alive = new Set(aliveIds);
  if (alive.size !== aliveIds.length) throw new TypeError('Living player IDs must be unique.');
  const mafia = new Set(livingMafiaIds);
  if (mafia.size !== livingMafiaIds.length || livingMafiaIds.some(id => !alive.has(id))) {
    throw new TypeError('Every living Mafia member must be a unique living player.');
  }
  if (!alive.has(targetId)) throw new TypeError('A Mafia ability must target a living player.');
  if (mafia.has(targetId)) throw new TypeError('A Mafia ability cannot target a Mafia teammate.');
  return targetId;
}

export function resolveNight(
  mafiaTargetId: string | null,
  doctorTargetId: string | null,
  aliveIds: readonly string[],
): MafiaNightResult {
  const validTarget = mafiaTargetId !== null && aliveIds.includes(mafiaTargetId) ? mafiaTargetId : null;
  const saved = validTarget !== null && validTarget === doctorTargetId;
  return { eliminatedPlayerId: saved ? null : validTarget, saved };
}

export function determineMafiaWinner(assignments: readonly MafiaAssignment[], aliveIds: readonly string[]): 'mafia' | 'town' | null {
  const livingRoles = assignments.filter(item => aliveIds.includes(item.playerId)).map(item => item.role);
  const mafia = livingRoles.filter(isMafiaRole).length;
  const town = livingRoles.length - mafia;
  if (mafia === 0) return 'town';
  if (mafia >= town) return 'mafia';
  return null;
}

export function resolveTownVote(
  voterIds: readonly string[],
  targetIds: readonly string[],
  aliveIds: readonly string[],
): { winner: string | null; tied: boolean } {
  const alive = new Set(aliveIds);
  if (alive.size !== aliveIds.length) throw new TypeError('Living player IDs must be unique.');
  if (voterIds.length !== alive.size || targetIds.length !== voterIds.length) {
    throw new RangeError('Every living player must cast exactly one daytime vote.');
  }

  const voters = new Set(voterIds);
  if (voters.size !== voterIds.length || voterIds.some(id => !alive.has(id))) {
    throw new TypeError('Every daytime voter must be a unique living player.');
  }
  if (aliveIds.some(id => !voters.has(id))) {
    throw new TypeError('Every living player must submit a daytime vote.');
  }

  const counts = new Map<string, number>();
  voterIds.forEach((voterId, index) => {
    const targetId = targetIds[index]!;
    if (!alive.has(targetId) || targetId === voterId) {
      throw new TypeError('A daytime vote must target another living player.');
    }
    counts.set(targetId, (counts.get(targetId) ?? 0) + 1);
  });

  const highest = Math.max(0, ...counts.values());
  const leaders = [...counts]
    .filter(([, count]) => count === highest)
    .map(([id]) => id);
  return {
    winner: leaders.length === 1 ? leaders[0]! : null,
    tied: leaders.length > 1,
  };
}

export function tallyVotes(votes: readonly string[]): { winner: string | null; tied: boolean } {
  if (!votes.length) return { winner: null, tied: false };
  const counts = new Map<string, number>();
  for (const id of votes) counts.set(id, (counts.get(id) ?? 0) + 1);
  const high = Math.max(...counts.values());
  const leaders = [...counts].filter(([, count]) => count === high).map(([id]) => id);
  return { winner: leaders.length === 1 ? leaders[0]! : null, tied: leaders.length > 1 };
}
