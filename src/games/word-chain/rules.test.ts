import { describe, expect, it } from 'vitest';
import { validateNextWord } from '@/games/word-chain/rules';

describe('Word Chain rules',()=>{
  it('accepts a word beginning with the previous final letter',()=>{
    expect(validateNextWord('river','apple',['apple'],'en')).toBe('valid');
  });
  it('rejects a word with the wrong starting letter',()=>{
    expect(validateNextWord('house','apple',['apple'],'en')).toBe('wrong-letter');
  });
  it('rejects duplicates regardless of letter case',()=>{
    expect(validateNextWord('River','apple',['apple','river'],'en')).toBe('duplicate');
  });
  it('ignores Arabic diacritics when comparing letters',()=>{
    expect(validateNextWord('ةمر','مدرسة',['مدرسة'],'ar')).toBe('valid');
  });
  it('rejects empty input',()=>{
    expect(validateNextWord('  ','apple',['apple'],'en')).toBe('empty');
  });
});
