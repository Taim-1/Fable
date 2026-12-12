import { describe, expect, it } from 'vitest';
import { isRetryableChainInput, normalizeChainWord, validateNextWord } from '@/games/word-chain/rules';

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
  it('ignores Arabic diacritics when comparing letters', () => {
    expect(validateNextWord('ةمر', 'مَدْرَسَة', ['مدرسة'], 'ar')).toBe('valid');
  });
  it('normalizes common Arabic letter variants for fair word chaining', () => {
    expect(normalizeChainWord('أُولَى', 'ar')).toBe('اولي');
    expect(validateNextWord('هلال', 'مدرسة', ['مدرسة'], 'ar')).toBe('valid');
    expect(validateNextWord('ياسمين', 'فتى', ['فتى'], 'ar')).toBe('valid');
  });
  it('keeps malformed formatting retryable without consuming the turn', () => {
    expect(isRetryableChainInput('empty')).toBe(true);
    expect(isRetryableChainInput('letters-only')).toBe(true);
    expect(isRetryableChainInput('multiple-words')).toBe(true);
    expect(isRetryableChainInput('wrong-letter')).toBe(false);
    expect(isRetryableChainInput('duplicate')).toBe(false);
    expect(isRetryableChainInput('valid')).toBe(false);
  });

  it('rejects more than one word in a single turn', () => {
    expect(validateNextWord('ice cream', 'apple', ['apple'], 'en')).toBe('multiple-words');
    expect(validateNextWord('  pomme verte  ', 'pomme', ['pomme'], 'fr')).toBe('multiple-words');
    expect(validateNextWord('بيت كبير', 'مدرسة', ['مدرسة'], 'ar')).toBe('multiple-words');
  });
  it('rejects empty input', () => {
    expect(validateNextWord('  ', 'apple', ['apple'], 'en')).toBe('empty');
    expect(validateNextWord('!!!', 'apple', ['apple'], 'en')).toBe('empty');
  });
  it('rejects numbers and mixed alphanumeric entries instead of accepting them as words', () => {
    expect(validateNextWord('123', 'apple', [], 'en')).toBe('letters-only');
    expect(validateNextWord('e2', 'apple', [], 'en')).toBe('letters-only');
    expect(validateNextWord('٣abc', 'مدرسة', [], 'ar')).toBe('letters-only');
  });

  it('ignores accents when matching French and Spanish starting letters', () => {
    expect(normalizeChainWord('Éléphant', 'fr')).toBe('elephant');
    expect(normalizeChainWord('CAFÉ', 'fr')).toBe('cafe');
    expect(validateNextWord('école', 'café', [], 'fr')).toBe('valid');
    expect(validateNextWord('árbol', 'sofá', [], 'es')).toBe('valid');
  });

  it('normalizes Arabic hamza forms so common words can continue the chain', () => {
    expect(normalizeChainWord('ماء', 'ar')).toBe('ماا');
    expect(validateNextWord('أمل', 'ماء', [], 'ar')).toBe('valid');
    expect(validateNextWord('إبرة', 'سماء', [], 'ar')).toBe('valid');
  });

});
