import type { Language } from '@/domain/types';
export function formatNumber(language:Language,value:number,minimumIntegerDigits=1):string {
 const locale=language==='ar'?'ar':language;
 return new Intl.NumberFormat(locale,{useGrouping:false,minimumIntegerDigits,numberingSystem:language==='ar'?'arab':'latn'}).format(value);
}
export function formatPlayerCount(language:Language,count:number):string {
 const n=Math.max(0,Math.trunc(count));
 if(language==='ar'){
  const formatted=formatNumber(language,n);
  const plural=new Intl.PluralRules('ar').select(n);
  if(plural==='zero')return formatted+' لاعب';
  if(plural==='one')return 'لاعب واحد';
  if(plural==='two')return 'لاعبان';
  if(plural==='few')return formatted+' لاعبين';
  if(plural==='many')return formatted+' لاعباً';
  return formatted+' لاعب';
 }
 const noun=language==='fr'?(n===1?'joueur':'joueurs'):language==='es'?(n===1?'jugador':'jugadores'):(n===1?'player':'players');
 return formatNumber(language,n)+' '+noun;
}
export function formatPlayerRange(language:Language,min:number,max:number):string {
 if(language==='ar')return formatNumber(language,min)+'–'+formatNumber(language,max)+' لاعبين';
 const noun=language==='fr'?'joueurs':language==='es'?'jugadores':'players';
 return formatNumber(language,min)+'–'+formatNumber(language,max)+' '+noun;
}