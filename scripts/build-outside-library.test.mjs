import { describe, expect, it } from 'vitest';
import { isGloballyUniqueEntry, isValidCheckpointBank, makeLabelsQuery, makeQuery, OUTSIDE_LIBRARY_QUERY_REVISION, restoreCheckpointCursor } from './build-outside-library.mjs';

describe('Outside the Story query builder', () => {
  it('uses the current collection revision', () => {
    expect(OUTSIDE_LIBRARY_QUERY_REVISION).toBe(9);
  });

  it('collects both item instances and useful category subclasses', () => {
    const query = makeQuery({ excludeWeapons: false }, 'Q40050');
    expect(query).toContain('?item wdt:P31/wdt:P279* wd:Q40050');
    expect(query).toContain('?item wdt:P279+ wd:Q40050');
    expect(query).toContain('FILTER(?item != wd:Q40050)');
    expect(query).toContain('LIMIT 250');
  });

  it('keeps pages bounded and resumes after a validated cursor', () => {
    const query = makeQuery({ excludeWeapons: false }, 'Q11460', 'Q12345');
    expect(query).toContain('FILTER(STR(?item) > STR(wd:Q12345))');
    expect(() => makeQuery({ excludeWeapons: false }, 'Q11460', 'not-an-id')).toThrow(TypeError);
    expect(() => makeQuery({ excludeRoots: ['Qbad'] }, 'Q11460')).toThrow(TypeError);
  });

  it('excludes human and Wikimedia meta entities from every category query', () => {
    const query = makeQuery({ excludeWeapons: false }, 'Q40050');
    for (const id of ['Q5', 'Q4167410', 'Q4167836', 'Q13406463']) {
      expect(query).toContain('FILTER NOT EXISTS { ?item wdt:P31/wdt:P279* wd:' + id + ' . }');
      expect(query).toContain('FILTER NOT EXISTS { ?item wdt:P279+ wd:' + id + ' . }');
    }
  });

  it('deduplicates global and category-specific exclusion roots', () => {
    const query = makeQuery({ excludeRoots: ['Q5'] }, 'Q729');
    expect(query.match(/wd:Q5 \. \}/g)).toHaveLength(2);
  });

  it('rejects unsafe roots and omits weapon descendants for tool categories', () => {
    expect(() => makeQuery({}, 'Qabc')).toThrow(TypeError);
    const query = makeQuery({ excludeWeapons: true }, 'Q39546');
    expect(query).toContain('FILTER NOT EXISTS { ?item wdt:P31/wdt:P279* wd:Q728 . }');
    expect(query).toContain('FILTER NOT EXISTS { ?item wdt:P279+ wd:Q728 . }');
  });

  it('supports category-specific exclusions for clean animal and drink pools', () => {
    const drinks = makeQuery({ excludeRoots: ['Q154'] }, 'Q40050');
    expect(drinks).toContain('FILTER NOT EXISTS { ?item wdt:P31/wdt:P279* wd:Q154 . }');
    expect(drinks).toContain('FILTER NOT EXISTS { ?item wdt:P279+ wd:Q154 . }');
    const animals = makeQuery({ excludeRoots: ['Q5'] }, 'Q729');
    expect(animals).toContain('FILTER NOT EXISTS { ?item wdt:P31/wdt:P279* wd:Q5 . }');
  });

  it('localizes a unique, validated set of item identifiers', () => {
    const query = makeLabelsQuery(['Q42', 'Q1', 'Q42']);
    expect(query).toContain('VALUES ?item { wd:Q42 wd:Q1 }');
    expect(query).toContain('("ar", "fr", "es")');
    expect(() => makeLabelsQuery(['invalid'])).toThrow(TypeError);
  });
});


describe('global content uniqueness', () => {
  const labels = (ar, en, fr, es) => ({ ar, en, fr, es });
  const index = () => ({
    ids: new Set(['Q1']),
    labels: {
      ar: new Set(['تفاحه']),
      en: new Set(['apple']),
      fr: new Set(['pomme']),
      es: new Set(['manzana']),
    },
  });

  it('accepts a new source concept with four distinct localized labels', () => {
    const seen = index();
    expect(isGloballyUniqueEntry('Q2', labels('موز', 'banana', 'banane', 'plátano'), seen.ids, seen.labels)).toBe(true);
  });

  it('normalizes Latin accents before checking global duplicates', () => {
    const seen = index();
    seen.labels.fr.add('ecole');
    expect(isGloballyUniqueEntry('Q2', labels('موز', 'banana', 'ÉCOLE', 'plátano'), seen.ids, seen.labels)).toBe(false);
  });

  it('normalizes Arabic taa marbuta variants before checking global duplicates', () => {
    const seen = index();
    expect(isGloballyUniqueEntry('Q2', labels('تفاحة', 'banana', 'banane', 'plátano'), seen.ids, seen.labels)).toBe(false);
  });

  it('rejects source IDs already assigned to another category', () => {
    const seen = index();
    expect(isGloballyUniqueEntry('Q1', labels('موز', 'banana', 'banane', 'plátano'), seen.ids, seen.labels)).toBe(false);
  });

  it('rejects a repeated Arabic label across categories', () => {
    const seen = index();
    expect(isGloballyUniqueEntry('Q2', labels('تفاحه', 'banana', 'banane', 'plátano'), seen.ids, seen.labels)).toBe(false);
  });

  it('rejects a repeated English label across categories', () => {
    const seen = index();
    expect(isGloballyUniqueEntry('Q2', labels('موز', 'apple', 'banane', 'plátano'), seen.ids, seen.labels)).toBe(false);
  });

  it('rejects a repeated French label across categories', () => {
    const seen = index();
    expect(isGloballyUniqueEntry('Q2', labels('موز', 'banana', 'pomme', 'plátano'), seen.ids, seen.labels)).toBe(false);
  });

  it('rejects a repeated Spanish label across categories', () => {
    const seen = index();
    expect(isGloballyUniqueEntry('Q2', labels('موز', 'banana', 'banane', 'manzana'), seen.ids, seen.labels)).toBe(false);
  });

  it('rejects incomplete translations instead of silently accepting a partial entry', () => {
    const seen = index();
    expect(isGloballyUniqueEntry('Q2', labels('موز', 'banana', '', 'plátano'), seen.ids, seen.labels)).toBe(false);
  });

  it.each([
    ['ar', '!!!'],
    ['en', '---'],
    ['fr', '…'],
    ['es', '___'],
  ])('rejects punctuation-only normalized %s labels', (language, invalidLabel) => {
    const seen = index();
    const candidate = labels('موز', 'banana', 'banane', 'plátano');
    candidate[language] = invalidLabel;
    expect(isGloballyUniqueEntry('Q2', candidate, seen.ids, seen.labels)).toBe(false);
  });

});


describe('checkpoint recovery guards', () => {
  const validRow = ['wd-Q42', 'تفاحة', 'Apple', 'Pomme', 'Manzana'];

  it('accepts empty and structurally valid saved category banks', () => {
    expect(isValidCheckpointBank([])).toBe(true);
    expect(isValidCheckpointBank([validRow])).toBe(true);
  });

  it('rejects malformed or repeated IDs in saved category banks', () => {
    expect(isValidCheckpointBank([['wd-invalid', 'تفاحة', 'Apple', 'Pomme', 'Manzana']])).toBe(false);
    expect(isValidCheckpointBank([validRow, validRow])).toBe(false);
  });

  it.each([
    ['ar', ['تفاحة', 'Apple', 'Pomme', 'Manzana']],
    ['en', ['موز', 'Apple', 'Banane', 'Plátano']],
    ['fr', ['موز', 'Banana', 'Pomme', 'Plátano']],
    ['es', ['موز', 'Banana', 'Banane', 'Manzana']],
  ])('rejects normalized duplicate %s labels in a saved category bank', (_language, labels) => {
    expect(isValidCheckpointBank([
      validRow,
      ['wd-Q43', ...labels],
    ])).toBe(false);
  });

  it('rejects empty, punctuation-only, and out-of-range localized labels', () => {
    for (const invalidLabel of ['', 'a', '!!!', 'A'.repeat(65)]) {
      expect(isValidCheckpointBank([
        ['wd-Q44', 'تفاحة', invalidLabel, 'Pomme', 'Manzana'],
      ])).toBe(false);
    }
  });

  it('restarts from the beginning when a saved cursor is malformed', () => {
    expect(restoreCheckpointCursor({ rootIndex: 99, lastQid: 'Q42' }, 3))
      .toEqual({ rootIndex: 0, lastQid: null });
    expect(restoreCheckpointCursor({ rootIndex: 1, lastQid: 'invalid' }, 3))
      .toEqual({ rootIndex: 0, lastQid: null });
    expect(restoreCheckpointCursor({ rootIndex: 3, lastQid: 'Q42' }, 3))
      .toEqual({ rootIndex: 0, lastQid: null });
  });

  it('preserves a valid cursor and a completed-root cursor', () => {
    expect(restoreCheckpointCursor({ rootIndex: 1, lastQid: 'Q42' }, 3))
      .toEqual({ rootIndex: 1, lastQid: 'Q42' });
    expect(restoreCheckpointCursor({ rootIndex: 3, lastQid: null }, 3))
      .toEqual({ rootIndex: 3, lastQid: null });
  });
});
