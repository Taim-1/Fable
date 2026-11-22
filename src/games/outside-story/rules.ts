import type { GamePlayer } from '@/types/game';
import { randomIndex } from '@/utils/random';
import { tallyVotes } from '@/utils/voting';
export function chooseOutsider(players: readonly GamePlayer[], random:()=>number=Math.random): string {
  if(players.length<3||players.length>20)throw new RangeError('Outside the Story supports 3–20 players.');
  return players[randomIndex(players.length,random)]?.id ?? players[0]?.id ?? '';
}
export function evaluateOutsiderGuess(secret:string,guess:string):boolean {
  const normalize=(value:string)=>value.trim().normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}\p{S}]/gu,'').replace(/\s+/g,' ');
  return normalize(secret)!==''&&normalize(secret)===normalize(guess);
}
export function resolveOutsideVote(votes:readonly string[],playerIds:readonly string[],outsiderId:string) {
  const result=tallyVotes(votes,playerIds);
  return {result,outsiderCaught:result.winnerId===outsiderId};
}
