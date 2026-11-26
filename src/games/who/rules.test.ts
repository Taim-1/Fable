import { describe, expect, it } from 'vitest';
import { evaluateIdentityGuess, normalizeIdentity, selectIdentityPlayer } from './rules';

describe('Who Am I? rules',()=>{
  it('selects a valid identity index for bounded random values',()=>{
    expect(selectIdentityPlayer(4,()=>0)).toBe(0);
    expect(selectIdentityPlayer(4,()=>0.999999)).toBe(3);
    expect(selectIdentityPlayer(4,()=>-1)).toBe(0);
    expect(selectIdentityPlayer(4,()=>2)).toBe(3);
  });
  it('avoids selecting the same identity player in consecutive rounds',()=>{
    expect(selectIdentityPlayer(4,()=>0,0)).toBe(1);
    expect(selectIdentityPlayer(4,()=>0.999999,0)).toBe(3);
  });
  it('rejects invalid player counts',()=>{
    expect(()=>selectIdentityPlayer(1)).toThrow(RangeError);
    expect(()=>selectIdentityPlayer(2.5)).toThrow(RangeError);
  });
  it('normalizes Arabic diacritics, tatweel and punctuation',()=>{
    expect(normalizeIdentity('السَّلَامُ عَلَيْكُم!','ar')).toBe('السلامعليكم');
    expect(evaluateIdentityGuess('السَّلَامُ','السلام','ar')).toBe(true);
  });
  it('matches Unicode-equivalent and case-insensitive answers',()=>{
    expect(evaluateIdentityGuess('Ｃａｆé','café','en')).toBe(true);
    expect(evaluateIdentityGuess('   ','answer','en')).toBe(false);
  });
});
