export function selectOutsider(playerCount:number,random:()=>number=Math.random):number {
  if(!Number.isInteger(playerCount)||playerCount<3)throw new RangeError('Outside the Story requires at least three players.');
  return Math.floor(Math.max(0,Math.min(.999999999,random()))*playerCount);
}
export function resolveOutsiderVote(votes:readonly number[],outsiderIndex:number):{caught:boolean;tie:boolean;counts:readonly number[]} {
  const counts=Array.from({length:votes.length},()=>0);
  for(const vote of votes)if(Number.isInteger(vote)&&vote>=0&&vote<counts.length)counts[vote]=(counts[vote]??0)+1;
  const high=Math.max(0,...counts);
  const leaders=counts.flatMap((count,index)=>count===high?[index]:[]);
  const tie=leaders.length!==1;
  return {caught:!tie&&leaders[0]===outsiderIndex,tie,counts};
}