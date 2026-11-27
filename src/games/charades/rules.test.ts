import { describe, expect, it } from 'vitest';
import { scoreCharade } from './rules';

describe('Charades scoring',()=>{
  it('awards one point for a correct answer with no streak',()=>{
    expect(scoreCharade(true,0)).toEqual({points:1,nextStreak:1});
  });
  it('caps the streak bonus at two extra points',()=>{
    expect(scoreCharade(true,8)).toEqual({points:3,nextStreak:9});
  });
  it('resets the streak after an incorrect answer',()=>{
    expect(scoreCharade(false,4)).toEqual({points:0,nextStreak:0});
  });
  it('rejects invalid streak values',()=>{
    expect(()=>scoreCharade(true,-1)).toThrow(RangeError);
    expect(()=>scoreCharade(true,1.5)).toThrow(RangeError);
    expect(()=>scoreCharade(true,Number.NaN)).toThrow(RangeError);
  });
});
