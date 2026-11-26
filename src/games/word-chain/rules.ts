import type { Language } from '@/domain/types';

export type ChainValidation = 'valid' | 'empty' | 'wrong-letter' | 'duplicate';

export function normalizeChainWord(value: string, language: Language): string {
  const normalized = value.normalize('NFKC')
    .toLocaleLowerCase(language)
    .replace(/[\u064B-\u065F\u0670\u0640]/gu, '')
    .replace(/[\s\p{P}\p{S}]+/gu, '');
  return language === 'ar'
    ? normalized.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    : normalized;
}

export function validateNextWord(
  candidate: string,
  previous: string,
  used: readonly string[],
  language: Language,
): ChainValidation {
  const next = normalizeChainWord(candidate, language);
  const prior = Array.from(normalizeChainWord(previous, language));
  if (!next) return 'empty';
  if (!prior.length || Array.from(next)[0] !== prior[prior.length - 1]) return 'wrong-letter';
  if (used.some(word => normalizeChainWord(word, language) === next)) return 'duplicate';
  return 'valid';
}
