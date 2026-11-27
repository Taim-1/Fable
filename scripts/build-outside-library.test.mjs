import { describe, expect, it } from 'vitest';
import { makeLabelsQuery, makeQuery, OUTSIDE_LIBRARY_QUERY_REVISION } from './build-outside-library.mjs';

describe('Outside the Story query builder', () => {
  it('uses the current collection revision', () => {
    expect(OUTSIDE_LIBRARY_QUERY_REVISION).toBe(5);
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
