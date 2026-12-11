import { describe, expect, it } from 'vitest';
import { advanceIdentityHandoff, evaluateIdentityGuess, hasCompletedIdentityHandoff, normalizeIdentity, selectIdentityPlayer } from './rules';

describe('Who Am I? rules',()=>{
  it('selects a valid identity index for bounded random values',()=>{
    expect(selectIdentityPlayer(4,()=>0)).toBe(0);
    expect(selectIdentityPlayer(4,()=>0.999999)).toBe(3);
    expect(selectIdentityPlayer(4,()=>-1)).toBe(0);
    expect(selectIdentityPlayer(4,()=>2)).toBe(3);
  });
  it('accepts the full 20-player limit and rejects larger rosters',()=>{
    expect(selectIdentityPlayer(20)).toBeGreaterThanOrEqual(0);\n    expect(selectIdentityPlayer(20)).toBeLessThan(20);\n    expect(()=>selectIdentityPlayer(21)).toThrow(RangeError);
    expect(()=>selectIdentityPlayer(Number.MAX_SAFE_INTEGER+1)).toThrow(RangeError);
  });
  it('avoids selecting the same identity player in consecutive rounds',()=>{
    expect(selectIdentityPlayer(4,()=>0,0)).toBe(1);
    expect(selectIdentityPlayer(4,()=>0.999999,0)).toBe(3);
  });
  it('rejects invalid player counts',()=>{
    expect(()=>selectIdentityPlayer(1)).toThrow(RangeError);
    expect(()=>selectIdentityPlayer(2.5)).toThrow(RangeError);
  });
  it('shows the private identity to every player before ending the handoff',()=>{
    expect(hasCompletedIdentityHandoff(0,4)).toBe(false);
    expect(hasCompletedIdentityHandoff(1,4)).toBe(false);
    expect(hasCompletedIdentityHandoff(2,4)).toBe(false);
    expect(hasCompletedIdentityHandoff(3,4)).toBe(true);
    expect(hasCompletedIdentityHandoff(2,3)).toBe(true);
    expect(hasCompletedIdentityHandoff(1,2)).toBe(true);
  });
  it('finishes identity reveals after every non-subject player has seen the card', () => {
    const first = advanceIdentityHandoff(0, 4);
    const second = advanceIdentityHandoff(first.completedHandoffs, 4);
    const third = advanceIdentityHandoff(second.completedHandoffs, 4);

    expect([first.complete, second.complete, third.complete]).toEqual([false, false, true]);
    expect(third.completedHandoffs).toBe(3);
  });
  it('finishes the only required reveal in a two-player game', () => {
    expect(advanceIdentityHandoff(0, 2)).toEqual({ completedHandoffs: 1, complete: true });
  });
  it('rejects progress beyond the final reveal', () => {
    expect(() => advanceIdentityHandoff(3, 4)).toThrow(RangeError);
  });
  it('rejects invalid handoff counts',()=>{
    expect(()=>hasCompletedIdentityHandoff(-1,4)).toThrow(RangeError);
    expect(()=>hasCompletedIdentityHandoff(0,1)).toThrow(RangeError);
  });
  it('normalizes Arabic diacritics, tatweel and punctuation',()=>{
    expect(normalizeIdentity('السَّلَامُ عَلَيْكُم!','ar')).toBe('السلامعليكم');
    expect(evaluateIdentityGuess('السَّلَامُ','السلام','ar')).toBe(true);
  });
  it('accepts common Arabic hamza and taa marbuta spelling variants',()=>{
    expect(evaluateIdentityGuess('اسد','أَسَد','ar')).toBe(true);
    expect(evaluateIdentityGuess('مدرسه','مدرسة','ar')).toBe(true);
  });
  it('matches Unicode-equivalent and case-insensitive answers',()=>{
    expect(evaluateIdentityGuess('Ｃａｆé','café','en')).toBe(true);
    expect(evaluateIdentityGuess('   ','answer','en')).toBe(false);
  });
});
