export function checkSequenceStep(sequence:readonly string[],index:number,choice:string):'wrong'|'continue'|'complete' {
  if(sequence[index]!==choice)return 'wrong';
  return index===sequence.length-1?'complete':'continue';
}
export function createMemoryChoices(sequence:readonly string[],decoys:readonly string[],random:()=>number=Math.random):readonly string[] {
  const unique=[...new Set([...sequence,...decoys.filter(item=>!sequence.includes(item)).slice(0,4)])];
  for(let i=unique.length-1;i>0;i--){const j=Math.floor(Math.max(0,Math.min(.999999,random()))*(i+1));[unique[i],unique[j]]=[unique[j]!,unique[i]!];}
  return unique;
}