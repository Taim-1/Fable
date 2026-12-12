import type { Player } from '@/domain/types';

export type MafiaRole = 'mafia-boss' | 'silencer-mafia' | 'mafia' | 'citizen' | 'doctor' | 'detective' | 'sniper' | 'good-leader' | 'good-boy';
export interface MafiaAssignment { readonly playerId: string; readonly role: MafiaRole }
export interface MafiaNightResult {
  readonly eliminatedPlayerId: string | null;
  readonly saved: boolean;
}
export interface MafiaRoleCounts {
  readonly regularMafia: number;
  readonly silencerMafia: number;
  readonly doctors: number;
  readonly detectives: number;
  readonly snipers: number;
  readonly goodLeaders: number;
  readonly goodBoys: number;
}

export function defaultMafiaRoleCounts(playerCount: number): MafiaRoleCounts {
  return {
    regularMafia: playerCount >= 7 ? 1 : 0,
    silencerMafia: playerCount >= 11 ? 1 : 0,
    doctors: 1,
    detectives: 1,
    snipers: playerCount >= 7 ? 1 : 0,
    goodLeaders: playerCount >= 9 ? 1 : 0,
    goodBoys: playerCount >= 8 ? 1 : 0,
  };
}

export function validateMafiaRoleCounts(playerCount: number, counts: MafiaRoleCounts): void {
  if (!Number.isInteger(playerCount) || playerCount < 4 || playerCount > 20) {
    throw new RangeError('Mafia requires between four and twenty players.');
  }
  const values = [counts.regularMafia, counts.silencerMafia, counts.doctors, counts.detectives, counts.snipers, counts.goodLeaders, counts.goodBoys];
  if (counts.goodBoys > 1) throw new RangeError('Only one Good Boy may be assigned.');
  if (values.some(value => !Number.isSafeInteger(value) || value < 0)) {
    throw new RangeError('Mafia role counts must be non-negative safe integers.');
  }
  const mafiaCount = 1 + counts.regularMafia + counts.silencerMafia;
  const townCount = playerCount - mafiaCount;
  const assignedCount = mafiaCount + counts.doctors + counts.detectives + counts.snipers + counts.goodLeaders + counts.goodBoys;
  if (assignedCount > playerCount) {
    throw new RangeError('Configured roles exceed the available player count.');
  }
  if (mafiaCount >= townCount) {
    throw new RangeError('The Mafia team must start smaller than the Town team.');
  }
  if (townCount - counts.doctors - counts.detectives - counts.snipers - counts.goodLeaders - counts.goodBoys < 1) {
    throw new RangeError('At least one Citizen must remain in the role distribution.');
  }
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

export function assignMafiaRoles(
  players: readonly Player[],
  random: () => number = Math.random,
  counts: MafiaRoleCounts = defaultMafiaRoleCounts(players.length),
): readonly MafiaAssignment[] {
  if (new Set(players.map(player => player.id)).size !== players.length) {
    throw new TypeError('Mafia players must have unique IDs.');
  }
  validateMafiaRoleCounts(players.length, counts);

  const mafiaRoles: MafiaRole[] = [
    'mafia-boss',
    ...Array.from({ length: counts.regularMafia }, () => 'mafia' as const),
    ...Array.from({ length: counts.silencerMafia }, () => 'silencer-mafia' as const),
  ];
  const roles: MafiaRole[] = [
    ...mafiaRoles,
    ...Array.from({ length: counts.doctors }, () => 'doctor' as const),
    ...Array.from({ length: counts.detectives }, () => 'detective' as const),
    ...Array.from({ length: counts.snipers }, () => 'sniper' as const),
    ...Array.from({ length: counts.goodLeaders }, () => 'good-leader' as const),
    ...Array.from({ length: counts.goodBoys }, () => 'good-boy' as const),
    ...Array.from({ length: players.length - mafiaRoles.length - counts.doctors - counts.detectives - counts.snipers - counts.goodLeaders - counts.goodBoys }, () => 'citizen' as const),
  ];
  const shuffled = shuffle(roles, random);
  return players.map((player, index) => ({ playerId: player.id, role: shuffled[index] ?? 'citizen' }));
}

/** Kill priority: living Boss, then a round-rotated regular Mafia member, then a round-rotated Silencer. */
export function getNightKillerId(
  assignments: readonly MafiaAssignment[],
  aliveIds: readonly string[],
  round = 1,
): string | null {
  if (!Number.isSafeInteger(round) || round < 1) {
    throw new RangeError('Mafia round must be a positive safe integer.');
  }
  const alive = new Set(aliveIds);
  const boss = assignments.find(item => item.role === 'mafia-boss' && alive.has(item.playerId));
  if (boss) return boss.playerId;
  const regular = assignments.filter(item => item.role === 'mafia' && alive.has(item.playerId));
  if (regular.length) return regular[(round - 1) % regular.length]!.playerId;
  const silencers = assignments.filter(item => item.role === 'silencer-mafia' && alive.has(item.playerId));
  return silencers.length ? silencers[(round - 1) % silencers.length]!.playerId : null;
}

export function getLivingRoleIds(
  assignments: readonly MafiaAssignment[],
  aliveIds: readonly string[],
  role: MafiaRole,
): readonly string[] {
  const alive = new Set(aliveIds);
  return assignments.filter(item => item.role === role && alive.has(item.playerId)).map(item => item.playerId);
}

export function getLivingSilencerId(assignments: readonly MafiaAssignment[], aliveIds: readonly string[]): string | null {
  return getLivingRoleIds(assignments, aliveIds, 'silencer-mafia')[0] ?? null;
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

/** Silencers may target any living player, including a Mafia member or themselves. */
export function resolveSilencerTarget(
  targetId: string,
  alreadySilencedIds: readonly string[],
  aliveIds: readonly string[],
  _livingMafiaIds: readonly string[],
): string {
  const alive = new Set(aliveIds);
  if (alive.size !== aliveIds.length) throw new TypeError('Living player IDs must be unique.');
  if (!alive.has(targetId)) throw new TypeError('A Silencer must target a living player.');
  if (new Set(alreadySilencedIds).has(targetId)) {
    throw new TypeError('Each Silencer must choose a different target.');
  }
  return targetId;
}

export function resolveNight(
  mafiaTargetId: string | null,
  doctorTargetIds: string | null | readonly string[],
  aliveIds: readonly string[],
): MafiaNightResult {
  const validTarget = mafiaTargetId !== null && aliveIds.includes(mafiaTargetId) ? mafiaTargetId : null;
  const protectedTargets = Array.isArray(doctorTargetIds)
    ? doctorTargetIds
    : doctorTargetIds === null
      ? []
      : [doctorTargetIds as string];
  const saved = validTarget !== null && protectedTargets.includes(validTarget);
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

export type MafiaEliminationAbility = 'boss-revenge' | 'good-boy';

/** Resolves the Boss's mandatory revenge choice against a living player. */
export function resolveBossRevengeTarget(
  ownerId: string,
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
  if (alive.has(ownerId)) throw new TypeError('The Boss revenge ability is only available after elimination.');
  if (!alive.has(targetId)) throw new TypeError('Boss revenge must target a living player.');
  if (mafia.has(targetId)) throw new TypeError('Boss revenge cannot target a Mafia teammate.');
  return targetId;
}

/** Good Boy may take one living player out with them, or choose nobody. */
export function resolveGoodBoyChoice(
  ownerId: string,
  targetId: string | null,
  aliveIds: readonly string[],
): string | null {
  const alive = new Set(aliveIds);
  if (alive.size !== aliveIds.length) throw new TypeError('Living player IDs must be unique.');
  if (alive.has(ownerId)) throw new TypeError("Good Boy's choice is only available after elimination.");
  if (targetId === null) return null;
  if (!alive.has(targetId)) throw new TypeError('Good Boy must choose a living player or nobody.');
  return targetId;
}

/** Resolve which special post-elimination action belongs to the player who just left. */
export function getMafiaEliminationAbility(role: MafiaRole): MafiaEliminationAbility | null {
  if (role === 'mafia-boss') return 'boss-revenge';
  if (role === 'good-boy') return 'good-boy';
  return null;
}

export const NO_ELIMINATION_TARGET = '__fable_no_elimination__';

export function getTownVoteWeight(role: MafiaRole, goodLeaderRevealed: boolean): number {
  return role === 'good-leader' && goodLeaderRevealed ? 3 : 1;
}

export function resolveTownVote(
  voterIds: readonly string[],
  targetIds: readonly string[],
  aliveIds: readonly string[],
  eligibleVoterIds: readonly string[] = aliveIds,
  weights: readonly number[] = [],
): { winner: string | null; tied: boolean; noElimination: boolean } {
  const alive = new Set(aliveIds);
  if (alive.size !== aliveIds.length) throw new TypeError('Living player IDs must be unique.');
  const eligible = new Set(eligibleVoterIds);
  if (eligible.size !== eligibleVoterIds.length || eligibleVoterIds.some(id => !alive.has(id))) {
    throw new TypeError('Eligible voters must be unique living players.');
  }
  if (voterIds.length !== eligible.size || targetIds.length !== voterIds.length) {
    throw new RangeError('Every eligible voter must cast exactly one daytime vote.');
  }

  const voters = new Set(voterIds);
  if (voters.size !== voterIds.length || voterIds.some(id => !eligible.has(id))
    || eligibleVoterIds.some(id => !voters.has(id))) {
    throw new TypeError('Every eligible town player must submit exactly one vote.');
  }

  if (weights.length && weights.length !== voterIds.length) {
    throw new RangeError('Each vote must have exactly one weight.');
  }

  const counts = new Map<string, number>();
  voterIds.forEach((voterId, index) => {
    const targetId = targetIds[index]!;
    if (targetId !== NO_ELIMINATION_TARGET && (!alive.has(targetId) || targetId === voterId)) {
      throw new TypeError('A daytime vote must target another living player or choose no elimination.');
    }
    const weight = weights[index] ?? 1;
    if (!Number.isSafeInteger(weight) || weight < 1) {
      throw new RangeError('Vote weights must be positive safe integers.');
    }
    counts.set(targetId, (counts.get(targetId) ?? 0) + weight);
  });

  const highest = Math.max(0, ...counts.values());
  const leaders = [...counts].filter(([, count]) => count === highest).map(([id]) => id);
  const noEliminationVotes = counts.get(NO_ELIMINATION_TARGET) ?? 0;
  const playerLeaders = leaders.filter(id => id !== NO_ELIMINATION_TARGET);
  if (noEliminationVotes >= highest && noEliminationVotes > 0) {
    return { winner: null, tied: false, noElimination: true };
  }
  if (playerLeaders.length !== 1 || leaders.length !== 1) {
    return { winner: null, tied: leaders.length > 1, noElimination: false };
  }
  return { winner: playerLeaders[0]!, tied: false, noElimination: false };
}

/**
 * Returns living Snipers who have not spent their single shot in this match.
 * The used list persists between nights; skipping a shot does not consume it.
 */
export function getAvailableSniperIds(
  assignments: readonly MafiaAssignment[],
  aliveIds: readonly string[],
  usedSniperIds: readonly string[],
): readonly string[] {
  const alive = new Set(aliveIds);
  if (alive.size !== aliveIds.length) throw new TypeError('Living player IDs must be unique.');
  const assignedSnipers = assignments.filter(item => item.role === 'sniper').map(item => item.playerId);
  if (new Set(assignedSnipers).size !== assignedSnipers.length) {
    throw new TypeError('Every Sniper must have one unique player assignment.');
  }
  const assigned = new Set(assignedSnipers);
  const used = new Set(usedSniperIds);
  if (used.size !== usedSniperIds.length || usedSniperIds.some(id => !assigned.has(id))) {
    throw new TypeError('Used sniper IDs must identify unique assigned Snipers.');
  }
  return assignedSnipers.filter(id => alive.has(id) && !used.has(id));
}

/** A Sniper removes a Mafia target alone; targeting a town player also removes the Sniper. */
export function resolveSniperShot(
  sniperId: string,
  targetId: string,
  assignments: readonly MafiaAssignment[],
  aliveIds: readonly string[],
  protectedIds: readonly string[] = [],
): readonly string[] {
  const alive = new Set(aliveIds);
  if (!alive.has(sniperId) || assignments.find(item => item.playerId === sniperId)?.role !== 'sniper') {
    throw new TypeError('Only a living Sniper may take a shot.');
  }
  if (!alive.has(targetId) || targetId === sniperId) {
    throw new TypeError('A Sniper must target another living player.');
  }
  if (protectedIds.includes(targetId)) return [];
  const targetRole = assignments.find(item => item.playerId === targetId)?.role;
  if (!targetRole) throw new TypeError('The Sniper target must have an assigned role.');
  return isMafiaRole(targetRole) ? [targetId] : [sniperId, targetId];
}

export function tallyVotes(votes: readonly string[]): { winner: string | null; tied: boolean } {
  if (!votes.length) return { winner: null, tied: false };
  const counts = new Map<string, number>();
  for (const id of votes) counts.set(id, (counts.get(id) ?? 0) + 1);
  const high = Math.max(...counts.values());
  const leaders = [...counts].filter(([, count]) => count === high).map(([id]) => id);
  return { winner: leaders.length === 1 ? leaders[0]! : null, tied: leaders.length > 1 };
}
