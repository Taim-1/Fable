export const AUDIALA_SOURCE_COMMIT = '642436da66ccd372c858adc863aea49ca85b0999';
export const AUDIALA_CSV_URL = `https://raw.githubusercontent.com/audiala/open-data/${AUDIALA_SOURCE_COMMIT}/data/audiala-places.csv`;
export const AUDIALA_MIN_SITELINKS = 50;
export const AUDIALA_ATTRIBUTION = 'Data by Audiala — audiala.com';
export const AUDIALA_LICENSE = 'CC BY 4.0';
export const AUDIALA_REPOSITORY_URL = 'https://github.com/audiala/open-data';

export const AUDIALA_ALLOWED_PLACE_CATEGORIES = new Set([
  'building', 'city', 'museum', 'attraction', 'statue', 'monument', 'theatre',
  'square', 'fortification', 'stadium', 'park', 'bridge', 'archaeological-site',
  'temple', 'locality', 'garden', 'library', 'castle', 'tower', 'neighbourhood',
  'university', 'opera-house', 'town', 'zoo', 'botanical-garden', 'village',
  'canal', 'street', 'lighthouse', 'amusement-park', 'island', 'lake',
  'cave', 'mountain', 'beach', 'waterfall', 'market', 'fountain',
]);

/** Parse RFC-4180-style CSV, including escaped quotes and embedded newlines. */
export function parseCsvRows(input) {
  if (typeof input !== 'string') throw new TypeError('CSV input must be text.');
  const text = input.charCodeAt(0) === 0xFEFF ? input.slice(1) : input;
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n') {
      row.push(field.replace(/\r$/u, ''));
      if (row.some(value => value.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error('CSV ended inside a quoted field.');
  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/u, ''));
    if (row.some(value => value.length > 0)) rows.push(row);
  }
  return rows;
}

/** Keep only curated, non-generic place records with a strong cross-language fame signal. */
export function parseAudialaPlaceCandidates(csvText, minimumSitelinks = AUDIALA_MIN_SITELINKS) {
  if (!Number.isSafeInteger(minimumSitelinks) || minimumSitelinks < 1) {
    throw new RangeError('Audiala place popularity threshold must be a positive integer.');
  }

  const rows = parseCsvRows(csvText);
  if (rows.length < 2) throw new Error('Audiala places CSV contains no data rows.');
  const headers = rows[0].map(value => value.trim());
  const positions = new Map(headers.map((header, index) => [header, index]));
  const required = ['wikidata_id', 'name_en', 'name_fr', 'name_es', 'category', 'sitelinks'];
  const missing = required.filter(header => !positions.has(header));
  if (missing.length) throw new Error('Audiala places CSV is missing columns: ' + missing.join(', '));

  const valueAt = (row, name) => row[positions.get(name)]?.trim() ?? '';
  const bestById = new Map();

  for (const row of rows.slice(1)) {
    const qid = valueAt(row, 'wikidata_id');
    if (!/^Q[1-9][0-9]*$/u.test(qid)) continue;

    const category = valueAt(row, 'category');
    if (!AUDIALA_ALLOWED_PLACE_CATEGORIES.has(category)) continue;

    const name_en = valueAt(row, 'name_en');
    const name_fr = valueAt(row, 'name_fr');
    const name_es = valueAt(row, 'name_es');
    if ([name_en, name_fr, name_es].some(label => label.length < 2 || label.length > 64)) continue;

    const sitelinks = Number(valueAt(row, 'sitelinks'));
    if (!Number.isSafeInteger(sitelinks) || sitelinks < minimumSitelinks) continue;

    const wikidata_pagerank = Number(valueAt(row, 'wikidata_pagerank'));
    const candidate = { qid, category, sitelinks, name_en, name_fr, name_es,
      wikidata_pagerank: Number.isFinite(wikidata_pagerank) ? wikidata_pagerank : 0 };
    const previous = bestById.get(qid);
    if (!previous || candidate.sitelinks > previous.sitelinks
      || (candidate.sitelinks === previous.sitelinks && candidate.wikidata_pagerank > previous.wikidata_pagerank)) {
      bestById.set(qid, candidate);
    }
  }

  return [...bestById.values()].sort((left, right) => left.qid < right.qid ? -1 : left.qid > right.qid ? 1 : 0);
}

export function makeAudialaLocalizedLabelsQuery(qids) {
  if (!Array.isArray(qids) || qids.some(qid => !/^Q[1-9][0-9]*$/u.test(qid))) {
    throw new TypeError('Audiala label lookup requires valid Wikidata item IDs.');
  }
  const values = [...new Set(qids)].map(qid => 'wd:' + qid).join(' ');
  if (!values) return '';
  return [
    'SELECT ?item ?language ?label WHERE {',
    '  VALUES ?item { ' + values + ' }',
    '  ?item rdfs:label ?label .',
    '  BIND(LANG(?label) AS ?language)',
    '  FILTER(?language IN ("ar", "en", "fr", "es"))',
    '  FILTER(STRLEN(STR(?label)) >= 2 && STRLEN(STR(?label)) <= 64)',
    '}',
    'ORDER BY ?item ?language',
  ].join('\\n');
}
