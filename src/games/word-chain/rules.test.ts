import { describe, expect, it } from 'vitest';
import { normalizeChainWord, validateNextWord } from '@/games/word-chain/rules';

describe('Word Chain rules', () => {
  it('accepts a word beginning with the previous final letter', () => {
    expect(validateNextWord('elephant', 'apple', ['apple'], 'en')).toBe('valid');
  });
  it('rejects a word with the wrong starting letter', () => {
    expect(validateNextWord('house', 'apple', ['apple'], 'en')).toBe('wrong-letter');
  });
  it('rejects duplicates regardless of letter case', () => {
    expect(validateNextWord('River', 'river', ['river'], 'en')).toBe('duplicate');
  });
  it('ignores Arabic diacritics and treats final taa marbuta as haa for the next turn', () => {
    expect(validateNextWord('هلال', 'مَدْرَسَة', ['مدرسة'], 'ar')).toBe('valid');
    expect(validateNextWord('ةمر', 'مَدْرَسَة', ['مدرسة'], 'ar')).toBe('wrong-letter');
  });
  it('rejects multiple words in a single turn', () => {
    expect(validateNextWord('hello there', 'apple', ['apple'], 'en')).toBe('multiple-words');
    expect(validateNextWord('  hello   there  ', 'apple', ['apple'], 'en')).toBe('multiple-words');
  });
  it('normalizes common Arabic letter variants for fair word chaining', () => {
    expect(normalizeChainWord('أُولَى', 'ar')).toBe('اولي');
    expect(validateNextWord('هلال', 'مدرسة', ['مدرسة'], 'ar')).toBe('valid');
    expect(validateNextWord('ياسمين', 'فتى', ['فتى'], 'ar')).toBe('valid');
  });
  it('rejects empty input', () => {
    expect(validateNextWord('  ', 'apple', ['apple'], 'en')).toBe('empty');
  });
});
