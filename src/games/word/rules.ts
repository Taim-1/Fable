export function normalizeAnswer(value:string,language:string):string {
  return value.normalize('NFKC')
    .toLocaleLowerCase(language)
    .replace(/[\u064B-\u065F\u0670\u0640]/g,'')
    .replace(/[’'"`]/g,'')
    .replace(/[^\p{L}\p{N}]+/gu,'')
    .trim();
}
export function isDuplicateAnswer(answer:string,previous:readonly string[],language:string):boolean {
  const normalized=normalizeAnswer(answer,language);
  return normalized.length>0&&previous.some(value=>normalizeAnswer(value,language)===normalized);
}
export function startsWithChallengeLetter(answer:string,letter:string,language:string):boolean {
  const normalize=(value:string)=>value.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').toLocaleLowerCase(language).trim();
  return normalize(answer).startsWith(normalize(letter));
}