import type { GamePlayer, GameWinner, MafiaRole, RoleAssignment } from '@/types/game';
import { shuffle, type RandomSource } from '@/utils/random';
export { tallyVotes } from '@/utils/voting';
export function getMafiaCount(count: number): number {
  if (!Number.isInteger(count) || count < 4 || count > 20) throw new RangeError('Mafia supports 4–20 players.');
  if (count <= 5) return 1;
  if (count <= 8) return 2;
  if (count <= 12) return 3;
  if (count <= 16) return 4;
  return 5;
}
export function assignMafiaRoles(players: readonly GamePlayer[], random: RandomSource = Math.random): RoleAssignment[] {
  const mafiaCount = getMafiaCount(players.length);
  const roles: MafiaRole[] = [...Array.from({length:mafiaCount},()=> 'mafia' as const),'doctor','detective',
    ...Array.from({length:players.length-mafiaCount-2},()=> 'citizen' as const)];
  const shuffled = shuffle(roles, random);
  return players.map((player,index)=>({playerId:player.id,role:shuffled[index] ?? 'citizen'}));
}
export function getMafiaTargets(aliveIds: readonly string[], roles: readonly RoleAssignment[]): string[] {
  const mafiaIds = new Set(roles.filter(assignment => assignment.role === 'mafia').map(assignment => assignment.playerId));
  return aliveIds.filter(playerId => !mafiaIds.has(playerId));
}

export function getInvestigationAlignment(role: MafiaRole): 'mafia' | 'citizen' {
  return role === 'mafia' ? 'mafia' : 'citizen';
}

export function resolveNight(victimId: string|null, protectedId: string|null, aliveIds: readonly string[]): string|null {
  if(victimId===null||!aliveIds.includes(victimId)||victimId===protectedId)return null;
  return victimId;
}
export function getMafiaWinner(aliveIds: readonly string[], roles: readonly RoleAssignment[]): GameWinner|null {
  const alive=new Set(aliveIds);
  const mafia=roles.filter(role=>alive.has(role.playerId)&&role.role==='mafia').length;
  const others=alive.size-mafia;
  if(mafia===0)return 'town';
  if(mafia>=others)return 'mafia';
  return null;
}
