export function selectIdentityPlayer(playerCount:number,random:()=>number=Math.random):number {
  if(playerCount<2)throw new RangeError('Who Am I? requires at least two players.');
  return Math.floor(Math.max(0,Math.min(.999999999,random()))*playerCount);
}
export function evaluateIdentityGuess(guess:string,answer:string,language:string):boolean {
  const normalize=(value:string)=>value.normalize('NFKC').toLocaleLowerCase(language).replace(/[^\p{L}\p{N}]+/gu,'').trim();
  return normalize(guess).length>0&&normalize(guess)===normalize(answer);
}