export function selectIdentityPlayer(playerCount:number,random:()=>number=Math.random):number {
  if(!Number.isInteger(playerCount)||playerCount<2)throw new RangeError('Who Am I? requires at least two players.');
  const sample=random();
  const safeSample=Number.isFinite(sample)?Math.max(0,Math.min(.999999999,sample)):0;
  return Math.floor(safeSample*playerCount);
}

export function normalizeIdentity(value:string,language:string):string {
  return value.normalize('NFKC')
    .toLocaleLowerCase(language)
    .replace(/[\\u064B-\\u065F\\u0670\\u0640]/gu,'')
    .replace(/[’'\"\x60]/g,'')
    .replace(/[^\\p{L}\\p{N}]+/gu,'')
    .trim();
}

export function evaluateIdentityGuess(guess:string,answer:string,language:string):boolean {
  const normalizedGuess=normalizeIdentity(guess,language);
  return normalizedGuess.length>0&&normalizedGuess===normalizeIdentity(answer,language);
}
