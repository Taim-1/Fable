import { describe, expect, it } from 'vitest';
import { scoreCharade } from './rules';

describe('Charades scoring',()=>{
  it('awards one point for a correct answer with no streak',()=>{
    expect(scoreCharade(true,0)).toEqual({points:1,nextStreak:1});
  });
  it('caps the streak bonus at two extra points',()=>{
    expect(scoreCharade(true,8)).toEqual({points:3,nextStreak:9});
  });
  it('normalizes invalid streak values before awarding points',()=>{
    expect(scoreCharade(true,Number.NaN)).toEqual({points:1,nextStreak:1});
    expect(scoreCharade(true,-4)).toEqual({points:1,nextStreak:1});
    expect(scoreCharade(true,Number.POSITIVE_INFINITY)).toEqual({points:1,nextStreak:1});
  });
  it('keeps the streak within safe integer bounds',()=>{
    expect(scoreCharade(true,Number.MAX_SAFE_INTEGER)).toEqual({points:3,nextStreak:Number.MAX_SAFE_INTEGER});
  });
  it('resets the streak after an incorrect answer',()=>{
    expect(scoreCharade(false,4)).toEqual({points:0,nextStreak:0});
  });
});
