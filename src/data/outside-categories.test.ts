import { describe, expect, it } from 'vitest';
import { OUTSIDE_CATEGORIES, OUTSIDE_EXTRA_ITEMS } from '@/data/outside-categories';

describe('Outside the Story category library',()=>{
 it('provides the ten agreed categories exactly once',()=>{
  expect(OUTSIDE_CATEGORIES.map(item=>item.id)).toEqual([
   'food','drinks','places','animals','professions','tools','clothing','sports','transport','nature',
  ]);
 });
 it('provides a useful localized starter bank for every non-place category',()=>{
  for(const category of OUTSIDE_CATEGORIES.filter(item=>item.id!=='places')){
   const entries=OUTSIDE_EXTRA_ITEMS.filter(item=>item.value.category===category.id);
   expect(entries.length).toBeGreaterThanOrEqual(10);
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
