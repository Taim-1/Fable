import type { ContentCard } from '@/domain/types';

export function evaluateCase(card:ContentCard,selectedSuspectId:string):boolean {
  return Boolean(card.culpritId)&&card.culpritId===selectedSuspectId;
}
export function canRevealNextClue(card:ContentCard,index:number):boolean {
  return index>=0&&index<(card.clues?.length??0)-1;
}