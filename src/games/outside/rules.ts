export function selectOutsider(playerCount:number,random:()=>number=Math.random,previousIndex:number|null=null):number {
  if(!Number.isSafeInteger(playerCount)||playerCount<3||playerCount>18)throw new RangeError('Outside the Story requires between three and eighteen players.');
  const eligible=Array.from({length:playerCount},(_,index)=>index).filter(index=>index!==previousIndex);
  const sample=random();
  const safeSample=Number.isFinite(sample)?Math.max(0,Math.min(.999999999,sample)):0;
  return eligible[Math.floor(safeSample*eligible.length)]??0;
}

export function resolveOutsiderVote(votes:readonly number[],outsiderIndex:number):{caught:boolean;tie:boolean;counts:readonly number[]} {
  if(!Number.isSafeInteger(outsiderIndex)||outsiderIndex<0||outsiderIndex>=votes.length) {
    throw new RangeError('The outsider index must identify a player in the vote.');
  }
  const counts=Array.from({length:votes.length},()=>0);
  votes.forEach((vote,voterIndex)=>{
    if(!Number.isSafeInteger(vote)||vote<0||vote>=counts.length) {
      throw new RangeError('Every outsider vote must target a player in the round.');
    }
    if(vote!==voterIndex)counts[vote]=(counts[vote]??0)+1;
  });
  const high=Math.max(0,...counts);
  const leaders=counts.flatMap((count,index)=>count===high?[index]:[]);
  const tie=leaders.length!==1;
  return {caught:!tie&&leaders[0]===outsiderIndex,tie,counts};
}

export function normalizeOutsideGuess(value:string,language:string):string {
  return value.normalize('NFKC').toLocaleLowerCase(language)
    .replace(/[\u064B-\u065F\u0670\u0640]/g,'')
    .replace(/[أإآ]/g,'ا').replace(/ى/g,'ي')
    .replace(/[\s\p{P}\p{S}]+/gu,'');
}

export function isOutsideGuessCorrect(guess:string,answer:string,language:string):boolean {
  const normalizedAnswer=normalizeOutsideGuess(answer,language);
  const normalizedGuess=normalizeOutsideGuess(guess,language);
  const comparable=(value:string)=>language==='ar'?value.replace(/ة/g,'ه'):value;
  return normalizedAnswer.length>0&&comparable(normalizedGuess)===comparable(normalizedAnswer);
}
