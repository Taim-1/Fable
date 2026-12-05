import { describe, expect, it, vi } from 'vitest';
import type { ContentCard, ContentItem, Localized } from '@/domain/types';
import { getOutsideCategoryPackStatus, getOutsideSelectionPackStatus, getOutsideStarterBank, isOutsideAllBankComplete, isOutsideDataset, loadOutsideAttributions, parseOutsideAttributions, loadOutsideCategoryBank, loadOutsideSelectionBank, mergeOutsideCategoryBank, mergeOutsideCategoryPacks, OUTSIDE_TARGET_PER_CATEGORY, OUTSIDE_MIN_PER_CATEGORY, OUTSIDE_MAX_RUNTIME_ENTRIES, releaseOutsideCategoryBank } from '@/data/outside-loader';

const localized = (ar: string, en: string, fr: string, es: string): Localized => ({ ar, en, fr, es });
const item = (id: string, title: Localized): ContentItem<ContentCard> => ({
  id,
  familyId: id,
  value: {
    title,
    prompt: localized('كلمة من التصنيف', 'A category word', 'Un mot de catégorie', 'Una palabra de categoría'),
    category: 'food',
  },
});

describe('Outside source attribution', () => {
  const validCredit = {
    source: 'Audiala Places',
    license: 'CC BY 4.0',
    repository: 'https://github.com/audiala/open-data',
    pinnedCommit: '642436da66ccd372c858adc863aea49ca85b0999',
    text: 'Data by Audiala — audiala.com',
  };

  it('accepts only the known source, license, repository and immutable commit format', () => {
    expect(parseOutsideAttributions([validCredit])).toEqual([validCredit]);
    expect(parseOutsideAttributions([
      validCredit,
      { ...validCredit, license: 'CC0' },
      { ...validCredit, repository: 'https://example.com/fake' },
      { ...validCredit, pinnedCommit: 'main' },
      { ...validCredit, text: 'No credit' },
    ])).toEqual([validCredit]);
    expect(parseOutsideAttributions(null)).toEqual([]);
  });

  it('loads credit only from a valid Places pack', async () => {
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => ({ category: 'places', attributions: [validCredit] }),
    }) as Response);
    try {
      await expect(loadOutsideAttributions()).resolves.toEqual([validCredit]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('does not display guessed credits when the pack is absent or offline', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
    try {
      await expect(loadOutsideAttributions()).resolves.toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('Outside category merging', () => {
  it('keeps curated item IDs unique without allowing a repeated ID to replace its first labels', () => {
    const curated = [
      item('seed-shared', localized('تفاحة', 'Apple', 'Pomme', 'Manzana')),
      item('seed-shared', localized('موز', 'Banana', 'Banane', 'Plátano')),
    ];

    const merged = mergeOutsideCategoryBank(curated, []);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.value.title).toEqual(localized('تفاحة', 'Apple', 'Pomme', 'Manzana'));
  });

  it('does not add remote entries that repeat curated labels in any language', () => {
    const curated = [
      item('seed-school', localized('مدرسة', 'School', 'École', 'Escuela')),
    ];
    const remote = [
      item('remote-same-arabic', localized('مدرسه', 'A different English label', 'Une autre étiquette', 'Otra etiqueta')),
      item('remote-same-english', localized('طعام جديد', 'School', 'Nouveau', 'Nuevo')),
      item('remote-unique', localized('تفاحة', 'Apple', 'Pomme', 'Manzana')),
    ];

    const merged = mergeOutsideCategoryBank(curated, remote);
    expect(merged.map(entry => entry.id)).toEqual(['seed-school', 'remote-unique']);
  });

  it('deduplicates the All selection across category boundaries in every language', () => {
    const food = item('food-coffee', localized('قهوة', 'Coffee', 'Café', 'Café'));
    const drinks = {
      ...item('drinks-coffee', localized('مشروب', 'Beverage', 'Café', 'Bebida')),
      value: {
        ...item('drinks-coffee', localized('مشروب', 'Beverage', 'Café', 'Bebida')).value,
        category: 'drinks',
      },
    };
    const tea = item('drinks-tea', localized('شاي', 'Tea', 'Thé', 'Té'));

    function* categoryPacks() {
      yield food;
      yield drinks;
      yield tea;
    }

    expect(mergeOutsideCategoryBank([], categoryPacks()).map(entry => entry.id))
      .toEqual(['food-coffee', 'drinks-tea']);
  });

  it('merges async category packs incrementally and deduplicates across categories', async () => {
    const food = item('food-apple', localized('تفاحة', 'Apple', 'Pomme', 'Manzana'));
    const drinks = {
      ...item('drinks-apple', localized('فاكهة', 'Fruit', 'Pomme', 'Fruta')),
      value: {
        ...item('drinks-apple', localized('فاكهة', 'Fruit', 'Pomme', 'Fruta')).value,
        category: 'drinks',
      },
    };
    const tea = {
      ...item('drinks-tea', localized('شاي', 'Tea', 'Thé', 'Té')),
      value: {
        ...item('drinks-tea', localized('شاي', 'Tea', 'Thé', 'Té')).value,
        category: 'drinks',
      },
    };
    async function* packs() {
      yield [food];
      yield [drinks, tea];
    }

    const merged = await mergeOutsideCategoryPacks([], packs());
    expect(merged.map(entry => entry.id)).toEqual(['food-apple', 'drinks-tea']);
  });

  it('normalizes Latin accents before accepting localized labels', () => {
    const curated = [
      item('seed-school', localized('مدرسة', 'School', 'École', 'Escuela')),
    ];
    const remote = [
      item('remote-school', localized('مكان', 'Place', 'ECOLE', 'Otro lugar')),
      item('remote-unique', localized('مكتبة', 'Library', 'Bibliothèque', 'Biblioteca')),
    ];

    const merged = mergeOutsideCategoryBank(curated, remote);
    expect(merged.map(entry => entry.id)).toEqual(['seed-school', 'remote-unique']);
  });

  it('normalizes Arabic hamza and diacritics before accepting a word', () => {
    const curated = [
      item('seed-lion', localized('أَسَد', 'Lion', 'Lion', 'León')),
    ];
    const remote = [
      item('remote-lion', localized('اسد', 'A different animal', 'Un autre animal', 'Otro animal')),
      item('remote-unique', localized('نمر', 'Tiger', 'Tigre', 'Tigre')),
    ];

    const merged = mergeOutsideCategoryBank(curated, remote);
    expect(merged.map(entry => entry.id)).toEqual(['seed-lion', 'remote-unique']);
  });

  it('keeps IDs unique and skips labels repeated by earlier remote entries', () => {
    const curated = [item('same-id', localized('بذرة', 'Seed', 'Graine', 'Semilla'))];
    const remote = [
      item('same-id', localized('تغيير', 'Change', 'Changer', 'Cambiar')),
      item('remote-one', localized('موز', 'Banana', 'Banane', 'Plátano')),
      item('remote-two', localized('موز', 'Banana two', 'Banane deux', 'Plátano dos')),
    ];

    const merged = mergeOutsideCategoryBank(curated, remote);
    expect(merged.map(entry => entry.id)).toEqual(['same-id', 'remote-one']);
  });
});




describe('All selection completion threshold', () => {
  it('requires all eight 12,500-entry source packs before reporting the full library ready', () => {
    const fullLibraryTotal = OUTSIDE_TARGET_PER_CATEGORY * 8;
    expect(isOutsideAllBankComplete(OUTSIDE_MIN_PER_CATEGORY * 8)).toBe(false);
    expect(isOutsideAllBankComplete(fullLibraryTotal - 1)).toBe(false);
    expect(isOutsideAllBankComplete(fullLibraryTotal)).toBe(true);
    expect(isOutsideAllBankComplete(OUTSIDE_MAX_RUNTIME_ENTRIES)).toBe(true);
    expect(isOutsideAllBankComplete(OUTSIDE_MAX_RUNTIME_ENTRIES + 1)).toBe(false);
    expect(isOutsideAllBankComplete(Number.NaN)).toBe(false);
  });
});

describe('offline All selection', () => {
  it('keeps all eight categories playable when every remote pack request fails', async () => {
    const categories = ['animals', 'clothing', 'drinks', 'food', 'places', 'sports', 'tools', 'transport'] as const;
    categories.forEach(releaseOutsideCategoryBank);
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Network unavailable');
    });

    try {
      const bank = await loadOutsideSelectionBank('all');
      const actualCategories = [...new Set(bank.map(item => item.value.category))].sort();
      expect(actualCategories).toEqual([...categories].sort());
      expect(bank.length).toBeGreaterThanOrEqual(150);
      expect(new Set(bank.map(item => item.id)).size).toBe(bank.length);
      expect(getOutsideSelectionPackStatus('all')).toBe('starter');
      for (const category of categories) {
        expect(getOutsideCategoryPackStatus(category)).toBe('starter');
      }
    } finally {
      vi.unstubAllGlobals();
      categories.forEach(releaseOutsideCategoryBank);
    }
  });
});

describe('minimum curated playable bank', () => {
  const categories = ['food', 'drinks', 'places', 'animals', 'tools', 'clothing', 'sports', 'transport'] as const;
  const languages = ['ar', 'en', 'fr', 'es'] as const;

  it.each(categories)('%s has at least fifteen reviewed fallback words in every supported language', category => {
    for (const language of languages) {
      const bank = getOutsideStarterBank(category, language);
      expect(bank.length).toBeGreaterThanOrEqual(15);
      expect(bank.every(entry => entry.value.title[language].trim().length > 1)).toBe(true);
      expect(new Set(bank.map(entry => entry.id)).size).toBe(bank.length);
    }
  });
});

describe('completed Food starter bank', () => {
  it('contains at least one hundred widely recognizable food words in all four languages', () => {
    for (const language of ['ar', 'en', 'fr', 'es'] as const) {
      const bank = getOutsideStarterBank('food', language);
      expect(bank.length).toBeGreaterThanOrEqual(100);
      expect(bank.every(entry => entry.value.title[language].trim().length > 1)).toBe(true);
      expect(new Set(bank.map(entry => entry.id)).size).toBe(bank.length);
    }
  });
});

describe('completed Drinks starter bank', () => {
  it('contains at least eighty-five familiar non-alcoholic drinks in all four languages', () => {
    for (const language of ['ar', 'en', 'fr', 'es'] as const) {
      const bank = getOutsideStarterBank('drinks', language);
      expect(bank.length).toBeGreaterThanOrEqual(85);
      expect(bank.every(entry => entry.value.title[language].trim().length > 1)).toBe(true);
      expect(new Set(bank.map(entry => entry.id)).size).toBe(bank.length);
    }
  });
});

describe('completed Places starter bank', () => {
  it('contains at least one hundred recognizable public and natural places in all four languages', () => {
    for (const language of ['ar', 'en', 'fr', 'es'] as const) {
      const bank = getOutsideStarterBank('places', language);
      expect(bank.length).toBeGreaterThanOrEqual(100);
      expect(bank.every(entry => entry.value.title[language].trim().length > 1)).toBe(true);
      expect(new Set(bank.map(entry => entry.id)).size).toBe(bank.length);
    }
  });
});

describe('completed Animals starter bank', () => {
  it('contains at least one hundred familiar animals in all four languages', () => {
    for (const language of ['ar', 'en', 'fr', 'es'] as const) {
      const bank = getOutsideStarterBank('animals', language);
      expect(bank.length).toBeGreaterThanOrEqual(100);
      expect(bank.every(entry => entry.value.title[language].trim().length > 1)).toBe(true);
      expect(new Set(bank.map(entry => entry.id)).size).toBe(bank.length);
    }
  });
});

describe('completed Tools starter bank', () => {
  it('contains at least one hundred fifteen everyday household and school items in all four languages', () => {
    for (const language of ['ar', 'en', 'fr', 'es'] as const) {
      const bank = getOutsideStarterBank('tools', language);
      expect(bank.length).toBeGreaterThanOrEqual(115);
      expect(bank.every(entry => entry.value.title[language].trim().length > 1)).toBe(true);
      expect(new Set(bank.map(entry => entry.id)).size).toBe(bank.length);
    }
  });
});

describe('completed Clothing starter bank', () => {
  it('contains at least one hundred familiar garments and accessories in all four languages', () => {
    for (const language of ['ar', 'en', 'fr', 'es'] as const) {
      const bank = getOutsideStarterBank('clothing', language);
      expect(bank.length).toBeGreaterThanOrEqual(100);
      expect(bank.every(entry => entry.value.title[language].trim().length > 1)).toBe(true);
      expect(new Set(bank.map(entry => entry.id)).size).toBe(bank.length);
    }
  });
});

describe('completed Sports starter bank', () => {
  it('contains at least fifty-five familiar sports and activities in all four languages', () => {
    for (const language of ['ar', 'en', 'fr', 'es'] as const) {
      const bank = getOutsideStarterBank('sports', language);
      expect(bank.length).toBeGreaterThanOrEqual(55);
      expect(bank.every(entry => entry.value.title[language].trim().length > 1)).toBe(true);
      expect(new Set(bank.map(entry => entry.id)).size).toBe(bank.length);
    }
  });
});

describe('completed Transport starter bank', () => {
  it('contains at least eighty familiar everyday transport types in all four languages', () => {
    for (const language of ['ar', 'en', 'fr', 'es'] as const) {
      const bank = getOutsideStarterBank('transport', language);
      expect(bank.length).toBeGreaterThanOrEqual(80);
      expect(bank.every(entry => entry.value.title[language].trim().length > 1)).toBe(true);
      expect(new Set(bank.map(entry => entry.id)).size).toBe(bank.length);
    }
  });
});

describe('Outside starter fallback', () => {
  it('returns a complete, de-duplicated starter bank for All across all eight categories', () => {
    const bank = getOutsideStarterBank('all', 'ar');
    const categories = new Set(bank.map(item => item.value.category));
    expect([...categories].sort()).toEqual(['animals', 'clothing', 'drinks', 'food', 'places', 'sports', 'tools', 'transport']);
    expect(bank.length).toBeGreaterThanOrEqual(150);
    expect(new Set(bank.map(item => item.id)).size).toBe(bank.length);
  });

  it.each(['food', 'drinks', 'places', 'animals', 'tools', 'clothing', 'sports', 'transport'] as const)(
    'returns only the selected %s fallback bank',
    category => {
      const bank = getOutsideStarterBank(category, 'ar');
      expect(bank.length).toBeGreaterThan(0);
      expect(bank.every(item => item.value.category === category)).toBe(true);
    },
  );
});

describe('full category pack loading', () => {
  it('uses the curated familiar fallback when a source pack has fewer than ten words', async () => {
    releaseOutsideCategoryBank('drinks');
    const dataset = {
      schema: 1,
      category: 'drinks',
      count: 1,
      prompt: 'A drink word',
      items: [['wd-Q42', 'ماء', 'Water', 'Eau', 'Agua']],
    };
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => dataset,
    }) as Response);
    try {
      const bank = await loadOutsideCategoryBank('drinks');
      expect(bank.length).toBeGreaterThan(10);
      expect(bank.some(entry => entry.id === 'drinks-coffee')).toBe(true);
      expect(getOutsideCategoryPackStatus('drinks')).toBe('starter');
    } finally {
      vi.unstubAllGlobals();
      releaseOutsideCategoryBank('drinks');
    }
  });

  it('uses the curated clothing words when the source pack has fewer than fifteen entries', async () => {
    releaseOutsideCategoryBank('clothing');
    const dataset = {
      schema: 1,
      category: 'clothing',
      count: 11,
      prompt: 'A clothing word',
      items: Array.from({ length: 11 }, (_, index) => [
        'wd-Q' + (40000 + index),
        'قطعة ' + index,
        'Clothing item ' + index,
        'Vêtement ' + index,
        'Prenda ' + index,
      ]),
    };
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => dataset,
    }) as Response);
    try {
      const bank = await loadOutsideCategoryBank('clothing');
      expect(bank.length).toBeGreaterThan(10);
      expect(bank.some(entry => entry.id === 'clothing-shirt')).toBe(true);
      expect(getOutsideCategoryPackStatus('clothing')).toBe('starter');
    } finally {
      vi.unstubAllGlobals();
      releaseOutsideCategoryBank('clothing');
    }
  });

  it('uses the curated clothing words when the source pack is empty', async () => {
    releaseOutsideCategoryBank('clothing');
    const dataset = {
      schema: 1,
      category: 'clothing',
      count: 0,
      prompt: 'A clothing word',
      items: [],
    };
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => dataset,
    }) as Response);
    try {
      const bank = await loadOutsideCategoryBank('clothing');
      expect(bank.length).toBeGreaterThan(10);
      expect(bank.some(entry => entry.id === 'clothing-shirt')).toBe(true);
      expect(getOutsideCategoryPackStatus('clothing')).toBe('starter');
    } finally {
      vi.unstubAllGlobals();
      releaseOutsideCategoryBank('clothing');
    }
  });

  it('keeps partial remote entries playable without reporting the source pack as complete', async () => {
    releaseOutsideCategoryBank('drinks');
    const dataset = {
      schema: 1,
      category: 'drinks',
      count: 20,
      prompt: 'A drink word',
      items: Array.from({ length: 20 }, (_, index) => [
        'wd-Q' + (50000 + index),
        'مشروب ' + index,
        'Drink ' + index,
        'Boisson ' + index,
        'Bebida ' + index,
      ]),
    };
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => dataset,
    }) as Response);
    try {
      const bank = await loadOutsideCategoryBank('drinks');
      expect(bank.some(entry => entry.id === 'wd-Q50000')).toBe(true);
      expect(bank.some(entry => entry.id === 'drinks-coffee')).toBe(true);
      expect(getOutsideCategoryPackStatus('drinks')).toBe('starter');
    } finally {
      vi.unstubAllGlobals();
      releaseOutsideCategoryBank('drinks');
    }
  });

  it('adds familiar curated words alongside the validated remote category pack', async () => {
    const dataset = {
      schema: 1,
      category: 'food',
      count: OUTSIDE_TARGET_PER_CATEGORY,
      prompt: 'A food word',
      items: Array.from({ length: OUTSIDE_TARGET_PER_CATEGORY }, (_, index) => [
        'wd-Q' + (index + 1),
        'طعام ' + index,
        'Food ' + index,
        'Aliment ' + index,
        'Comida ' + index,
      ]),
    };
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => dataset,
    }) as Response);

    try {
      const bank = await loadOutsideCategoryBank('food');
      const curated = getOutsideStarterBank('food', 'ar');
      expect(bank).toHaveLength(OUTSIDE_TARGET_PER_CATEGORY + curated.length);
      expect(bank[0]?.id).toBe(curated[0]?.id);
      expect(bank.some(entry => entry.id === 'wd-Q1')).toBe(true);
      expect(bank[bank.length - 1]?.id).toBe('wd-Q12500');
      expect(bank.some(entry => entry.id === 'food-falafel')).toBe(true);
      expect(new Set(bank.map(entry => entry.id)).size).toBe(bank.length);
      expect(getOutsideCategoryPackStatus('food')).toBe('complete');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('Outside category pack validation', () => {
  const fullPack = () => ({
    schema: 1,
    category: 'food',
    count: OUTSIDE_TARGET_PER_CATEGORY,
    prompt: 'A food word',
    items: Array.from({ length: OUTSIDE_TARGET_PER_CATEGORY }, (_, index) => [
      'wd-Q' + (index + 1),
      'طعام ' + index,
      'Food ' + index,
      'Aliment ' + index,
      'Comida ' + index,
    ]),
  });

  it('accepts a complete pack with exactly twelve thousand five hundred entries', () => {
    expect(isOutsideDataset(fullPack(), 'food')).toBe(true);
  });

  it('rejects a pack whose item list is shorter than its declared count', () => {
    const incomplete = fullPack();
    incomplete.items.pop();
    expect(isOutsideDataset(incomplete, 'food')).toBe(false);
  });

  it('accepts a smaller pack when it meets the quality floor and declares its exact size', () => {
    const smaller = {
      schema: 1,
      category: 'food',
      count: 50,
      prompt: 'A food word',
      items: Array.from({ length: 50 }, (_, index) => [
        'wd-Q' + (20000 + index),
        'طعام جديد ' + index,
        'Common food ' + index,
        'Aliment courant ' + index,
        'Comida común ' + index,
      ]),
    };
    expect(isOutsideDataset(smaller, 'food')).toBe(true);
  });

  it('rejects a smaller pack below the minimum quality floor', () => {
    const tooSmall = {
      schema: 1,
      category: 'food',
      count: OUTSIDE_MIN_PER_CATEGORY - 1,
      prompt: 'A food word',
      items: Array.from({ length: OUTSIDE_MIN_PER_CATEGORY - 1 }, (_, index) => [
        'wd-Q' + (30000 + index),
        'طعام ' + index,
        'Food ' + index,
        'Aliment ' + index,
        'Comida ' + index,
      ]),
    };
    expect(isOutsideDataset(tooSmall, 'food')).toBe(false);
  });

  it('rejects a pack whose manifest count does not match the actual list', () => {
    const malformed = fullPack();
    malformed.count -= 1;
    expect(isOutsideDataset(malformed, 'food')).toBe(false);
  });

  it('rejects packs assigned to the wrong category', () => {
    expect(isOutsideDataset(fullPack(), 'animals')).toBe(false);
  });

  it('rejects invalid Wikidata IDs before exposing the pack to the game', () => {
    const malformed = fullPack();
    malformed.items[0][0] = 'not-a-source-id';
    expect(isOutsideDataset(malformed, 'food')).toBe(false);
  });

  it('rejects missing or implausibly short localized labels', () => {
    const malformed = fullPack();
    malformed.items[0][3] = '';
    expect(isOutsideDataset(malformed, 'food')).toBe(false);
  });

  it('rejects punctuation-only localized labels after normalization', () => {
    const malformed = fullPack();
    malformed.items[0][2] = '!!!';
    expect(isOutsideDataset(malformed, 'food')).toBe(false);
  });

  it('rejects duplicate source IDs and accent-insensitive labels', () => {
    const duplicateId = fullPack();
    duplicateId.items[1][0] = duplicateId.items[0][0];
    expect(isOutsideDataset(duplicateId, 'food')).toBe(false);

    const duplicateLabel = fullPack();
    duplicateLabel.items[1][3] = duplicateLabel.items[0][3].toUpperCase();
    expect(isOutsideDataset(duplicateLabel, 'food')).toBe(false);
  });

  it('rejects localized labels longer than the generator and validator limit', () => {
    const malformed = fullPack();
    malformed.items[0][2] = 'A'.repeat(65);
    expect(isOutsideDataset(malformed, 'food')).toBe(false);
  });
});

describe('Outside language-aware fallback', () => {
  it('keeps the selected language when a remote category pack is unavailable', async () => {
    releaseOutsideCategoryBank('food');
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
    try {
      const bank = await loadOutsideCategoryBank('food', 'en');
      expect(bank.length).toBeGreaterThan(0);
      expect(bank.every(entry => entry.value.title.en.trim().length > 1)).toBe(true);
      expect(bank[0]?.value.title.en).not.toBe(bank[0]?.value.title.ar);
    } finally {
      vi.unstubAllGlobals();
      releaseOutsideCategoryBank('food');
    }
  });

  it('loads All starter content in the selected language when every remote pack is unavailable', async () => {
    const categories = ['animals', 'clothing', 'drinks', 'food', 'places', 'sports', 'tools', 'transport'] as const;
    categories.forEach(releaseOutsideCategoryBank);
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
    try {
      const bank = await loadOutsideSelectionBank('all', 'fr');
      expect(bank.length).toBeGreaterThan(0);
      expect(bank.every(entry => entry.value.title.fr.trim().length > 1)).toBe(true);
      expect(bank[0]?.value.title.fr).not.toBe(bank[0]?.value.title.ar);
    } finally {
      vi.unstubAllGlobals();
      categories.forEach(releaseOutsideCategoryBank);
    }
  });
});
