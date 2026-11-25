import { isDuplicateAnswer, startsWithChallengeLetter } from '@/games/word/rules';

export interface LetterAnswer {
  readonly playerId:string;
  readonly text:string;
  readonly accepted:boolean;
}
export function validateLetterAnswer(
  answer:string,
  letter:string,
  previous:readonly LetterAnswer[],
  language:string,
):'empty'|'duplicate'|'wrong-letter'|'valid' {
  const value=answer.trim();
  if(!value)return 'empty';
  if(isDuplicateAnswer(value,previous.map(item=>item.text),language))return 'duplicate';
  if(!startsWithChallengeLetter(value,letter,language))return 'wrong-letter';
  return 'valid';
}