import { readFile, stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { isValidWikidataId } from './wikidata-utils.mjs';

export const OUTSIDE_TARGET_PER_CATEGORY = 12_500;
// This floor applies to Wikidata source entries only; the app validates its curated playable bank separately.
export const OUTSIDE_MIN_PER_CATEGORY = 0;
export const OUTSIDE_FULL_MIN_PER_CATEGORY = OUTSIDE_TARGET_PER_CATEGORY;
export const OUTSIDE_CATEGORIES = Object.freeze([
  'food', 'drinks', 'places', 'animals', 'tools', 'clothing', 'sports', 'transport',
]);
export const OUTSIDE_LANGUAGES = Object.freeze(['ar', 'en', 'fr', 'es']);
export const OUTSIDE_MIN_SITELINKS = 100;
export const OUTSIDE_MIN_SITELINKS_BY_CATEGORY = Object.freeze({ food: 100, drinks: 100, places: 50, animals: 100, tools: 100, clothing: 100, sports: 100, transport: 100 });

const AUDIALA_ATTRIBUTION = Object.freeze({
  source: 'Audiala Places',
  license: 'CC BY 4.0',
  repository: 'https://github.com/audiala/open-data',
  pinnedCommit: '642436da66ccd372c858adc863aea49ca85b0999',
  text: 'Data by Audiala — audiala.com',
});

function isValidAudialaAttribution(value) {
  return value && typeof value === 'object'
    && value.source === AUDIALA_ATTRIBUTION.source
    && value.license === AUDIALA_ATTRIBUTION.license
    && value.repository === AUDIALA_ATTRIBUTION.repository
    && value.pinnedCommit === AUDIALA_ATTRIBUTION.pinnedCommit
    && value.text === AUDIALA_ATTRIBUTION.text;
}

const DEFAULT_ROOT = new URL('../public/content/outside/', import.meta.url);

function normalizeLabel(value, language) {
  let label = value.normalize('NFKC').toLocaleLowerCase(language).normalize('NFD')
    .replace(/[\u064B-\u065F\u0670\u0640]/gu, '')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي');
  if (language === 'ar') label = label.replace(/ة/g, 'ه');
  return label.replace(/[\s\p{P}\p{S}]+/gu, '');
}

async function readJson(path, root) {
  return JSON.parse(await readFile(new URL(path, root), 'utf8'));
}

export function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object'
    || typeof manifest.generatedAt !== 'string'
    || !Number.isFinite(Date.parse(manifest.generatedAt))
    || new Date(manifest.generatedAt).toISOString() !== manifest.generatedAt) {
    throw new Error('Outside library manifest must include a valid canonical generation timestamp.');
  }

  if (manifest.attributions !== undefined
    && (!Array.isArray(manifest.attributions)
      || manifest.attributions.length !== 1
      || !isValidAudialaAttribution(manifest.attributions[0]))) {
    throw new Error('Outside library manifest contains invalid or incomplete Audiala attribution metadata.');
  }

  const maximumTotal = OUTSIDE_TARGET_PER_CATEGORY * OUTSIDE_CATEGORIES.length;
  const declaredMinimum = manifest.minimumPerCategory;
  const supportedMinimum = declaredMinimum === OUTSIDE_MIN_PER_CATEGORY
    || declaredMinimum === OUTSIDE_FULL_MIN_PER_CATEGORY;
  const minimumTotal = Number.isSafeInteger(declaredMinimum)
    ? declaredMinimum * OUTSIDE_CATEGORIES.length
    : Number.POSITIVE_INFINITY;
  if (manifest.schema !== 1
    || manifest.source !== 'Wikidata structured data (CC0)'
    || manifest.targetPerCategory !== OUTSIDE_TARGET_PER_CATEGORY
    || !supportedMinimum
    || manifest.targetTotal !== maximumTotal
    || !Number.isSafeInteger(manifest.total)
    || manifest.total < minimumTotal
    || manifest.total > maximumTotal
    || JSON.stringify(manifest.languages) !== JSON.stringify(OUTSIDE_LANGUAGES)) {
    throw new Error('Outside library manifest must declare eight quality-filtered packs and four supported languages.');
  }

  if (!manifest.counts || typeof manifest.counts !== 'object'
    || Array.isArray(manifest.counts)
    || OUTSIDE_CATEGORIES.some(category => !Number.isSafeInteger(manifest.counts[category])
      || manifest.counts[category] < manifest.minimumPerCategory
      || manifest.counts[category] > OUTSIDE_TARGET_PER_CATEGORY)
    || Object.keys(manifest.counts).length !== OUTSIDE_CATEGORIES.length
    || Object.values(manifest.counts).reduce((sum, count) => sum + count, 0) !== manifest.total) {
    throw new Error('Outside library manifest counts must match the generated total and stay within the quality limits.');
  }

  if (manifest.uniqueWithinEachCategory !== true
    || manifest.uniqueAcrossAllCategories !== true
    || manifest.categoryOverlapAllowed !== false
    || manifest.minimumSitelinks !== OUTSIDE_MIN_SITELINKS
    || !manifest.minimumSitelinksByCategory
    || OUTSIDE_CATEGORIES.some(category => manifest.minimumSitelinksByCategory[category] !== OUTSIDE_MIN_SITELINKS_BY_CATEGORY[category])
    || Object.keys(manifest.minimumSitelinksByCategory).length !== OUTSIDE_CATEGORIES.length
    || manifest.canonicalLabelsOnly !== true) {
    throw new Error('Outside library manifest does not assert canonical labels, popularity filtering, and global uniqueness.');
  }
}

export async function validateCategory(category, manifest, globalIds, globalLabels, root = DEFAULT_ROOT) {
  const data = await readJson(category + '.json', root);
  if (data.schema !== 1 || data.category !== category) {
    throw new Error(category + ': unsupported schema or mismatched category ID.');
  }
  if (data.source !== manifest.source || data.generatedAt !== manifest.generatedAt) {
    throw new Error(category + ': source or generation timestamp does not match the manifest; mixed or incomplete output detected.');
  }
  if (category === 'places') {
    const expectedCredits = manifest.attributions ?? [];
    const actualCredits = data.attributions ?? [];
    const advertisesAudiala = Array.isArray(data.sources)
      && data.sources.includes('Audiala Places (CC BY 4.0)');
    if (JSON.stringify(actualCredits) !== JSON.stringify(expectedCredits)
      || advertisesAudiala !== (expectedCredits.length === 1)) {
      throw new Error('places: pack source attribution does not match the validated manifest.');
    }
  }

  const expectedCount = manifest.counts[category];
  if (data.count !== expectedCount
    || !Array.isArray(data.items)
    || data.items.length !== expectedCount) {
    throw new Error(category + ': pack count does not match the validated manifest count of ' + expectedCount + '.');
  }
  if (typeof data.prompt !== 'string' || !data.prompt.trim()) {
    throw new Error(category + ': missing category prompt.');
  }

  const ids = new Set();
  const labels = Object.fromEntries(OUTSIDE_LANGUAGES.map(language => [language, new Set()]));
  for (let index = 0; index < data.items.length; index += 1) {
    const row = data.items[index];
    if (!Array.isArray(row) || row.length !== 5) {
      throw new Error(category + ': malformed row at index ' + index + '.');
    }

    const [id, ar, en, fr, es] = row;
    if (typeof id !== 'string' || !id.startsWith('wd-') || !isValidWikidataId(id.slice(3))) {
      throw new Error(category + ': invalid source item ID at index ' + index + '.');
    }
    if (ids.has(id)) throw new Error(category + ': duplicate source item ID ' + id + '.');
    if (globalIds.has(id)) throw new Error(category + ': source item appears in more than one category: ' + id + '.');
    ids.add(id);
    globalIds.add(id);

    const rowLabels = { ar, en, fr, es };
    for (const language of OUTSIDE_LANGUAGES) {
      const value = rowLabels[language];
      if (typeof value !== 'string' || value.trim().length < 2 || value.length > 64) {
        throw new Error(category + ': invalid ' + language + ' label at index ' + index + '.');
      }
      const normalized = normalizeLabel(value, language);
      if (!normalized || labels[language].has(normalized) || globalLabels[language].has(normalized)) {
        throw new Error(category + ': duplicate normalized ' + language + ' label at index ' + index + '.');
      }
      labels[language].add(normalized);
      globalLabels[language].add(normalized);
    }
  }

  return (await stat(new URL(category + '.json', root))).size;
}

/** Enforce the release-only 100,000-concept requirement after structural validation. */
export function validateFullManifest(manifest) {
  const expectedTotal = OUTSIDE_FULL_MIN_PER_CATEGORY * OUTSIDE_CATEGORIES.length;
  if (manifest.minimumPerCategory !== OUTSIDE_FULL_MIN_PER_CATEGORY
    || manifest.total !== expectedTotal
    || OUTSIDE_CATEGORIES.some(category => manifest.counts?.[category] !== OUTSIDE_FULL_MIN_PER_CATEGORY)) {
    throw new Error(
      'The full Outside library requires exactly ' + OUTSIDE_FULL_MIN_PER_CATEGORY.toLocaleString('en-US') +
      ' validated source entries in each of the eight categories (' + expectedTotal.toLocaleString('en-US') + ' total).',
    );
  }
}

export async function validateOutsidePacks(root = DEFAULT_ROOT, options = {}) {
  const manifest = await readJson('manifest.json', root);
  validateManifest(manifest);
  if (options.requireFull === true) validateFullManifest(manifest);

  let totalBytes = (await stat(new URL('manifest.json', root))).size;
  const globalIds = new Set();
  const globalLabels = Object.fromEntries(OUTSIDE_LANGUAGES.map(language => [language, new Set()]));
  for (const category of OUTSIDE_CATEGORIES) {
    totalBytes += await validateCategory(category, manifest, globalIds, globalLabels, root);
  }

  const result = {
    total: manifest.total,
    maximum: OUTSIDE_TARGET_PER_CATEGORY * OUTSIDE_CATEGORIES.length,
    categories: OUTSIDE_CATEGORIES.length,
    counts: manifest.counts,
    bytes: totalBytes,
  };
  console.log(
    'Validated ' + result.total.toLocaleString('en-US') +
    ' popular, globally unique entries across ' + result.categories + ' offline category packs (maximum 100,000; ' +
    (result.bytes / (1024 * 1024)).toFixed(2) + ' MiB).',
  );
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  validateOutsidePacks(DEFAULT_ROOT, { requireFull: process.argv.includes('--require-full') }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
