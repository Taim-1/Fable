import { beforeEach, describe, expect, it } from 'vitest';
import { UniquePool } from '@/core/unique-pool';
import type { ContentItem } from '@/domain/types';

interface Demo { readonly prompt:string }
const items:readonly ContentItem<Demo>[]=[
 {id:'one',familyId:'family-one',value:{prompt:'A lighthouse'}},
 {id:'two',familyId:'family-two',value:{prompt:'A glass garden'}},
 {id:'three',familyId:'family-three',value:{prompt:'A clockwork bird'}},
];

beforeEach(()=>localStorage.clear());

describe('UniquePool',()=>{
 it('does not repeat a prompt within the same cycle',async()=>{
  const pool=new UniquePool<Demo>('charades');
  const drawn=[];
  for(let index=0;index<items.length;index+=1)drawn.push(await pool.draw(items,()=>0));
  expect(new Set(drawn.map(item=>item.item.id)).size).toBe(items.length);
  expect(drawn.map(item=>item.cycle)).toEqual([1,1,1]);
  expect(drawn[2]?.remaining).toBe(0);
 });
 it('persists history after a new pool instance is created',async()=>{
  await new UniquePool<Demo>('word').draw(items,()=>0);
  const next=await new UniquePool<Demo>('word').draw(items,()=>0);
  expect(next.item.id).toBe('two');
 });
 it('skips semantically related family variants in the same cycle',async()=>{
  const pool=new UniquePool<Demo>('outside');
  const bank=[
   {id:'topic-a-en',familyId:'same-topic',value:{prompt:'A space observatory'}},
   {id:'topic-a-ar',familyId:'same-topic',value:{prompt:'مرصد فضائي'}},
   {id:'topic-b',familyId:'other-topic',value:{prompt:'An underwater station'}},
  ];
  await pool.draw(bank,()=>0);
  const next=await pool.draw(bank,()=>0);
  expect(next.item.familyId).toBe('other-topic');
 });
 it('starts a new cycle only after all families have been used',async()=>{
  const pool=new UniquePool<Demo>('draw');
  const first=await pool.draw(items,()=>0);
  const second=await pool.draw(items,()=>0);
  const third=await pool.draw(items,()=>0);
  const fourth=await pool.draw(items,()=>0);
  expect(first.cycle).toBe(1);
  expect(second.cycle).toBe(1);
  expect(third.cycle).toBe(1);
  expect(fourth.cycle).toBe(2);
  expect(fourth.item.familyId).not.toBe(third.item.familyId);
 });
 it('keeps category histories isolated from each other',async()=>{
  const food=new UniquePool<Demo>('outside','food');
  const drinks=new UniquePool<Demo>('outside','drinks');
  const firstFood=await food.draw(items,()=>0);
  const firstDrink=await drinks.draw(items,()=>0);
  const secondFood=await new UniquePool<Demo>('outside','food').draw(items,()=>0);
  expect(firstFood.item.id).toBe('one');
  expect(firstDrink.item.id).toBe('one');
  expect(secondFood.item.id).toBe('two');
 });
 it('rejects an empty content pack',async()=>{
  const pool=new UniquePool<Demo>('word-chain');
  await expect(pool.draw([])).rejects.toThrow('No content is available');
 });
});