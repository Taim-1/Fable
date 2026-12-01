import { describe, expect, it } from 'vitest';
import { validateManifest } from './validate-outside-packs.mjs';

const validManifest = () => ({
  schema: 1,
  generatedAt: '2026-11-30T00:00:00.000Z',
  source: 'Wikidata structured data (CC0)',
  targetPerCategory: 12_500,
  targetTotal: 100_000,
  total: 100_000,
  languages: ['ar', 'en', 'fr', 'es'],
  counts: {
    food: 12_500,
    drinks: 12_500,
    places: 12_500,
    animals: 12_500,
    tools: 12_500,
    clothing: 12_500,
    sports: 12_500,
    transport: 12_500,
  },
  uniqueWithinEachCategory: true,
  uniqueAcrossAllCategories: true,
  categoryOverlapAllowed: false,
});

describe('Outside library manifest validation', () => {
  it('accepts the exact eight-category, four-language, 100k manifest', () => {
    expect(() => validateManifest(validManifest())).not.toThrow();
  });

  it('rejects missing or non-canonical generation timestamps', () => {
    const missing = validManifest();
    delete missing.generatedAt;
    expect(() => validateManifest(missing)).toThrow(/generation timestamp/);
    const invalid = validManifest();
    invalid.generatedAt = 'not-a-date';
    expect(() => validateManifest(invalid)).toThrow(/generation timestamp/);
    const nonCanonical = validManifest();
    nonCanonical.generatedAt = '2026-11-30T00:00:00Z';
    expect(() => validateManifest(nonCanonical)).toThrow(/generation timestamp/);
  });

  it('rejects a missing supported language', () => {
    const manifest = validManifest();
    manifest.languages = ['ar', 'en', 'fr'];
    expect(() => validateManifest(manifest)).toThrow(/four supported languages/);
  });

  it('rejects a category count below the target', () => {
    const manifest = validManifest();
    manifest.counts.places = 12_499;
    expect(() => validateManifest(manifest)).toThrow(/each of the eight categories/);
  });

  it('rejects unexpected category count entries', () => {
    const manifest = validManifest();
    manifest.counts.extra = 12_500;
    expect(() => validateManifest(manifest)).toThrow(/each of the eight categories/);
  });

  it('rejects manifests that do not guarantee global uniqueness', () => {
    const manifest = validManifest();
    manifest.categoryOverlapAllowed = true;
    expect(() => validateManifest(manifest)).toThrow(/global source and label uniqueness/);
  });
});
