import type { ContentCard, ContentItem, Language, Localized } from '@/domain/types';
import { getContentBank } from '@/data/content';
import { OUTSIDE_CATEGORIES, type OutsideCategoryId, type OutsideSelectionId } from '@/data/outside-categories';

export interface OutsideSourceAttribution {
  readonly source: string;
  readonly license: string;
  readonly repository: string;
  readonly pinnedCommit: string;
  readonly text: string;
}

interface OutsideDataset {
  readonly schema: 1;
  readonly category: OutsideCategoryId;
  readonly count: number;
  readonly prompt: string;
  readonly items: readonly (readonly [string, string, string, string, string])[];
  readonly attributions?: readonly OutsideSourceAttribution[];
}

export const OUTSIDE_TARGET_PER_CATEGORY = 12_500;
export const OUTSIDE_MIN_PER_CATEGORY = 15;
export const OUTSIDE_MAX_RUNTIME_ENTRIES =
  OUTSIDE_TARGET_PER_CATEGORY * OUTSIDE_CATEGORIES.length + getContentBank('outside', 'ar').length;
export type OutsideCategoryPackStatus = 'loading' | 'complete' | 'starter';

const cache = new Map<string, Promise<readonly ContentItem<ContentCard>[]>>();
const packStatus = new Map<OutsideCategoryId, OutsideCategoryPackStatus>();
const packSourceCounts = new Map<OutsideCategoryId, number>();
let allSelectionStatus: OutsideCategoryPackStatus = 'loading';

export function isOutsideAllBankComplete(count: number): boolean {
  return Number.isSafeInteger(count)
    && count >= OUTSIDE_TARGET_PER_CATEGORY * OUTSIDE_CATEGORIES.length
    && count <= OUTSIDE_MAX_RUNTIME_ENTRIES;
}

export function getOutsideCategoryPackStatus(category: OutsideCategoryId): OutsideCategoryPackStatus {
  return packStatus.get(category) ?? 'loading';
}

export function releaseOutsideCategoryBank(category: OutsideCategoryId): void {
  for (const language of ['ar', 'en', 'fr', 'es'] as const) cache.delete(category + ':' + language);
}

export function setOutsideAllSelectionStatus(status: OutsideCategoryPackStatus): void {
  allSelectionStatus = status;
}

export function getOutsideSelectionPackStatus(selection: OutsideSelectionId): OutsideCategoryPackStatus {
  return selection === 'all' ? allSelectionStatus : getOutsideCategoryPackStatus(selection);
}

function normalizeVisibleLabel(value: string, language: Language): string {
  let normalized = value.normalize('NFKC')
    .toLocaleLowerCase(language)
    .normalize('NFD')
    .replace(/[\u064B-\u065F\u0670\u0640]/gu, '')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي');
  if (language === 'ar') normalized = normalized.replace(/ة/g, 'ه');
  return normalized.replace(/[\s\p{P}\p{S}]+/gu, '');
}
const fallbackPrompts: Record<Language, string> = {
  ar: 'كلمة من هذا التصنيف',
  en: 'A word from this category',
  fr: 'Un mot de cette catégorie',
  es: 'Una palabra de esta categoría',
};

const AUDIALA_ATTRIBUTION_TEXT = 'Data by Audiala — audiala.com';
const AUDIALA_REPOSITORY = 'https://github.com/audiala/open-data';

export function parseOutsideAttributions(value: unknown): readonly OutsideSourceAttribution[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is OutsideSourceAttribution => {
    if (typeof entry !== 'object' || entry === null) return false;
    const item = entry as Partial<OutsideSourceAttribution>;
    return item.source === 'Audiala Places'
      && item.license === 'CC BY 4.0'
      && item.repository === AUDIALA_REPOSITORY
      && typeof item.pinnedCommit === 'string'
      && /^[0-9a-f]{40}$/u.test(item.pinnedCommit)
      && item.text === AUDIALA_ATTRIBUTION_TEXT;
  }).map(entry => ({
    source: entry.source,
    license: entry.license,
    repository: entry.repository,
    pinnedCommit: entry.pinnedCommit,
    text: entry.text,
  }));
}

/** Load only trusted credits recorded in the generated Places pack; offline failures return no credits. */
export async function loadOutsideAttributions(): Promise<readonly OutsideSourceAttribution[]> {
  try {
    const response = await fetch('/content/outside/places.json', { cache: 'no-cache' });
    if (!response.ok) return [];
    const data: unknown = await response.json();
    if (typeof data !== 'object' || data === null) return [];
    const record = data as { category?: unknown; attributions?: unknown };
    if (record.category !== 'places') return [];
    return parseOutsideAttributions(record.attributions);
  } catch {
    return [];
  }
}

export function isOutsideDataset(value: unknown, category: OutsideCategoryId): value is OutsideDataset {
  if (typeof value !== 'object' || value === null) return false;
  const data = value as Partial<OutsideDataset>;
  if (data.schema !== 1
    || data.category !== category
    || typeof data.count !== 'number'
    || !Number.isSafeInteger(data.count)
    || data.count < OUTSIDE_MIN_PER_CATEGORY
    || data.count > OUTSIDE_TARGET_PER_CATEGORY
    || data.count !== data.items?.length
    || typeof data.prompt !== 'string'
    || !data.prompt.trim()
    || !Array.isArray(data.items)) return false;

  // Validate uniqueness and visible labels at the boundary, before the loader
  // constructs any game-facing objects from untrusted JSON.
  const seenIds = new Set<string>();
  const languages: readonly Language[] = ['ar', 'en', 'fr', 'es'];
  const seenLabels = new Map<Language, Set<string>>(
    languages.map(language => [language, new Set<string>()]),
  );
  for (const row of data.items) {
    if (!Array.isArray(row) || row.length !== 5) return false;
    const [id, ar, en, fr, es] = row;
    if (typeof id !== 'string' || !/^wd-Q[1-9]\d*$/.test(id) || seenIds.has(id)) return false;
    const labels: Localized = { ar, en, fr, es };
    for (const language of languages) {
      const label = labels[language];
      if (typeof label !== 'string' || label.trim().length < 2 || label.length > 64) return false;
      const normalized = normalizeVisibleLabel(label, language);
      const languageLabels = seenLabels.get(language)!;
      if (!normalized || languageLabels.has(normalized)) return false;
      languageLabels.add(normalized);
    }
    seenIds.add(id);
  }
  return true;
}

function createOutsideBankAccumulator(curated: readonly ContentItem<ContentCard>[]) {
  const languages: readonly Language[] = ['ar', 'en', 'fr', 'es'];
  const seenLabels = new Map<Language, Set<string>>(
    languages.map(language => [language, new Set<string>()]),
  );
  const merged: ContentItem<ContentCard>[] = [];
  const seenIds = new Set<string>();

  for (const item of curated) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    merged.push(item);
    for (const language of languages) {
      seenLabels.get(language)!.add(normalizeVisibleLabel(item.value.title[language], language));
    }
  }

  return {
    add(items: Iterable<ContentItem<ContentCard>>) {
      for (const item of items) {
        if (seenIds.has(item.id)) continue;
        const labels = languages.map(language => normalizeVisibleLabel(item.value.title[language], language));
        if (labels.some((label, index) => !label || seenLabels.get(languages[index]!)!.has(label))) continue;
        languages.forEach((language, index) => seenLabels.get(language)!.add(labels[index]!));
        seenIds.add(item.id);
        merged.push(item);
      }
    },
    finish(): readonly ContentItem<ContentCard>[] {
      return merged;
    },
  };
}

export function mergeOutsideCategoryBank(
  curated: readonly ContentItem<ContentCard>[],
  remote: Iterable<ContentItem<ContentCard>>,
): readonly ContentItem<ContentCard>[] {
  const accumulator = createOutsideBankAccumulator(curated);
  accumulator.add(remote);
  return accumulator.finish();
}

/** Returns the small bundled starter bank for one category or all eight categories. */
export function getOutsideStarterBank(
  selection: OutsideSelectionId,
  language: Language,
): readonly ContentItem<ContentCard>[] {
  const bundled = getContentBank('outside', language);
  const selected = selection === 'all'
    ? bundled
    : bundled.filter(item => item.value.category === selection);
  return selection === 'all' ? mergeOutsideCategoryBank([], selected) : selected;
}

export async function mergeOutsideCategoryPacks(
  curated: readonly ContentItem<ContentCard>[],
  packs: AsyncIterable<Iterable<ContentItem<ContentCard>>>,
): Promise<readonly ContentItem<ContentCard>[]> {
  const accumulator = createOutsideBankAccumulator(curated);
  for await (const pack of packs) accumulator.add(pack);
  return accumulator.finish();
}

async function load(category: OutsideCategoryId, language: Language): Promise<readonly ContentItem<ContentCard>[]> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 30_000);
  let raw: unknown;
  try {
    const response = await fetch('/content/outside/' + category + '.json', {
      cache: 'no-cache',
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('Outside category data is not available yet.');
    raw = await response.json();
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
  if (!isOutsideDataset(raw, category)) throw new Error('Outside category data has an unsupported schema.');
  // Partial source packs can supplement the curated words but are not labelled complete.
  packStatus.set(category, raw.count === OUTSIDE_TARGET_PER_CATEGORY ? 'complete' : 'starter');
  packSourceCounts.set(category, raw.count);

  const seen = new Set<string>();
  const languages: readonly Language[] = ['ar', 'en', 'fr', 'es'];
  const seenLabels = new Map<Language, Set<string>>(
    languages.map(language => [language, new Set<string>()]),
  );
  const remote: ContentItem<ContentCard>[] = [];
  for (const row of raw.items) {
    if (!Array.isArray(row) || row.length !== 5 || row.some(value => typeof value !== 'string')) {
      throw new Error('Outside category data contains a malformed row.');
    }
    const [id, ar, en, fr, es] = row;
    if (!id || !ar || !en || !fr || !es || seen.has(id)) {
      throw new Error('Outside category data contains an empty or duplicate item.');
    }
    const labels: Localized = { ar, en, fr, es };
    const normalized = Object.fromEntries(
      languages.map(language => [language, normalizeVisibleLabel(labels[language], language)]),
    ) as Record<Language, string>;
    if (languages.some(language => !normalized[language] || seenLabels.get(language)!.has(normalized[language]))) {
      throw new Error('Outside category data contains duplicate visible labels.');
    }
    seen.add(id);
    languages.forEach(language => seenLabels.get(language)!.add(normalized[language]));
    const title: Localized = labels;
    const prompt: Localized = {
      ar: fallbackPrompts.ar,
      en: fallbackPrompts.en,
      fr: fallbackPrompts.fr,
      es: fallbackPrompts.es,
    };
    remote.push({
      id,
      familyId: id,
      value: { title, prompt, category },
    });
  }

  if (remote.length !== raw.count) {
    throw new Error('Outside category data count does not match its manifest.');
  }

  // Put FABLE's carefully curated, familiar words first, then add the source
  // entries that do not repeat any visible label in any supported language.
  // This keeps everyday Syrian/Arabic vocabulary in the mix even when the
  // verified source pack is much larger.
  return mergeOutsideCategoryBank(getOutsideStarterBank(category, language), remote);
}
export function loadOutsideCategoryBank(category: OutsideCategoryId, language: Language = 'ar'): Promise<readonly ContentItem<ContentCard>[]> {
  const cacheKey = category + ':' + language;
  const existing = cache.get(cacheKey);
  if (existing) return existing;

  packStatus.set(category, 'loading');
  packSourceCounts.set(category, 0);
  const pending = load(category, language).then(items => items).catch(() => {
    // Keep the curated fallback usable offline, but report that the full validated pack is unavailable.
    packStatus.set(category, 'starter');
    packSourceCounts.set(category, 0);
    cache.delete(cacheKey);
    return getOutsideStarterBank(category, language);
  });
  cache.set(cacheKey, pending);
  return pending;
}


async function* iterateOutsidePacks(language: Language): AsyncIterableIterator<Iterable<ContentItem<ContentCard>>> {
  for (const category of OUTSIDE_CATEGORIES) {
    try {
      // Load one category at a time so eight 12.5k packs are never retained together.
      yield await loadOutsideCategoryBank(category.id, language);
    } finally {
      // The service worker keeps downloaded packs offline; release the in-memory promise cache
      // after the All bank has consumed this category.
      cache.delete(category.id + ':' + language);
    }
  }
}

export async function loadOutsideSelectionBank(selection: OutsideSelectionId, language: Language = 'ar'): Promise<readonly ContentItem<ContentCard>[]> {
  if (selection !== 'all') return loadOutsideCategoryBank(selection, language);

  allSelectionStatus = 'loading';
  try {
    const merged = await mergeOutsideCategoryPacks([], iterateOutsidePacks(language));
    const categoriesComplete = OUTSIDE_CATEGORIES.every(category =>
      getOutsideCategoryPackStatus(category.id) === 'complete',
    );
    const sourceTotal = OUTSIDE_CATEGORIES.reduce(
      (total, category) => total + (packSourceCounts.get(category.id) ?? 0),
      0,
    );
    allSelectionStatus = categoriesComplete && isOutsideAllBankComplete(sourceTotal)
      ? 'complete'
      : 'starter';
    return merged;
  } catch {
    // All must never strand the player on an endless loading screen.
    allSelectionStatus = 'starter';
    return getOutsideStarterBank('all', language);
  }
}
