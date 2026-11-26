import { describe, expect, it } from 'vitest';
import { getContentBank } from '@/data/content';
import type { GameId, Language } from '@/domain/types';

const games:readonly GameId[]=['mafia','outside','who','word','charades','most-likely','word-chain','draw'];
const languages:readonly Language[]=['ar','en','fr','es'];

describe('localized offline content packs',()=>{
  it('uses unique stable IDs in every game bank',()=>{
    for(const game of games){
      const bank=getContentBank(game,'ar');
      expect(new Set(bank.map(item=>item.id)).size,game).toBe(bank.length);
    }
  });
  it('provides complete localized titles and prompts',()=>{
    for(const game of games){
      for(const language of languages){
        for(const item of getContentBank(game,language)){
          expect(item.value.title[language].trim(),item.id).not.toBe('');
          expect(item.value.prompt[language].trim(),item.id).not.toBe('');
        }
      }
    }
  });
  it('does not repeat Word Chain starter words in any language',()=>{
    for(const language of languages){
      const words=getContentBank('word-chain',language).map(item=>item.value.title[language].normalize('NFKC').toLocaleLowerCase(language));
      expect(new Set(words).size,language).toBe(words.length);
    }
  });
});
