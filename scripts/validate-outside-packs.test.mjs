import { describe, expect, it } from 'vitest';
import { OUTSIDE_MIN_PER_CATEGORY, OUTSIDE_MIN_SITELINKS_BY_CATEGORY, validateManifest } from './validate-outside-packs.mjs';

const validManifest = () => ({
  schema: 1,
  generatedAt: '2026-11-30T00:00:00.000Z',
  source: 'Wikidata structured data (CC0)',
  targetPerCategory: 12_500,
  minimumPerCategory: OUTSIDE_MIN_PER_CATEGORY,
  targetTotal: 100_000,
  total: 830,
  languages: ['ar', 'en', 'fr', 'es'],
  counts: {
    food: 250,
    drinks: 15,
    places: 150,
    animals: 100,
    tools: 100,
    clothing: 15,
    sports: 100,
    transport: 100,
  },
  uniqueWithinEachCategory: true,
  uniqueAcrossAllCategories: true,
  categoryOverlapAllowed: false,
  minimumSitelinks: 100,
  minimumSitelinksByCategory: OUTSIDE_MIN_SITELINKS_BY_CATEGORY,
  canonicalLabelsOnly: true,
});

describe('Outside library manifest validation', () => {
  it('accepts eight quality-filtered packs with variable per-category counts', () => {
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

  it('rejects counts below the quality floor', () => {
    const manifest = validManifest();
    manifest.counts.places = OUTSIDE_MIN_PER_CATEGORY - 1;
    manifest.total = Object.values(manifest.counts).reduce((sum, count) => sum + count, 0);
    expect(() => validateManifest(manifest)).toThrow(/counts/);
  });

  it('rejects counts above the 12,500 category ceiling', () => {
    const manifest = validManifest();
    manifest.counts.food = 12_501;
    manifest.total += 12_251;
    expect(() => validateManifest(manifest)).toThrow(/counts/);
  });

  it('rejects a total that does not equal the sum of category counts', () => {
    const manifest = validManifest();
    manifest.total += 1;
    expect(() => validateManifest(manifest)).toThrow(/counts/);
  });

  it('rejects unexpected category count entries', () => {
    const manifest = validManifest();
    manifest.counts.extra = 25;
    manifest.total += 25;
    expect(() => validateManifest(manifest)).toThrow(/counts/);
  });

  it('rejects manifests that do not guarantee global uniqueness', () => {
    const manifest = validManifest();
    manifest.categoryOverlapAllowed = true;
    expect(() => validateManifest(manifest)).toThrow(/canonical labels, popularity filtering/);
  });

  it('rejects a manifest that weakens the place-specific popularity bar', () => {
    const manifest = validManifest();
    manifest.minimumSitelinksByCategory = { ...manifest.minimumSitelinksByCategory, places: 100 };
    expect(() => validateManifest(manifest)).toThrow(/canonical labels, popularity filtering/);
  });

  it('rejects an incorrect canonical-label popularity threshold', () => {
    const manifest = validManifest();
    manifest.minimumSitelinks = 50;
    expect(() => validateManifest(manifest)).toThrow(/canonical labels, popularity filtering/);
  });
});
