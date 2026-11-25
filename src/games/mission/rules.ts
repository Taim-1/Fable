export function chooseMissionHolder(playerCount:number,random:()=>number=Math.random):number {
  if(playerCount<4)throw new RangeError('Secret Mission requires at least four players.');
  return Math.floor(Math.max(0,Math.min(.999999999,random()))*playerCount);
}
export function evaluateMissionGuess(votes:readonly number[],holder:number):boolean {
  if(!votes.length)return false;
  const counts=new Map<number,number>();
  votes.forEach(vote=>counts.set(vote,(counts.get(vote)??0)+1));
  const max=Math.max(...counts.values());
  const winners=[...counts].filter(([,count])=>count===max).map(([id])=>id);
  return winners.length===1&&winners[0]===holder;
}