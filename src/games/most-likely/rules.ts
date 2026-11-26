export interface VoteTally {
  readonly winners: readonly number[];
  readonly votesForWinner: number;
  readonly counts: readonly number[];
}

export function tallyMostLikelyVotes(votes:readonly number[],playerCount:number):VoteTally {
  const counts=Array.from({length:playerCount},()=>0);
  for(const vote of votes) {
    if(Number.isInteger(vote)&&vote>=0&&vote<playerCount)counts[vote]=(counts[vote]??0)+1;
  }
  const votesForWinner=Math.max(0,...counts);
  return {
    counts,
    votesForWinner,
    winners:counts.flatMap((count,index)=>count===votesForWinner&&votesForWinner>0?[index]:[]),
  };
}
