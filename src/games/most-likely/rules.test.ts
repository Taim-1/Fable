import { describe, expect, it } from 'vitest';
import { tallyMostLikelyVotes } from '@/games/most-likely/rules';

describe('Most Likely vote tally',()=>{
  it('returns the player with the most votes',()=>{
    expect(tallyMostLikelyVotes([1,0,1,2,1],3)).toMatchObject({winners:[1],votesForWinner:3,counts:[1,3,1]});
  });
  it('returns all tied winners',()=>{
    expect(tallyMostLikelyVotes([0,1,0,1],2)).toMatchObject({winners:[0,1],votesForWinner:2});
  });
  it('ignores invalid player indexes',()=>{
    expect(tallyMostLikelyVotes([0,9,-1],2)).toMatchObject({winners:[0],votesForWinner:1,counts:[1,0]});
  });
  it('rejects an impossible player count',()=>{
    expect(()=>tallyMostLikelyVotes([0],1)).toThrow(RangeError);
    expect(()=>tallyMostLikelyVotes([],0)).toThrow(RangeError);
  });
  it('rejects more votes than there are players',()=>{
    expect(()=>tallyMostLikelyVotes([0,1,0],2)).toThrow(RangeError);
  });
});
