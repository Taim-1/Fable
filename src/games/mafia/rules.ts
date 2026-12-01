export type MafiaRole =
  | 'mafia-boss'
  | 'mafia'
  | 'silencer'
  | 'doctor'
  | 'sniper'
  | 'good-leader'
  | 'citizen';

export type MafiaWinner = 'mafia' | 'town' | null;
export type MafiaKillerKind = 'boss' | 'mafia' | 'silencer-takeover';
export const NO_MAFIA_ELIMINATION = '__no_elimination__' as const;

export interface MafiaRoleCounts {
  readonly mafia: number;
  readonly silencer: number;
  readonly doctor: number;
  readonly sniper: number;
  readonly goodLeader: number;
}

export interface MafiaAssignment {
  readonly playerId: string;
  readonly role: MafiaRole;
}

export interface MafiaNightKiller {
  readonly playerId: string;
  readonly kind: MafiaKillerKind;
}

export interface MafiaVote {
  readonly voterId: string;
  readonly targetId: string | typeof NO_MAFIA_ELIMINATION;
}

export interface MafiaVoteResult {
  readonly eliminatedPlayerId: string | null;
  readonly noElimination: boolean;
  readonly tied: boolean;
  readonly voteCounts: ReadonlyMap<string, number>;
}

export interface MafiaSniperShot {
  readonly sniperId: string;
  readonly targetId: string | null;
}

export interface MafiaNightActions {
  readonly mafiaTargetId: string | null;
  readonly silencerKillTargetId: string | null;
  readonly silencerTargetIds: readonly string[];
  readonly doctorTargetIds: readonly string[];
  readonly sniperShots: readonly MafiaSniperShot[];
}

export interface MafiaNightResult {
  readonly eliminatedPlayerIds: readonly string[];
  readonly silencedPlayerIds: readonly string[];
  readonly protectedPlayerIds: readonly string[];
}

const ROLE_KEYS: readonly (keyof MafiaRoleCounts)[] = [
  'mafia',
  'silencer',
  'doctor',
  'sniper',
  'goodLeader',
];

export function defaultMafiaRoleCounts(playerCount: number): MafiaRoleCounts {
  const validCount = Number.isSafeInteger(playerCount) && playerCount >= 4 ? playerCount : 4;
  return {
    mafia: validCount >= 7 ? Math.max(1, Math.floor((validCount - 3) / 4)) : 0,
    silencer: validCount >= 11 ? 1 : 0,
    doctor: 1,
    sniper: validCount >= 6 ? 1 : 0,
    goodLeader: validCount >= 8 ? 1 : 0,
  };
}

export function isValidMafiaRoleCounts(playerCount: number, counts: MafiaRoleCounts): boolean {
  if (!Number.isSafeInteger(playerCount) || playerCount < 4 || playerCount > 18) return false;
  for (const key of ROLE_KEYS) {
    const value = counts[key];
    if (!Number.isSafeInteger(value) || value < 0 || value > playerCount) return false;
  }
  if (counts.goodLeader > 1) return false;
  const assignedSpecialRoles = 1 + ROLE_KEYS.reduce((sum, key) => sum + counts[key], 0);
  return assignedSpecialRoles < playerCount; // At least one citizen must remain.
}

export function assignMafiaRoles(
  playerIds: readonly string[],
  counts: MafiaRoleCounts = defaultMafiaRoleCounts(playerIds.length),
  random: () => number = Math.random,
): readonly MafiaAssignment[] {
  if (new Set(playerIds).size !== playerIds.length || playerIds.some(id => !id)) {
    throw new TypeError('Mafia player IDs must be unique and non-empty.');
  }
  if (!isValidMafiaRoleCounts(playerIds.length, counts)) {
    throw new RangeError('The selected Mafia role counts must leave at least one citizen.');
  }

  const roles: MafiaRole[] = [
    'mafia-boss',
    ...Array.from({ length: counts.mafia }, () => 'mafia' as const),
    ...Array.from({ length: counts.silencer }, () => 'silencer' as const),
    ...Array.from({ length: counts.doctor }, () => 'doctor' as const),
    ...Array.from({ length: counts.sniper }, () => 'sniper' as const),
    ...Array.from({ length: counts.goodLeader }, () => 'good-leader' as const),
  ];
  while (roles.length < playerIds.length) roles.push('citizen');

  for (let index = roles.length - 1; index > 0; index -= 1) {
    const sample = random();
    const safeSample = Number.isFinite(sample) ? Math.max(0, Math.min(0.999999999, sample)) : 0;
    const target = Math.floor(safeSample * (index + 1));
    [roles[index], roles[target]] = [roles[target]!, roles[index]!];
  }

  return playerIds.map((playerId, index) => ({ playerId, role: roles[index]! }));
}

export function roleForPlayer(roles: readonly MafiaAssignment[], playerId: string): MafiaRole {
  return roles.find(assignment => assignment.playerId === playerId)?.role ?? 'citizen';
}

export function isMafiaRole(role: MafiaRole): boolean {
  return role === 'mafia-boss' || role === 'mafia' || role === 'silencer';
}

export function selectMafiaNightKiller(
  roles: readonly MafiaAssignment[],
  alivePlayerIds: readonly string[],
): MafiaNightKiller | null {
  const alive = new Set(alivePlayerIds);
  const livingRoles = roles.filter(assignment => alive.has(assignment.playerId));
  const boss = livingRoles.find(assignment => assignment.role === 'mafia-boss');
  if (boss) return { playerId: boss.playerId, kind: 'boss' };
  const regularMafia = livingRoles.find(assignment => assignment.role === 'mafia');
  if (regularMafia) return { playerId: regularMafia.playerId, kind: 'mafia' };
  const silencer = livingRoles.find(assignment => assignment.role === 'silencer');
  if (silencer) return { playerId: silencer.playerId, kind: 'silencer-takeover' };
  return null;
}

export function getTownVoterIds(
  roles: readonly MafiaAssignment[],
  alivePlayerIds: readonly string[],
  silencedPlayerIds: readonly string[] = [],
): readonly string[] {
  const silenced = new Set(silencedPlayerIds);
  return alivePlayerIds.filter(playerId =>
    !silenced.has(playerId) && !isMafiaRole(roleForPlayer(roles, playerId)),
  );
}

export function shouldOfferGoodLeaderReveal(
  roles: readonly MafiaAssignment[],
  alivePlayerIds: readonly string[],
  votes: readonly MafiaVote[],
  alreadyRevealed: boolean,
): string | null {
  if (alreadyRevealed) return null;
  const alive = new Set(alivePlayerIds);
  const leader = roles.find(assignment => assignment.role === 'good-leader' && alive.has(assignment.playerId));
  if (!leader || !votes.some(vote => vote.targetId === leader.playerId)) return null;
  return leader.playerId;
}

export function resolveMafiaVotes(
  votes: readonly MafiaVote[],
  roles: readonly MafiaAssignment[],
  goodLeaderRevealed: boolean,
): MafiaVoteResult {
  const voteCounts = new Map<string, number>();
  for (const vote of votes) {
    const weight = goodLeaderRevealed && roleForPlayer(roles, vote.voterId) === 'good-leader' ? 3 : 1;
    voteCounts.set(vote.targetId, (voteCounts.get(vote.targetId) ?? 0) + weight);
  }

  if (!voteCounts.size) {
    return { eliminatedPlayerId: null, noElimination: true, tied: false, voteCounts };
  }
  const maximum = Math.max(...voteCounts.values());
  const leaders = [...voteCounts.entries()].filter(([, count]) => count === maximum);
  if (leaders.length !== 1) {
    return { eliminatedPlayerId: null, noElimination: true, tied: true, voteCounts };
  }

  const winner = leaders[0]![0];
  if (winner === NO_MAFIA_ELIMINATION) {
    return { eliminatedPlayerId: null, noElimination: true, tied: false, voteCounts };
  }
  return { eliminatedPlayerId: winner, noElimination: false, tied: false, voteCounts };
}

export function resolveMafiaNight(
  roles: readonly MafiaAssignment[],
  alivePlayerIds: readonly string[],
  actions: MafiaNightActions,
): MafiaNightResult {
  const alive = new Set(alivePlayerIds);
  const protectedIds = new Set(actions.doctorTargetIds.filter(id => alive.has(id)));
  const eliminated = new Set<string>();
  const silenced = new Set<string>();
  const protectedPlayers = new Set<string>();

  const attack = (targetId: string | null): void => {
    if (!targetId || !alive.has(targetId) || eliminated.has(targetId)) return;
    if (protectedIds.has(targetId)) protectedPlayers.add(targetId);
    else eliminated.add(targetId);
  };

  attack(actions.mafiaTargetId);
  attack(actions.silencerKillTargetId);

  for (const shot of actions.sniperShots) {
    if (!alive.has(shot.sniperId) || !shot.targetId || !alive.has(shot.targetId)) continue;
    if (isMafiaRole(roleForPlayer(roles, shot.targetId))) {
      attack(shot.targetId);
    } else {
      eliminated.add(shot.sniperId);
      attack(shot.targetId);
    }
  }

  for (const targetId of actions.silencerTargetIds) {
    if (alive.has(targetId) && !eliminated.has(targetId)) silenced.add(targetId);
  }

  for (const id of eliminated) silenced.delete(id);
  for (const id of eliminated) protectedPlayers.delete(id);
  return {
    eliminatedPlayerIds: [...eliminated],
    silencedPlayerIds: [...silenced],
    protectedPlayerIds: [...protectedPlayers],
  };
}

export function determineMafiaWinner(
  roles: readonly MafiaAssignment[],
  alivePlayerIds: readonly string[],
): MafiaWinner {
  const alive = new Set(alivePlayerIds);
  const mafiaCount = roles.filter(role => alive.has(role.playerId) && isMafiaRole(role.role)).length;
  const townCount = alive.size - mafiaCount;
  if (mafiaCount === 0) return 'town';
  if (mafiaCount >= townCount) return 'mafia';
  return null;
}
