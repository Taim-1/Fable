import { describe, expect, it } from 'vitest';
import { OUTSIDE_CATEGORIES, OUTSIDE_EXTRA_ITEMS } from '@/data/outside-categories';
import { getContentBank } from '@/data/content';

describe('Outside the Story category library',()=>{
 it('provides the eight agreed categories exactly once',()=>{
  expect(OUTSIDE_CATEGORIES.map(item=>item.id)).toEqual([
   'food','drinks','places','animals','tools','clothing','sports','transport',
  ]);
 });
 it('assigns every available topic to exactly one of the eight categories',()=>{
  const bank=getContentBank('outside','ar');
  const extraIds = new Set(OUTSIDE_EXTRA_ITEMS.map(item => item.id));
  expect(bank.length).toBeGreaterThanOrEqual(OUTSIDE_EXTRA_ITEMS.length + 20);
  expect(bank.filter(item => extraIds.has(item.id))).toHaveLength(OUTSIDE_EXTRA_ITEMS.length);
  for(const category of OUTSIDE_CATEGORIES){
   const entries=bank.filter(item=>item.value.category===category.id);
   expect(entries.length).toBeGreaterThanOrEqual(18);
   for(const entry of entries){
    for(const language of ['ar','en','fr','es'] as const)expect(entry.value.title[language].trim()).not.toBe('');
   }
  }
 });


 it('keeps food internally grouped while exposing only the single Food category',()=>{
  const foods=OUTSIDE_EXTRA_ITEMS.filter(item=>item.value.category==='food');
  const groups=new Set(foods.map(item=>item.value.subcategory));
  expect(groups).toEqual(new Set(['main-dishes','quick-meals','bakery','desserts','soups-salads','snacks']));
  expect(foods.every(item=>typeof item.value.subcategory==='string')).toBe(true);
  expect(OUTSIDE_CATEGORIES.filter(item=>item.id==='food')).toHaveLength(1);
 });

 it('keeps visible category words unique in every supported language',()=>{
  const bank=getContentBank('outside','ar');
  const normalize=(value:string)=>value.normalize('NFKC').toLowerCase()
   .replace(/[\u064B-\u065F\u0670\u0640]/gu,'')
   .replace(/\p{M}/gu,'')
   .replace(/[\s\p{P}\p{S}]+/gu,'');
  for(const category of OUTSIDE_CATEGORIES){
   const entries=bank.filter(item=>item.value.category===category.id);
   for(const language of ['ar','en','fr','es'] as const){
    const labels=entries.map(item=>normalize(item.value.title[language]));
    expect(new Set(labels).size,category.id+' / '+language).toBe(labels.length);
   }
  }
 });
 it('keeps the sports starter words familiar and clear',()=>{
  const sports=OUTSIDE_EXTRA_ITEMS.filter(item=>item.value.category==='sports').map(item=>item.value.title.en);
  for(const name of ['Football','Basketball','Tennis','Swimming','Wrestling','Weightlifting','Athletics','Horse riding']) {
   expect(sports).toContain(name);
  }
  for(const name of ['Surfing','Rowing','Rock climbing','Fencing','Skateboarding']) {
   expect(sports).not.toContain(name);
  }
 });
 it('provides a useful localized starter bank for every non-place category',()=>{
  for(const category of OUTSIDE_CATEGORIES.filter(item=>item.id!=='places')){
   const entries=OUTSIDE_EXTRA_ITEMS.filter(item=>item.value.category===category.id);
   expect(entries.length).toBeGreaterThanOrEqual(20);
   expect(new Set(entries.map(item=>item.id)).size).toBe(entries.length);
   for(const entry of entries){
    expect(entry.value.title.ar.trim()).not.toBe('');
    expect(entry.value.title.en.trim()).not.toBe('');
    expect(entry.value.title.fr.trim()).not.toBe('');
    expect(entry.value.title.es.trim()).not.toBe('');
   }
  }
 });
});
