import { describe, expect, it } from 'vitest';
import { OUTSIDE_CATEGORIES, OUTSIDE_MIN_SITELINKS, OUTSIDE_MIN_SITELINKS_BY_CATEGORY } from './validate-outside-packs.mjs';
import { createServiceWorker, validateOfflineContentIndex } from './generate-offline-cache.mjs';

function fixture(targetPerCategory = 2, overrides = {}) {
  const generatedAt = '2026-12-01T12:00:00.000Z';
  const source = 'Wikidata structured data (CC0)';
  const counts = Object.fromEntries(OUTSIDE_CATEGORIES.map(category => [
    category,
    overrides[category] ?? targetPerCategory,
  ]));
  const manifest = {
    schema: 1,
    source,
    generatedAt,
    targetPerCategory,
    minimumPerCategory: 0,
    minimumSitelinks: OUTSIDE_MIN_SITELINKS,
    minimumSitelinksByCategory: OUTSIDE_MIN_SITELINKS_BY_CATEGORY,
    targetTotal: targetPerCategory * OUTSIDE_CATEGORIES.length,
    total: Object.values(counts).reduce((sum, count) => sum + count, 0),
    counts,
  };
  const datasets = new Map(OUTSIDE_CATEGORIES.map(category => [
    category,
    {
      schema: 1,
      category,
      count: counts[category],
      source,
      generatedAt,
      items: Array.from({ length: counts[category] }, (_, index) => [
        'wd-Q' + (1000 + OUTSIDE_CATEGORIES.indexOf(category) * 100 + index),
        'عنصر ' + category + ' ' + index,
        'Item ' + category + ' ' + index,
        'Objet ' + category + ' ' + index,
        'Elemento ' + category + ' ' + index,
      ]),
    },
  ]));
  return { manifest, datasets };
}

describe('FABLE fully offline release guard', () => {
  it('accepts complete packs with variable per-category counts', () => {
    const { manifest, datasets } = fixture(2, { food: 2, drinks: 1, places: 2 });
    expect(validateOfflineContentIndex(manifest, datasets, 2)).toBe(15);
  });

  it('rejects a missing category rather than shipping a partial offline dictionary', () => {
    const { manifest, datasets } = fixture();
    datasets.delete('transport');
    expect(() => validateOfflineContentIndex(manifest, datasets, 2))
      .toThrow('transport pack is missing');
  });

  it('accepts an empty source pack when the app has a curated category fallback', () => {
    const { manifest, datasets } = fixture(2, { clothing: 0 });
    const clothing = datasets.get('clothing');
    expect(clothing.items).toHaveLength(0);
    expect(validateOfflineContentIndex(manifest, datasets, 2)).toBe(14);
  });

  it('rejects a pack that is smaller than the count declared in its manifest', () => {
    const { manifest, datasets } = fixture();
    const food = datasets.get('food');
    datasets.set('food', { ...food, items: food.items.slice(0, 1) });
    expect(() => validateOfflineContentIndex(manifest, datasets, 2))
      .toThrow('food pack is missing, incomplete');
  });

  it('rejects a manifest whose declared total does not equal category counts', () => {
    const { manifest, datasets } = fixture();
    manifest.total += 1;
    expect(() => validateOfflineContentIndex(manifest, datasets, 2))
      .toThrow('manifest does not declare');
  });

  it('rejects mixed-generation packs', () => {
    const { manifest, datasets } = fixture();
    const places = datasets.get('places');
    datasets.set('places', { ...places, generatedAt: '2026-11-30T12:00:00.000Z' });
    expect(() => validateOfflineContentIndex(manifest, datasets, 2))
      .toThrow('places pack is missing, incomplete');
  });

  it('pre-caches every word pack together with the application shell before activation', () => {
    const worker = createServiceWorker({
      shellRevision: 'shell-test',
      contentRevision: 'content-test',
      shellUrls: ['/', '/index.html', '/assets/app.js'],
      contentUrls: [
        '/content/outside/manifest.json',
        ...OUTSIDE_CATEGORIES.map(category => '/content/outside/' + category + '.json'),
      ],
    });
    expect(worker).toContain('shell.addAll(SHELL_URLS)');
    expect(worker).toContain('content.addAll(CONTENT_URLS)');
    expect(worker).toContain('await self.skipWaiting()');
    expect(worker).toContain("url.origin !== self.location.origin");
    expect(worker).toContain('return cached || new Response');
    expect(worker).not.toContain('fetch(request)');
  });
});
