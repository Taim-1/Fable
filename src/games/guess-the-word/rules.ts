import type { GameWinner } from '@/types/game';
import { pickRandom, type RandomSource } from '@/utils/random';
export function createBalancedTeams(players:readonly {id:string}[]):{a:string[];b:string[]}{
  if(players.length<4||players.length>20)throw new RangeError('Guess the Word supports 4–20 players.');
  const a:string[]=[];const b:string[]=[];
  players.forEach((player,index)=>(index%2===0?a:b).push(player.id));
  return {a,b};
}
export function chooseNextWord(words:readonly string[],previous?:string,random:RandomSource=Math.random):string{
  if(words.length===0)throw new RangeError('The word list is empty.');
  const choices=words.length>1?words.filter(word=>word!==previous):words;
  return pickRandom(choices.length>0?choices:words,random);
}
export function getTeamWinner(scoreA:number,scoreB:number):GameWinner{
  if(scoreA===scoreB)return 'draw';
  return scoreA>scoreB?'team-a':'team-b';
}
