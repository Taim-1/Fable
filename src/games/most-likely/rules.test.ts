import { describe, expect, it } from 'vitest';
import { isVoteTargetDisabled, tallyMostLikelyVotes } from '@/games/most-likely/rules';

describe('Most Likely vote tally',()=>{
  it('returns the player with the most votes',()=>{
    expect(tallyMostLikelyVotes([1,0,1,2,1],3)).toMatchObject({winners:[1],votesForWinner:3,counts:[1,3,1]});
  });
  it('returns all tied winners',()=>{
    expect(tallyMostLikelyVotes([0,1,0,1],2)).toMatchObject({winners:[0,1],votesForWinner:2});
  });
  it('returns an empty tally for invalid player counts',()=>{
    expect(tallyMostLikelyVotes([0],0)).toEqual({counts:[],votesForWinner:0,winners:[]});
    expect(tallyMostLikelyVotes([0],-1)).toEqual({counts:[],votesForWinner:0,winners:[]});
    expect(tallyMostLikelyVotes([0],1.5)).toEqual({counts:[],votesForWinner:0,winners:[]});
    expect(tallyMostLikelyVotes([0],Number.MAX_SAFE_INTEGER+1)).toEqual({counts:[],votesForWinner:0,winners:[]});
  });
  it('rejects roster sizes above the supported game maximum',()=>{
    expect(tallyMostLikelyVotes([0],19)).toEqual({counts:[],votesForWinner:0,winners:[]});
  });
  it('returns an empty tally when the voter list exceeds the supported 18-player maximum',()=>{
    expect(tallyMostLikelyVotes(Array.from({length:19},(_,index)=>index%2),2)).toEqual({counts:[],votesForWinner:0,winners:[]});
  });
  it('ignores invalid player indexes',()=>{
    expect(tallyMostLikelyVotes([0,9,-1],2)).toMatchObject({winners:[0],votesForWinner:1,counts:[1,0]});
  });
});


describe('self-voting policy', () => {
  it('allows self-voting in Most Likely To', () => {
    expect(isVoteTargetDisabled('most-likely', 1, 1)).toBe(false);
  });

  it('disables self-voting in Outside the Story', () => {
    expect(isVoteTargetDisabled('outside', 1, 1)).toBe(true);
    expect(isVoteTargetDisabled('outside', 1, 2)).toBe(false);
  });
});
