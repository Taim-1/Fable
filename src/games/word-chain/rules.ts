import type { Language } from '@/domain/types';

export type ChainValidation = 'valid' | 'empty' | 'multiple-words' | 'wrong-letter' | 'duplicate';

function stripChainSeparators(value: string, language: Language): string {
  return value.normalize('NFKC')
    .toLocaleLowerCase(language)
    .replace(/[\u064B-\u065F\u0670\u0640]/gu, '')
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

export function normalizeChainWord(value: string, language: Language): string {
  const normalized = stripChainSeparators(value, language);
  return language === 'ar'
    ? normalized.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    : normalized;
}

function normalizeChainInitial(value: string, language: Language): string {
  const normalized = stripChainSeparators(value, language);
  return language === 'ar'
    ? normalized.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
    : normalized;
}

function normalizeChainFinal(value: string, language: Language): string {
  const normalized = normalizeChainWord(value, language);
  const letters = Array.from(normalized);
  return letters[letters.length - 1] ?? '';
}

export function validateNextWord(
  candidate: string,
  previous: string,
  used: readonly string[],
  language: Language,
): ChainValidation {
  const trimmed = candidate.trim();
  if (!trimmed) return 'empty';
  if (/\s/u.test(trimmed)) return 'multiple-words';

  const next = normalizeChainWord(trimmed, language);
  const nextInitial = Array.from(normalizeChainInitial(trimmed, language))[0] ?? '';
  const previousFinal = normalizeChainFinal(previous, language);
  if (!next || !nextInitial || !previousFinal || nextInitial !== previousFinal) return 'wrong-letter';
  if (used.some(word => normalizeChainWord(word, language) === next)) return 'duplicate';
  return 'valid';
}
