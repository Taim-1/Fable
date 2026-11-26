import { describe, expect, it } from 'vitest';
import { isDuplicateAnswer, normalizeAnswer, startsWithChallengeLetter } from './rules';

describe('Guess the Word rules',()=>{
  it('normalizes Arabic diacritics, tatweel, spacing and punctuation',()=>{
    expect(normalizeAnswer('السَّلَامُ ـ عَلَيْكُم!','ar')).toBe('السلامعليكم');
  });
  it('detects duplicate answers across punctuation and case',()=>{
    expect(isDuplicateAnswer('Hello!',['hello'],'en')).toBe(true);
    expect(isDuplicateAnswer('new word',['old word'],'en')).toBe(false);
    expect(isDuplicateAnswer('   ',[''],'en')).toBe(false);
  });
  it('checks the starting challenge letter with Arabic normalization',()=>{
    expect(startsWithChallengeLetter('أَسَد','أ','ar')).toBe(true);
    expect(startsWithChallengeLetter('قمر','ش','ar')).toBe(false);
  });
});
