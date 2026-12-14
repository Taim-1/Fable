import { describe, expect, it } from 'vitest';
import { findCategoriesBelowFullTarget, isGloballyUniqueEntry, isSuitableLibraryConcept, isSuitableLocalizedLabel, isValidCheckpointBank, makeLabelsQuery, makeQuery, matchesCheckpointCategory, isCheckpointCategoryCompatible, OUTSIDE_CATEGORY_ORDER, OUTSIDE_CATEGORY_ROOTS, OUTSIDE_LIBRARY_QUERY_REVISION, OUTSIDE_MIN_SITELINKS_BY_CATEGORY, minimumSitelinksForCategory, restoreCheckpointCursor, SPARQL_ENDPOINTS, addQleverPrefixes, parseRetryAfterMs } from './build-outside-library.mjs';

describe('Wikidata query endpoint resilience', () => {
  it('adds explicit prefixes for raw QLever API requests', () => {
    const query = addQleverPrefixes('SELECT ?item WHERE { ?item wdt:P31 wd:Q5 . }');
    for (const prefix of ['wd:', 'wdt:', 'wikibase:', 'rdfs:', 'schema:']) {
      expect(query).toContain('PREFIX ' + prefix);
    }
    expect(query).toContain('SELECT ?item WHERE { ?item wdt:P31 wd:Q5 . }');
    expect(query.split('\n')).toHaveLength(6);
  });

  it('parses Retry-After seconds and HTTP dates without shortening the requested pause', () => {
    expect(parseRetryAfterMs('60', 0)).toBe(60_000);
    expect(parseRetryAfterMs(new Date(90_000).toUTCString(), 0)).toBe(90_000);
    expect(parseRetryAfterMs('not-a-date', 0)).toBeNull();
    expect(parseRetryAfterMs(null, 0)).toBeNull();
  });

  it('keeps the official next and legacy services with an independent QLever fallback', () => {
    expect(SPARQL_ENDPOINTS.map(endpoint => endpoint.url)).toEqual([
      'https://query-next.wikidata.org/sparql',
      'https://query.wikidata.org/sparql',
      'https://qlever.dev/api/wikidata',
    ]);
    expect(SPARQL_ENDPOINTS[0].bodyMode).toBe('form');
    expect(SPARQL_ENDPOINTS[1].bodyMode).toBe('form');
    expect(SPARQL_ENDPOINTS[2].bodyMode).toBe('raw');
    expect(SPARQL_ENDPOINTS[2].requestTimeoutMs).toBeGreaterThan(SPARQL_ENDPOINTS[0].requestTimeoutMs);
  });
});

describe('Outside the Story query builder', () => {
  it('uses the current collection revision', () => {
    expect(OUTSIDE_LIBRARY_QUERY_REVISION).toBe(17);
  });

  it('collects both item instances and useful category subclasses', () => {
    const query = makeQuery({ excludeWeapons: false }, 'Q40050');
    expect(query).toContain('?item wdt:P31/wdt:P279* wd:Q40050');
    expect(query).toContain('?item wdt:P279+ wd:Q40050');
    expect(query).toContain('FILTER(?item != wd:Q40050)');
    expect(query).toContain('FILTER(?sitelinks >= 50)');
    expect(query).toContain('SELECT DISTINCT ?item ?en ?sitelinks');
    expect(query).toContain('SELECT ?item ?en ?sitelinks ?description WHERE {');
    expect(query).toContain('LIMIT 250');
    expect(query.split('ORDER BY ?item')).toHaveLength(3);
  });

  it('filters for globally familiar concepts before localization', () => {
    const query = makeQuery({ excludeWeapons: false }, 'Q2095');
    expect(query).toContain('FILTER(?sitelinks >= 50)');
    expect(isSuitableLibraryConcept('food', 'Apple', 'A widely cultivated fruit', 100)).toBe(true);
    expect(isSuitableLibraryConcept('food', 'Rare regional dish', 'A local specialty', 49)).toBe(false);
  });

  it('applies the category-specific popularity threshold to places', () => {
    const places = makeQuery({ id: 'places' }, 'Q515');
    expect(minimumSitelinksForCategory('places')).toBe(50);
    expect(minimumSitelinksForCategory('food')).toBe(50);
    expect(OUTSIDE_MIN_SITELINKS_BY_CATEGORY.places).toBe(50);
    expect(Object.values(OUTSIDE_MIN_SITELINKS_BY_CATEGORY).every(value => value === 50)).toBe(true);
    expect(places).toContain('FILTER(?sitelinks >= 50)');
    expect(isSuitableLibraryConcept('places', 'Vrahovice', 'village in Czechia', 49)).toBe(false);
    expect(isSuitableLibraryConcept('places', 'Boston', 'city in the United States', 50)).toBe(true);
    expect(isSuitableLibraryConcept('places', 'Gupta Empire', 'historical empire', 300)).toBe(false);
    expect(isSuitableLibraryConcept('places', 'Sergipe', 'state in Brazil', 600)).toBe(false);
    expect(isSuitableLibraryConcept('places', 'Gabon', 'sovereign state in Central Africa', 500)).toBe(true);
    expect(isSuitableLibraryConcept('places', 'Sea', 'large body of salt water', 600)).toBe(false);
    expect(isSuitableLibraryConcept('places', 'European Union', 'political and economic union', 600)).toBe(false);
  });

  it('excludes human entities from the animal query only', () => {
    const animals = makeQuery({ id: 'animals', excludeRoots: ['Q5', 'Q41710'] }, 'Q729');
    const taxa = makeQuery({ id: 'animals' }, 'Q16521');
    const food = makeQuery({ id: 'food' }, 'Q2095');
    expect(animals).toContain('FILTER NOT EXISTS { ?item wdt:P31/wdt:P279* wd:Q5 . }');
    expect(taxa).toContain('FILTER EXISTS { ?item wdt:P171* wd:Q729 . }');
    expect(food).not.toContain('wd:Q5');
  });

  it('rejects misclassified category entries while keeping familiar concepts', () => {
    expect(isSuitableLibraryConcept('food', 'Avena sativa', 'species of oat', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Brassica oleracea var. capitata', 'variety of cabbage', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Pepsi', 'soft drink brand', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Vegetarianism', 'dietary practice', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Breakfast', 'morning meal', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Tea', 'beverage', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Apple', 'common fruit', 100)).toBe(true);

    expect(isSuitableLibraryConcept('animals', 'Mahatma Gandhi', 'human political leader', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Apis', 'genus of honey bees', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Ursidae', 'bear family', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Mammal', 'mammal', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Oak', 'species of plant', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Amanita muscaria', 'species of fungus', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Fennec fox', 'small desert mammal', 100)).toBe(true);
    expect(isSuitableLibraryConcept('animals', 'Golden retriever', 'dog breed', 100)).toBe(true);

    expect(isSuitableLibraryConcept('tools', 'Shirt', 'clothing', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Piano', 'musical instrument', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Cannon', 'weapon', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Global Positioning System', 'navigation system', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Motherboard', 'computer hardware', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Random access memory', 'computer memory', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Scythe', 'agricultural hand tool', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Hammer', 'hand tool', 100)).toBe(true);

    expect(isSuitableLibraryConcept('sports', 'Poker', 'card gambling game', 100)).toBe(false);
    expect(isSuitableLibraryConcept('sports', 'National Basketball Association', 'sports league', 100)).toBe(false);
    expect(isSuitableLibraryConcept('sports', 'Art', 'creative activity', 100)).toBe(false);
    expect(isSuitableLibraryConcept('sports', 'Backgammon', 'board game', 100)).toBe(true);
    expect(isSuitableLibraryConcept('sports', 'Surfing', 'water sport', 100)).toBe(true);
    expect(isSuitableLibraryConcept('sports', 'Cricket', 'bat-and-ball sport', 100)).toBe(true);
    expect(isSuitableLibraryConcept('sports', 'Ice hockey', 'team sport played on ice', 100)).toBe(true);
    expect(isSuitableLibraryConcept('sports', 'Baseball', 'bat-and-ball sport', 100)).toBe(true);
    expect(isSuitableLibraryConcept('sports', 'American football', 'team sport', 100)).toBe(true);
    expect(isSuitableLibraryConcept('sports', 'Wrestling', 'grappling sport', 100)).toBe(true);
    expect(isSuitableLibraryConcept('sports', 'Weightlifting', 'strength sport', 100)).toBe(true);
    expect(isSuitableLibraryConcept('clothing', 'Wikimedia Barnstar', 'award badge', 100)).toBe(false);
    expect(isSuitableLibraryConcept('clothing', 'Tattoo', 'body art', 100)).toBe(false);

    expect(isSuitableLibraryConcept('transport', 'International Space Station', 'orbital station', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Kite', 'toy flown in wind', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Elevator', 'building lift', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'James Webb Space Telescope', 'space telescope', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Mule', 'pack animal', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'RMS Titanic', 'historic ocean liner', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Siege equipment', 'historic offensive equipment', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Bicycle', 'human powered road vehicle', 100)).toBe(true);
  });

  it('keeps pages bounded and resumes after a validated cursor', () => {
    const query = makeQuery({ excludeWeapons: false }, 'Q11460', 'Q12345');
    expect(query).toContain('FILTER(STR(?item) > "http://www.wikidata.org/entity/Q12345")');
    expect(() => makeQuery({ excludeWeapons: false }, 'Q11460', 'not-an-id')).toThrow(TypeError);
    expect(() => makeQuery({ excludeRoots: ['Qbad'] }, 'Q11460')).toThrow(TypeError);
  });

  it('keeps the paginated source query free of expensive recursive anti-joins', () => {
    const general = makeQuery({ excludeWeapons: false }, 'Q40050');
    expect(general).not.toContain('VALUES ?excludedRoot');
    expect(general).not.toContain('FILTER NOT EXISTS');
    expect(general).not.toContain('wd:Q728');
    expect(general).toContain('FILTER(?sitelinks >= 50)');
  });

  it('rejects disallowed concepts with canonical English labels and descriptions', () => {
    expect(isSuitableLibraryConcept('animals', 'Buginese people', '', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Human', 'human being', 100)).toBe(false);
    expect(isSuitableLibraryConcept('drinks', 'Beer', 'alcoholic beverage', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Flageolet', 'musical instrument', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Armoured vehicle', 'military vehicle', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Apple', 'Common fruit', 100)).toBe(true);
  });

  it('rejects the supplied low-recognition regional food example', () => {
    expect(isSuitableLocalizedLabel('food', 'ar', 'معصوب')).toBe(false);
    expect(isSuitableLocalizedLabel('food', 'en', 'Masoub')).toBe(true);
    expect(isSuitableLocalizedLabel('food', 'ar', 'أنبج')).toBe(false);
    expect(isSuitableLocalizedLabel('food', 'ar', 'قنبيط أخضر')).toBe(false);
    expect(isSuitableLocalizedLabel('food', 'ar', 'تفاح')).toBe(true);
    expect(isSuitableLocalizedLabel('food', 'ar', 'Butterbrot')).toBe(false);
  });

  it('rejects generic food concepts, taxonomic entries, and commercial brands', () => {
    expect(isSuitableLibraryConcept('food', 'Mediterranean diet', 'diet pattern', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Vegetarian cuisine', 'culinary tradition', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Rudraksha', 'species of tree', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Snickers', 'brand of chocolate bar', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Orange', 'citrus fruit', 100)).toBe(true);
    expect(isSuitableLibraryConcept('food', 'Orange', 'citrus fruit', 49)).toBe(false);
  });

  it('validates root IDs and cursor IDs before making requests', () => {
    expect(() => makeQuery({}, 'Qabc')).toThrow(TypeError);
    expect(() => makeQuery({ excludeRoots: ['Qbad'] }, 'Q11460')).toThrow(TypeError);
    expect(() => makeQuery({}, 'Q11460', 'not-an-id')).toThrow(TypeError);
  });

  it('localizes a unique, validated set of item identifiers', () => {
    const query = makeLabelsQuery(['Q42', 'Q1', 'Q42']);
    expect(query).toContain('VALUES ?item { wd:Q42 wd:Q1 }');
    expect(query).toContain('("ar", "fr", "es")');
    expect(query).toContain('?item rdfs:label ?label');
    expect(query).not.toContain('altLabel');
    expect(query).not.toContain('?rank');
    expect(query).toContain('ORDER BY ?item ?language');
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
  it('preserves verified banks when a category only appends new roots', () => {
    const saved = JSON.stringify({
      revision: 17,
      minimumSitelinks: 50,
      canonicalLabelsOnly: true,
      globalUniqueness: true,
      id: 'food',
      roots: ['Q2095', 'Q746549'],
      excludeWeapons: false,
      excludeRoots: [],
      qualityRevision: 3,
    });
    const appended = JSON.stringify({
      revision: 17,
      minimumSitelinks: 50,
      canonicalLabelsOnly: true,
      globalUniqueness: true,
      id: 'food',
      roots: ['Q2095', 'Q746549', 'Q11004'],
      excludeWeapons: false,
      excludeRoots: [],
      qualityRevision: 3,
    });
    const reordered = JSON.stringify({
      revision: 17,
      minimumSitelinks: 50,
      canonicalLabelsOnly: true,
      globalUniqueness: true,
      id: 'food',
      roots: ['Q746549', 'Q2095', 'Q11004'],
      excludeWeapons: false,
      excludeRoots: [],
      qualityRevision: 3,
    });
    const changedPolicy = JSON.stringify({
      revision: 17,
      minimumSitelinks: 10,
      canonicalLabelsOnly: true,
      globalUniqueness: true,
      id: 'food',
      roots: ['Q2095', 'Q746549', 'Q11004'],
      excludeWeapons: false,
      excludeRoots: [],
      qualityRevision: 3,
    });
    expect(isCheckpointCategoryCompatible(saved, appended)).toBe(true);
    expect(isCheckpointCategoryCompatible(saved, reordered)).toBe(false);
    expect(isCheckpointCategoryCompatible(saved, changedPolicy)).toBe(false);
  });


  const validRow = ['wd-Q42', 'تفاحة', 'Apple', 'Pomme', 'Manzana'];

  it('accepts empty and structurally valid saved category banks', () => {
    expect(isValidCheckpointBank([])).toBe(true);
    expect(isValidCheckpointBank([validRow])).toBe(true);
    expect(isValidCheckpointBank([validRow], 'food')).toBe(true);
  });

  it('rejects legacy food rows that violate the newest localized quality rules', () => {
    expect(isValidCheckpointBank([
      ['wd-Q44', 'المطبخ النباتي', 'Vegetarian cuisine', 'Cuisine végétarienne', 'Cocina vegetariana'],
    ], 'food')).toBe(false);
    expect(isValidCheckpointBank([
      ['wd-Q45', 'Butterbrot', 'Butterbrot', 'Tartine', 'Butterbrot'],
    ], 'food')).toBe(false);
    expect(isValidCheckpointBank([
      ['wd-Q46', 'معصوب', 'Masoub', 'Masoub', 'Masoub'],
    ], 'food')).toBe(false);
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


describe('full library publication gate', () => {
  it('lists only categories that have not reached 12,500 verified concepts', () => {
    expect(findCategoriesBelowFullTarget({
      food: 12_500, drinks: 12_500, places: 12_499, animals: 0,
      tools: 12_500, clothing: 12_500, sports: 12_500, transport: 12_500,
    })).toEqual(['places', 'animals']);
  });

  it('does not treat a partial checkpoint as a publishable full library', () => {
    expect(findCategoriesBelowFullTarget({
      food: 45, drinks: 1, places: 0, animals: 3,
      tools: 34, clothing: 11, sports: 19, transport: 12,
    })).toEqual([...OUTSIDE_CATEGORY_ORDER]);
  });

  it('accepts publication only after all eight category targets are reached', () => {
    expect(findCategoriesBelowFullTarget(Object.fromEntries(
      OUTSIDE_CATEGORY_ORDER.map(category => [category, 12_500]),
    ))).toEqual([]);
  });
});


  it('rejects low-value, misclassified, or unsuitable concepts from every reviewed pack', () => {
    expect(isSuitableLibraryConcept('food', 'Buffer solution', 'chemical mixture', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Dairy product', 'food group', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Apple', 'common fruit', 100)).toBe(true);

    expect(isSuitableLibraryConcept('animals', 'Marine mammal', 'broad animal group', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'African elephant', 'large mammal', 100)).toBe(true);

    expect(isSuitableLibraryConcept('tools', 'Electronic component', 'computer hardware', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Chemical cleaner', 'cleaning agent', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Hammer', 'hand tool', 100)).toBe(true);

    expect(isSuitableLibraryConcept('clothing', 'Body armor', 'protective clothing', 100)).toBe(false);
    expect(isSuitableLibraryConcept('clothing', 'T-shirt', 'casual garment', 100)).toBe(true);

    expect(isSuitableLibraryConcept('sports', 'Skydiving', 'extreme sport', 100)).toBe(false);
    expect(isSuitableLibraryConcept('sports', 'Bungee jumping', 'dangerous sport', 100)).toBe(false);
    expect(isSuitableLibraryConcept('sports', 'Football', 'team sport', 100)).toBe(true);

    expect(isSuitableLibraryConcept('transport', 'InSight', 'spacecraft mission', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Bicycle', 'human powered road vehicle', 100)).toBe(true);
  });

describe('expanded category source coverage', () => {
  it('adds only well-scoped candidate roots to the affected categories', () => {
    expect(OUTSIDE_CATEGORY_ROOTS.animals).toEqual(expect.arrayContaining([
      'Q622852', 'Q39201', 'Q1756633',
    ]));
    expect(OUTSIDE_CATEGORY_ROOTS.tools).toEqual(expect.arrayContaining([
      'Q212920', 'Q2041172', 'Q875696',
    ]));
    expect(OUTSIDE_CATEGORY_ROOTS.clothing).toEqual(expect.arrayContaining([
      'Q200539', 'Q4388799', 'Q645292',
    ]));
    expect(OUTSIDE_CATEGORY_ROOTS.sports).toEqual(expect.arrayContaining([
      'Q61065', 'Q877517', 'Q2426135', 'Q216048',
    ]));
    expect(OUTSIDE_CATEGORY_ROOTS.food).toEqual(expect.arrayContaining([
      'Q2095', 'Q746549', 'Q772630',
    ]));
  });
});

describe('strict category collection order', () => {
  it('finishes every source root for one category before opening the next', () => {
    expect(OUTSIDE_CATEGORY_ORDER).toEqual([
      'food', 'drinks', 'places', 'animals', 'tools', 'clothing', 'sports', 'transport',
    ]);
  });
});

describe('category quality filters and checkpoint migration', () => {
  it('rejects observed cross-category contamination from the last saved collection checkpoint', () => {
    expect(isSuitableLibraryConcept('food', 'Bleach', 'household cleaning agent', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Naproxen', 'nonsteroidal anti-inflammatory drug', 100)).toBe(false);
    expect(isSuitableLibraryConcept('food', 'Apple', 'common fruit', 100)).toBe(true);

    expect(isSuitableLibraryConcept('drinks', 'Roquefort cheese', 'blue cheese', 100)).toBe(false);
    expect(isSuitableLibraryConcept('drinks', 'Sprite', 'branded soft drink', 100)).toBe(false);
    expect(isSuitableLibraryConcept('drinks', 'Orange juice', 'fruit beverage', 100)).toBe(true);

    expect(isSuitableLibraryConcept('places', 'Boston Marathon bombings', 'terrorist attack', 100)).toBe(false);
    expect(isSuitableLibraryConcept('places', 'Rotary International', 'international service organization', 100)).toBe(false);
    expect(isSuitableLibraryConcept('places', 'Righteous Among the Nations', 'humanitarian award', 100)).toBe(false);
    expect(isSuitableLibraryConcept('places', 'Colosseum', 'amphitheatre in Rome', 100)).toBe(true);

    expect(isSuitableLibraryConcept('animals', 'Ungulate', 'taxonomic group of mammals', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Cephalochordata', 'subphylum of chordates', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Fennec fox', 'small desert mammal', 100)).toBe(true);

    expect(isSuitableLibraryConcept('tools', 'Camellia sinensis', 'species of tea plant', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Semiconductor', 'electronic component', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Hammer', 'hand tool', 100)).toBe(true);
    expect(isSuitableLibraryConcept('tools', 'Spatula', 'kitchen tool used to turn vegetables', 100)).toBe(true);

    expect(isSuitableLibraryConcept('clothing', 'Hookah', 'waterpipe used for smoking tobacco', 100)).toBe(false);
    expect(isSuitableLibraryConcept('clothing', 'T-shirt', 'casual upper-body garment', 100)).toBe(true);

    expect(isSuitableLibraryConcept('sports', 'Clash of Clans', 'mobile strategy video game', 100)).toBe(false);
    expect(isSuitableLibraryConcept('sports', 'Tennis', 'racket sport', 100)).toBe(true);

    expect(isSuitableLibraryConcept('transport', 'Luna 1', 'uncrewed lunar space probe', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Bell UH-1 Iroquois', 'military helicopter', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Bicycle', 'human powered road vehicle', 100)).toBe(true);
  });

  it('rejects human-group labels from the animal bank while keeping animal concepts', () => {
    expect(isSuitableLibraryConcept('animals', 'Buginese people', '', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Fennec fox', 'small desert mammal', 100)).toBe(true);
  });

  it('rejects musical-instrument and official-seal labels from tools', () => {
    expect(isSuitableLibraryConcept('tools', 'Flageolet', '', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Buffo bass', '', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Hammer', '', 100)).toBe(true);
  });

  it('rejects military and weapon-related vehicle labels from transport', () => {
    expect(isSuitableLibraryConcept('transport', 'F-16 Fighting Falcon', '', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Armoured vehicle', '', 100)).toBe(false);
    expect(isSuitableLibraryConcept('transport', 'Bicycle', '', 100)).toBe(true);
  });

  it('keeps drink and sport banks free of alcohol and hazardous sport concepts', () => {
    expect(isSuitableLibraryConcept('drinks', 'Alcoholic beverage', '', 100)).toBe(false);
    expect(isSuitableLibraryConcept('drinks', 'Orange juice', '', 100)).toBe(true);
    expect(isSuitableLibraryConcept('sports', 'Target shooting', '', 100)).toBe(false);
    expect(isSuitableLibraryConcept('sports', 'Tennis', '', 100)).toBe(true);
  });

  it('rejects unsafe labels in already saved checkpoints for the relevant category', () => {
    const row = (id, en) => ['wd-' + id, 'عنصر', en, 'élément', 'elemento'];
    expect(isValidCheckpointBank([row('Q44', 'Buginese people')], 'animals')).toBe(false);
    expect(isValidCheckpointBank([row('Q45', 'Flageolet')], 'tools')).toBe(false);
    expect(isValidCheckpointBank([row('Q46', 'Bicycle')], 'transport')).toBe(true);
  });

  it('invalidates legacy checkpoints after the multilingual query revision changes', () => {
    const legacy = {
      categorySignature: JSON.stringify({
        revision: 9,
        globalUniqueness: true,
        categories: [
          { id: 'food', roots: ['Q2095', 'Q746549', 'Q19861951', 'Q25403900', 'Q951964', 'Q26902770', 'Q4498085', 'Q182940', 'Q772630', 'Q41415', 'Q477248', 'Q13270', 'Q13266', 'Q1401891', 'Q1470834', 'Q6460735'], excludeWeapons: false, excludeRoots: [] },
          { id: 'drinks', roots: ['Q2647467', 'Q40050', 'Q147538', 'Q893', 'Q8486', 'Q6097', 'Q8492', 'Q8495', 'Q1884224'], excludeWeapons: false, excludeRoots: ['Q154'] },
        ],
      }),
    };
    expect(matchesCheckpointCategory(legacy, {
      id: 'food', roots: ['Q2095', 'Q746549', 'Q19861951', 'Q25403900', 'Q951964', 'Q26902770', 'Q4498085', 'Q182940', 'Q772630', 'Q41415', 'Q477248', 'Q13270', 'Q13266', 'Q1401891', 'Q1470834', 'Q6460735'], excludeWeapons: false, excludeRoots: [],
    })).toBe(false);
    expect(matchesCheckpointCategory(legacy, {
      id: 'drinks', roots: ['Q2647467', 'Q40050', 'Q147538', 'Q893', 'Q8486', 'Q6097', 'Q8492', 'Q8495', 'Q1884224', 'Q19359564', 'Q1872262', 'Q11090700', 'Q125078160'], excludeWeapons: false, excludeRoots: ['Q154'], qualityRevision: 2,
    })).toBe(false);
  });

  it('applies category safety filters locally without expensive recursive SPARQL joins', () => {
    const animals = makeQuery({ excludeRoots: ['Q41710'] }, 'Q729');
    const tools = makeQuery({ excludeRoots: ['Q34379'], excludeWeapons: true }, 'Q39546');
    expect(animals).not.toContain('FILTER NOT EXISTS');
    expect(tools).not.toContain('FILTER NOT EXISTS');
    expect(isSuitableLibraryConcept('animals', 'Human', 'human being', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Combat knife', 'weapon', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Hammer', 'hand tool', 100)).toBe(true);
  });
});

describe('category contamination regression guards', () => {
  it('rejects human identity and taxonomic concepts from the animal pack', () => {
    expect(isSuitableLibraryConcept('animals', 'gay men', 'group of men', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'trans woman', 'person with a gender identity', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Hominoidea', 'superfamily of primates', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Hominini', 'tribe of hominins', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'Australopithecus afarensis cumio', 'subspecies of an extinct hominin', 100)).toBe(false);
    expect(isSuitableLibraryConcept('animals', 'African elephant', 'large mammal', 100)).toBe(true);
  });

  it('rejects companies, digital systems and tobacco products from the tools pack', () => {
    expect(isSuitableLibraryConcept('tools', 'Carlsberg Group', 'brewing company', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Firmware', 'software embedded in hardware', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Hookah', 'waterpipe used for smoking tobacco', 100)).toBe(false);
    expect(isSuitableLibraryConcept('tools', 'Vacuum cleaner', 'household cleaning appliance', 100)).toBe(true);
    expect(isSuitableLibraryConcept('tools', 'Hammer', 'hand tool', 100)).toBe(true);
  });
});

