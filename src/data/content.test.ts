import { beforeEach, describe, expect, it } from 'vitest';
import { getContentBank } from '@/data/content';
import type { GameId, Language } from '@/domain/types';
import { UniquePool } from '@/core/unique-pool';
import { OUTSIDE_CATEGORIES } from '@/data/outside-categories';

const games:readonly GameId[]=['mafia','outside','who','word','charades','most-likely','word-chain','draw'];
const languages:readonly Language[]=['ar','en','fr','es'];

beforeEach(() => localStorage.clear());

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
  it('keeps every approved game playable across repeated content cycles',async()=>{
    for(const game of games){
      if(game==='mafia')continue;
      const bank=getContentBank(game,'ar');
      const pool=new UniquePool(game);
      const draws=[];
      for(let index=0;index<=bank.length;index+=1)draws.push(await pool.draw(bank,()=>0));
      expect(draws[draws.length-1]?.cycle,game).toBe(2);
      expect(draws[draws.length-1]?.startedNewCycle,game).toBe(true);
      expect(draws[draws.length-1]?.item.id,game).not.toBe(draws[draws.length-2]?.item.id);
    }
  });

  it('keeps every Outside the Story category cycling independently',async()=>{
    for(const category of OUTSIDE_CATEGORIES){
      const bank=getContentBank('outside','ar').filter(item=>item.value.category===category.id);
      expect(bank.length,category.id).toBeGreaterThan(1);
      const pool=new UniquePool('outside',category.id);
      const draws=[];
      for(let index=0;index<=bank.length;index+=1)draws.push(await pool.draw(bank,()=>0));
      const final=draws[draws.length-1];
      expect(final?.cycle,category.id).toBe(2);
      expect(final?.startedNewCycle,category.id).toBe(true);
    }
  });

});
