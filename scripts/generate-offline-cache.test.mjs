import { describe, expect, it } from 'vitest';
import { OUTSIDE_CATEGORIES } from './validate-outside-packs.mjs';
import { createServiceWorker, validateOfflineContentIndex } from './generate-offline-cache.mjs';

function fixture(targetPerCategory = 2) {
  const generatedAt = '2026-12-01T12:00:00.000Z';
  const source = 'Wikidata structured data (CC0)';
  const manifest = {
    schema: 1,
    source,
    generatedAt,
    targetPerCategory,
    targetTotal: targetPerCategory * OUTSIDE_CATEGORIES.length,
    total: targetPerCategory * OUTSIDE_CATEGORIES.length,
    counts: Object.fromEntries(OUTSIDE_CATEGORIES.map(category => [category, targetPerCategory])),
  };
  const datasets = new Map(OUTSIDE_CATEGORIES.map(category => [
    category,
    {
      schema: 1,
      category,
      count: targetPerCategory,
      source,
      generatedAt,
      items: Array.from({ length: targetPerCategory }, (_, index) => [
        'wd-Q' + (1000 + OUTSIDE_CATEGORIES.indexOf(category) * 10 + index),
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
  it('accepts a complete exact-count manifest and all eight category packs', () => {
    const { manifest, datasets } = fixture();
    expect(validateOfflineContentIndex(manifest, datasets, 2)).toBe(16);
  });

  it('rejects a missing category rather than shipping a partial offline dictionary', () => {
    const { manifest, datasets } = fixture();
    datasets.delete('transport');
    expect(() => validateOfflineContentIndex(manifest, datasets, 2))
      .toThrow('transport pack is missing');
  });

  it('rejects a pack that is smaller than the declared category target', () => {
    const { manifest, datasets } = fixture();
    const food = datasets.get('food');
    datasets.set('food', { ...food, items: food.items.slice(0, 1) });
    expect(() => validateOfflineContentIndex(manifest, datasets, 2))
      .toThrow('food pack is missing, incomplete');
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
