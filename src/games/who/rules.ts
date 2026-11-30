export function selectIdentityPlayer(playerCount:number,random:()=>number=Math.random,previousIndex:number|null=null):number {
  if(!Number.isSafeInteger(playerCount)||playerCount<2||playerCount>18)throw new RangeError('Who Am I? requires between two and eighteen players.');
  const eligible=Array.from({length:playerCount},(_,index)=>index).filter(index=>index!==previousIndex);
  const sample=random();
  const safeSample=Number.isFinite(sample)?Math.max(0,Math.min(.999999999,sample)):0;
  return eligible[Math.floor(safeSample*eligible.length)]??0;
}

export function normalizeIdentity(value:string,language:string):string {
  return value.normalize('NFKC')
    .toLocaleLowerCase(language)
    .replace(/[\u064B-\u065F\u0670\u0640]/gu,'')
    .replace(/[أإآ]/g,'ا').replace(/ى/g,'ي')
    .replace(/[^\p{L}\p{N}]+/gu,'')
    .trim();
}

export function evaluateIdentityGuess(guess:string,answer:string,language:string):boolean {
  const normalizedGuess=normalizeIdentity(guess,language);
  const normalizedAnswer=normalizeIdentity(answer,language);
  const comparable=(value:string)=>language==='ar'?value.replace(/ة/g,'ه'):value;
  return normalizedGuess.length>0&&comparable(normalizedGuess)===comparable(normalizedAnswer);
}

/** Returns true once every player has had one private identity reveal. */
export function hasCompletedIdentityHandoff(completedHandoffs: number, playerCount: number): boolean {
  if (!Number.isInteger(playerCount) || playerCount < 2 || !Number.isInteger(completedHandoffs) || completedHandoffs < 0) {
    throw new RangeError('Identity handoff requires valid player and handoff counts.');
  }
  return completedHandoffs >= playerCount - 1;
}


export interface IdentityHandoffProgress {
  readonly completedHandoffs: number;
  readonly complete: boolean;
}

/** Counts the reveal that just finished and reports when all non-subject players have seen the identity. */
export function advanceIdentityHandoff(
  completedHandoffs: number,
  playerCount: number,
): IdentityHandoffProgress {
  if (!Number.isInteger(playerCount) || playerCount < 2
    || !Number.isInteger(completedHandoffs)
    || completedHandoffs < 0
    || completedHandoffs >= playerCount - 1) {
    throw new RangeError('Identity handoff progress is outside the valid range.');
  }
  const nextCount = completedHandoffs + 1;
  return {
    completedHandoffs: nextCount,
    complete: hasCompletedIdentityHandoff(nextCount, playerCount),
  };
}
