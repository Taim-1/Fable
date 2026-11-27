import { describe, expect, it } from 'vitest';
import { isValidWikidataId } from './wikidata-utils.mjs';

describe('Wikidata item identifiers', () => {
  it('accepts valid Q identifiers used by category roots and entity pages', () => {
    expect(isValidWikidataId('Q1')).toBe(true);
    expect(isValidWikidataId('Q2095')).toBe(true);
    expect(isValidWikidataId('Q999999999')).toBe(true);
  });

  it('rejects malformed or unsafe identifiers before query construction', () => {
    for (const value of ['', '2095', 'q2095', 'Q', 'Q2095x', 'Q2095 . } ?s ?p ?o', 'Q0', 2095, null, undefined]) {
      expect(isValidWikidataId(value)).toBe(false);
    }
  });
});
