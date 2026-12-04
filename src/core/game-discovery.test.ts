import { describe, expect, it } from 'vitest';
import { pickSurpriseGame } from '@/core/game-discovery';

const games=[{id:'mafia'},{id:'charades'},{id:'draw'}] as const;

describe('pickSurpriseGame',()=>{
 it('returns null for an empty catalogue',()=>expect(pickSurpriseGame([],null)).toBeNull());
 it('does not repeat the previous surprise when alternatives exist',()=>{
  expect(pickSurpriseGame(games,'mafia',()=>0)?.id).toBe('charades');
 });
 it('uses the only game when the catalogue contains one item',()=>{
  expect(pickSurpriseGame([{id:'draw'}],'draw')?.id).toBe('draw');
 });
 it('clamps out-of-range random samples safely',()=>{
  expect(pickSurpriseGame(games,null,()=>2)?.id).toBe('draw');
  expect(pickSurpriseGame(games,null,()=>-1)?.id).toBe('mafia');
 });
});
