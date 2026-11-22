import { pickRandom, type RandomSource } from '@/utils/random';
export function chooseIdentity(items:readonly string[],random:RandomSource=Math.random):string{return pickRandom(items,random)}
export function getWhoAmIScore(correctAnswers:number,pointsPerAnswer=1):number{
  if(!Number.isInteger(correctAnswers)||correctAnswers<0||!Number.isFinite(pointsPerAnswer)||pointsPerAnswer<0)return 0;
  return correctAnswers*pointsPerAnswer;
}
