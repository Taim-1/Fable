import { describe, expect, it } from 'vitest';
import { isOutsideGuessCorrect, normalizeOutsideGuess, resolveOutsiderVote, selectOutsider } from '@/games/outside/rules';

describe('Outside the Story rules',()=>{
 it('selects a valid outsider and rejects impossible player counts',()=>{
  expect(selectOutsider(5,()=>0.8)).toBe(4);
  expect(()=>selectOutsider(2)).toThrow(RangeError);
 });
 it('accepts the full 20-player limit and rejects larger rosters',()=>{
  expect(selectOutsider(20)).toBeGreaterThanOrEqual(0);\n  expect(selectOutsider(20)).toBeLessThan(20);\n  expect(()=>selectOutsider(21)).toThrow(RangeError);
  expect(()=>selectOutsider(Number.MAX_SAFE_INTEGER+1)).toThrow(RangeError);
 });
 it('avoids selecting the same outsider in consecutive rounds',()=>{
  expect(selectOutsider(4,()=>0,0)).toBe(1);
  expect(selectOutsider(4,()=>0.999999,0)).toBe(3);
 });
 it('finds the outsider only when the vote has one clear leader',()=>{
  expect(resolveOutsiderVote([2,0,2,2],2)).toMatchObject({caught:true,tie:false});
  expect(resolveOutsiderVote([1,0,1,0],1)).toMatchObject({caught:false,tie:true});
 });
 it('ignores self-votes so a player cannot vote for themselves',()=>{
  expect(resolveOutsiderVote([0,1,2,3],2)).toMatchObject({caught:false,tie:true,counts:[0,0,0,0]});
 });
 it('rejects outsider indexes and invalid votes outside the round roster',()=>{
  expect(()=>resolveOutsiderVote([1,0],2)).toThrow(RangeError);
  expect(()=>resolveOutsiderVote([],0)).toThrow(RangeError);
  expect(()=>resolveOutsiderVote([3,0,1],1)).toThrow(RangeError);
  expect(()=>resolveOutsiderVote([1.5,0,1],1)).toThrow(RangeError);
 });
 it('normalizes Arabic diacritics and tatweel',()=>{
  expect(normalizeOutsideGuess('مَـدْرَسَة','ar')).toBe('مدرسة');
  expect(isOutsideGuessCorrect('مَـدْرَسَة','مدرسة','ar')).toBe(true);
 });
 it('accepts common Arabic hamza and taa marbuta spelling variants',()=>{
  expect(isOutsideGuessCorrect('اسد','أَسَد','ar')).toBe(true);
  expect(isOutsideGuessCorrect('مدرسه','مدرسة','ar')).toBe(true);
 });
 it('ignores spacing and punctuation without accepting an empty answer',()=>{
  expect(isOutsideGuessCorrect('Ice-Cream!','ice cream','en')).toBe(true);
  expect(isOutsideGuessCorrect('   ','','en')).toBe(false);
 });
});
