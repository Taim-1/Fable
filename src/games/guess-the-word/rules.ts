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

export interface NextWordTurn {
  readonly index: number;
  readonly round: number;
  readonly finished: boolean;
}

export function getNextWordTurn(
  playerCount: number,
  currentIndex: number,
  currentRound: number,
  maxRounds = 2,
): NextWordTurn {
  if (!Number.isInteger(playerCount) || playerCount < 4 || playerCount > 20) {
    throw new RangeError('Guess the Word supports 4–20 players.');
  }
  if (!Number.isInteger(currentIndex) || currentIndex < 0 || currentIndex >= playerCount) {
    throw new RangeError('The current player index is outside the active team.');
  }
  if (!Number.isInteger(currentRound) || currentRound < 1 || !Number.isInteger(maxRounds) || maxRounds < 1) {
    throw new RangeError('Round numbers must be positive integers.');
  }

  const index = (currentIndex + 1) % playerCount;
  const completedRound = index === 0;
  const round = completedRound ? currentRound + 1 : currentRound;
  return { index, round, finished: completedRound && currentRound >= maxRounds };
}
export function getTeamWinner(scoreA:number,scoreB:number):GameWinner{
  if(scoreA===scoreB)return 'draw';
  return scoreA>scoreB?'team-a':'team-b';
}
