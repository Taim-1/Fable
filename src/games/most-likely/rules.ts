export interface VoteTally {
  readonly winners: readonly number[];
  readonly votesForWinner: number;
  readonly counts: readonly number[];
}

export function tallyMostLikelyVotes(votes:readonly number[],playerCount:number):VoteTally {
  // Player count is normally derived from the active roster, but keep this
  // pure rules boundary safe when called with malformed runtime data.
  if(!Number.isSafeInteger(playerCount)||playerCount<=0||playerCount>18||votes.length>18) {
    return {counts:[],votesForWinner:0,winners:[]};
  }
  const counts=Array.from({length:playerCount},()=>0);
  for(const vote of votes) {
    if(Number.isSafeInteger(vote)&&vote>=0&&vote<playerCount)counts[vote]=(counts[vote]??0)+1;
  }
  const votesForWinner=Math.max(0,...counts);
  return {
    counts,
    votesForWinner,
    winners:counts.flatMap((count,index)=>count===votesForWinner&&votesForWinner>0?[index]:[]),
  };
}


/** Outside the Story forbids self-votes; Most Likely To explicitly allows them. */
export function isVoteTargetDisabled(
  gameId: 'outside' | 'most-likely',
  voterIndex: number,
  targetIndex: number,
): boolean {
  return gameId === 'outside' && voterIndex === targetIndex;
}
