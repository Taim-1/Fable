import { describe, expect, it } from 'vitest';
import { OUTSIDE_FULL_MIN_PER_CATEGORY, OUTSIDE_MIN_PER_CATEGORY, OUTSIDE_MIN_SITELINKS_BY_CATEGORY, validateFullManifest, validateManifest } from './validate-outside-packs.mjs';

const validManifest = () => ({
  schema: 1,
  generatedAt: '2026-11-30T00:00:00.000Z',
  source: 'Wikidata structured data (CC0)',
  targetPerCategory: 12_500,
  minimumPerCategory: OUTSIDE_MIN_PER_CATEGORY,
  targetTotal: 100_000,
  total: 125,
  languages: ['ar', 'en', 'fr', 'es'],
  counts: {
    food: 45,
    drinks: 1,
    places: 0,
    animals: 3,
    tools: 34,
    clothing: 11,
    sports: 19,
    transport: 12,
  },
  uniqueWithinEachCategory: true,
  uniqueAcrossAllCategories: true,
  categoryOverlapAllowed: false,
  minimumSitelinks: 50,
  minimumSitelinksByCategory: OUTSIDE_MIN_SITELINKS_BY_CATEGORY,
  canonicalLabelsOnly: true,
});

describe('Outside library manifest validation', () => {
  it('uses a uniform 50-sitelink minimum for all eight categories', () => {
    expect(Object.values(OUTSIDE_MIN_SITELINKS_BY_CATEGORY)).toEqual(Array(8).fill(50));
  });

  it('accepts eight quality-filtered packs with variable per-category counts', () => {
    expect(() => validateManifest(validManifest())).not.toThrow();
  });

  it('accepts a declared full-library manifest only when every category reaches 12,500', () => {
    const manifest = validManifest();
    manifest.minimumPerCategory = OUTSIDE_FULL_MIN_PER_CATEGORY;
    manifest.counts = Object.fromEntries(
      Object.keys(manifest.counts).map(category => [category, OUTSIDE_FULL_MIN_PER_CATEGORY]),
    );
    manifest.total = 100_000;
    expect(() => validateManifest(manifest)).not.toThrow();
  });

  it('rejects a partial manifest that claims to meet the full-library threshold', () => {
    const manifest = validManifest();
    manifest.minimumPerCategory = OUTSIDE_FULL_MIN_PER_CATEGORY;
    expect(() => validateManifest(manifest)).toThrow();
  });

  it('keeps legacy partial manifests structurally valid but blocks them from release', () => {
    const manifest = validManifest();
    expect(() => validateManifest(manifest)).not.toThrow();
    expect(() => validateFullManifest(manifest)).toThrow(/exactly 12,500/);
  });

  it('accepts full release validation only when all eight categories have 12,500 entries', () => {
    const manifest = validManifest();
    manifest.minimumPerCategory = OUTSIDE_FULL_MIN_PER_CATEGORY;
    manifest.counts = Object.fromEntries(
      Object.keys(manifest.counts).map(category => [category, OUTSIDE_FULL_MIN_PER_CATEGORY]),
    );
    manifest.total = 100_000;
    expect(() => validateManifest(manifest)).not.toThrow();
    expect(() => validateFullManifest(manifest)).not.toThrow();
  });

  it('rejects a full manifest even when the total reaches 100,000 but one category is short', () => {
    const manifest = validManifest();
    manifest.minimumPerCategory = OUTSIDE_FULL_MIN_PER_CATEGORY;
    manifest.counts = Object.fromEntries(
      Object.keys(manifest.counts).map(category => [category, OUTSIDE_FULL_MIN_PER_CATEGORY]),
    );
    manifest.counts.food -= 1;
    manifest.counts.drinks += 1;
    manifest.total = 100_000;
    expect(() => validateFullManifest(manifest)).toThrow(/exactly 12,500/);
  });

  it('accepts the exact pinned Audiala CC BY 4.0 attribution', () => {
    const manifest = validManifest();
    manifest.attributions = [{
      source: 'Audiala Places',
      license: 'CC BY 4.0',
      repository: 'https://github.com/audiala/open-data',
      pinnedCommit: '642436da66ccd372c858adc863aea49ca85b0999',
      text: 'Data by Audiala — audiala.com',
    }];
    expect(() => validateManifest(manifest)).not.toThrow();
  });

  it('rejects missing, altered or unpinned external data attribution', () => {
    const manifest = validManifest();
    manifest.attributions = [{
      source: 'Audiala Places',
      license: 'CC BY 4.0',
      repository: 'https://github.com/audiala/open-data',
      pinnedCommit: 'main',
      text: 'Data by Audiala — audiala.com',
    }];
    expect(() => validateManifest(manifest)).toThrow(/attribution metadata/);
  });

  it('rejects a source attribution with a changed license', () => {
    const manifest = validManifest();
    manifest.attributions = [{
      source: 'Audiala Places',
      license: 'CC0',
      repository: 'https://github.com/audiala/open-data',
      pinnedCommit: '642436da66ccd372c858adc863aea49ca85b0999',
      text: 'Data by Audiala — audiala.com',
    }];
    expect(() => validateManifest(manifest)).toThrow(/attribution metadata/);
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

  it('rejects a category popularity threshold below the 50-sitelink floor', () => {
    const manifest = validManifest();
    manifest.minimumSitelinksByCategory = { ...manifest.minimumSitelinksByCategory, places: 25 };
    expect(() => validateManifest(manifest)).toThrow(/canonical labels, popularity filtering/);
  });

  it('rejects a global canonical-label popularity threshold that differs from category policy', () => {
    const manifest = validManifest();
    manifest.minimumSitelinks = 100;
    expect(() => validateManifest(manifest)).toThrow(/canonical labels, popularity filtering/);
  });
});
