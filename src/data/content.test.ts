import { beforeEach, describe, expect, it } from 'vitest';
import { getContentBank } from '@/data/content';
import { UniquePool } from '@/core/unique-pool';
import { OUTSIDE_CATEGORIES } from '@/data/outside-categories';
import type { GameId, Language } from '@/domain/types';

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
  it('provides a healthy starter set for every non-Mafia game', () => {
    expect(getContentBank('word','ar').length).toBeGreaterThanOrEqual(40);
    expect(getContentBank('who','ar').length).toBeGreaterThanOrEqual(40);
    expect(getContentBank('charades','ar').length).toBeGreaterThanOrEqual(35);
    expect(getContentBank('draw','ar').length).toBeGreaterThanOrEqual(35);
    expect(getContentBank('most-likely','ar').length).toBeGreaterThanOrEqual(35);
    expect(getContentBank('word-chain','ar').length).toBeGreaterThanOrEqual(45);
  });

  it('keeps the expanded starter counts available in every supported language', () => {
    const minimums: Partial<Record<GameId, number>> = {
      word: 40,
      who: 40,
      charades: 35,
      draw: 35,
      'most-likely': 35,
      'word-chain': 45,
    };
    for (const language of languages) {
      for (const [game, minimum] of Object.entries(minimums) as [GameId, number][]) {
        expect(getContentBank(game, language).length, game + ':' + language).toBeGreaterThanOrEqual(minimum);
      }
    }
  });

  it('keeps every approved game playable across repeated content cycles',async()=>{
    for(const game of games){
      if(game==='mafia')continue;
      const bank=getContentBank(game,'ar');
      const pool=new UniquePool(game);
      const draws=[];
      for(let index=0;index<=bank.length;index+=1)draws.push(await pool.draw(bank,()=>0));
      const final=draws[draws.length-1];
      expect(final?.cycle,game).toBe(2);
      expect(final?.startedNewCycle,game).toBe(true);
      expect(final?.item.id,game).not.toBe(draws[draws.length-2]?.item.id);
    }
  });

  it('keeps the Places fallback focused on familiar everyday places',()=>{
    const names=getContentBank('outside','ar')
      .filter(item=>item.value.category==='places')
      .map(item=>item.value.title.ar);
    for(const commonPlace of ['البيت','المدرسة','المستشفى','المطعم','السوق','الحديقة العامة','المطار']) {
      expect(names).toContain(commonPlace);
    }
    expect(names).not.toContain('ميناء فضائي');
    expect(names).not.toContain('القبة السماوية');
  });

  it('keeps starter labels globally unique across all Outside the Story categories',()=>{
    const normalize=(value:string,language:Language)=>{
      let label=value.normalize('NFKC').toLocaleLowerCase(language).normalize('NFD')
        .replace(/[\u064B-\u065F\u0670\u0640]/gu,'')
        .replace(/\p{M}/gu,'')
        .replace(/[أإآ]/g,'ا')
        .replace(/ى/g,'ي');
      if(language==='ar')label=label.replace(/ة/g,'ه');
      return label.replace(/[\s\p{P}\p{S}]+/gu,'');
    };
    for(const language of languages){
      const labels=getContentBank('outside',language).map(item=>normalize(item.value.title[language],language));
      expect(new Set(labels).size,language).toBe(labels.length);
    }
  });

  it('keeps each Outside the Story category cycling independently',async()=>{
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

  it('does not repeat Word Chain starter words in any language',()=>{
    for(const language of languages){
      const words=getContentBank('word-chain',language).map(item=>item.value.title[language].normalize('NFKC').toLocaleLowerCase(language));
      expect(new Set(words).size,language).toBe(words.length);
    }
  });
});
