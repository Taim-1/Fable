import { readFile, stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { isValidWikidataId } from './wikidata-utils.mjs';

const TARGET_PER_CATEGORY = 12_500;
const CATEGORIES = [
  'food',
  'drinks',
  'places',
  'animals',
  'tools',
  'clothing',
  'sports',
  'transport',
];
const LANGUAGES = ['ar', 'en', 'fr', 'es'];

const root = new URL('../public/content/outside/', import.meta.url);

function normalizeLabel(value, language) {
  let label = value.normalize('NFKC').toLocaleLowerCase(language).normalize('NFD')
    .replace(/[\u064B-\u065F\u0670\u0640]/gu, '')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي');
  if (language === 'ar') label = label.replace(/ة/g, 'ه');
  return label.replace(/[\s\p{P}\p{S}]+/gu, '');
}

async function readJson(path) {
  const file = new URL(path, root);
  return JSON.parse(await readFile(file, 'utf8'));
}

export function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object'
    || typeof manifest.generatedAt !== 'string'
    || !Number.isFinite(Date.parse(manifest.generatedAt))
    || new Date(manifest.generatedAt).toISOString() !== manifest.generatedAt) {
    throw new Error('Outside library manifest must include a valid canonical generation timestamp.');
  }
  if (manifest.schema !== 1 ||
      manifest.source !== 'Wikidata structured data (CC0)' ||
      manifest.targetPerCategory !== TARGET_PER_CATEGORY ||
      manifest.targetTotal !== TARGET_PER_CATEGORY * CATEGORIES.length ||
      manifest.total !== TARGET_PER_CATEGORY * CATEGORIES.length ||
      JSON.stringify(manifest.languages) !== JSON.stringify(LANGUAGES)) {
    throw new Error('Outside library manifest does not declare the exact 100,000-entry target, source, and four supported languages.');
  }
  if (!manifest.counts || typeof manifest.counts !== 'object' ||
      CATEGORIES.some(category => manifest.counts[category] !== TARGET_PER_CATEGORY) ||
      Object.keys(manifest.counts).length !== CATEGORIES.length) {
    throw new Error('Outside library manifest must declare exactly 12,500 entries for each of the eight categories.');
  }
  if (manifest.uniqueWithinEachCategory !== true || manifest.uniqueAcrossAllCategories !== true || manifest.categoryOverlapAllowed !== false) {
    throw new Error('Outside library manifest does not assert global source and label uniqueness.');
  }
}

async function validateCategory(category, manifest, globalIds, globalLabels) {
  const data = await readJson(category + '.json');
  if (data.schema !== 1 || data.category !== category) {
    throw new Error(category + ': unsupported schema or mismatched category ID.');
  }
  if (data.source !== manifest.source || data.generatedAt !== manifest.generatedAt) {
    throw new Error(category + ': source or generation timestamp does not match the manifest; mixed or incomplete output detected.');
  }
  if (data.count !== TARGET_PER_CATEGORY || !Array.isArray(data.items) || data.items.length !== TARGET_PER_CATEGORY) {
    throw new Error(category + ': expected exactly ' + TARGET_PER_CATEGORY + ' entries; found ' + (data.items?.length ?? 0) + '.');
  }
  if (typeof data.prompt !== 'string' || !data.prompt.trim()) {
    throw new Error(category + ': missing category prompt.');
  }

  const ids = new Set();
  const labels = Object.fromEntries(LANGUAGES.map(language => [language, new Set()]));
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
    for (const language of LANGUAGES) {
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

  if (manifest.counts?.[category] !== TARGET_PER_CATEGORY) {
    throw new Error(category + ': manifest count does not match the target.');
  }

  const fileStat = await stat(new URL(category + '.json', root));
  return fileStat.size;
}

async function main() {
  const manifest = await readJson('manifest.json');
  validateManifest(manifest);

  let totalBytes = (await stat(new URL('manifest.json', root))).size;
  const globalIds = new Set();
  const globalLabels = Object.fromEntries(LANGUAGES.map(language => [language, new Set()]));
  for (const category of CATEGORIES) {
    totalBytes += await validateCategory(category, manifest, globalIds, globalLabels);
  }
  console.log(
    'Validated ' + (TARGET_PER_CATEGORY * CATEGORIES.length).toLocaleString('en-US') +
    ' unique entries across ' + CATEGORIES.length + ' offline category packs (' +
    (totalBytes / (1024 * 1024)).toFixed(2) + ' MiB).',
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
