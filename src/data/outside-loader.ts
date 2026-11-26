import type { ContentCard, ContentItem, Language, Localized } from '@/domain/types';
import { getContentBank } from '@/data/content';
import type { OutsideCategoryId } from '@/data/outside-categories';

interface OutsideDataset {
  readonly schema: 1;
  readonly category: OutsideCategoryId;
  readonly count: number;
  readonly prompt: string;
  readonly items: readonly (readonly [string, string, string, string, string])[];
}

const cache = new Map<OutsideCategoryId, Promise<readonly ContentItem<ContentCard>[]>>();
const fallbackPrompts: Record<Language, string> = {
  ar: 'كلمة من هذا التصنيف',
  en: 'A word from this category',
  fr: 'Un mot de cette catégorie',
  es: 'Una palabra de esta categoría',
};

function isDataset(value: unknown, category: OutsideCategoryId): value is OutsideDataset {
  if (typeof value !== 'object' || value === null) return false;
  const data = value as Partial<OutsideDataset>;
  return data.schema === 1 && data.category === category && Array.isArray(data.items);
}

async function load(category: OutsideCategoryId): Promise<readonly ContentItem<ContentCard>[]> {
  const response = await fetch('/content/outside/' + category + '.json', { cache: 'force-cache' });
  if (!response.ok) throw new Error('Outside category data is not available yet.');
  const raw: unknown = await response.json();
  if (!isDataset(raw, category)) throw new Error('Outside category data has an unsupported schema.');

  const seen = new Set<string>();
  const remote: ContentItem<ContentCard>[] = [];
  for (const row of raw.items) {
    if (!Array.isArray(row) || row.length !== 5 || row.some(value => typeof value !== 'string')) continue;
    const [id, ar, en, fr, es] = row;
    if (!id || !ar || !en || !fr || !es || seen.has(id)) continue;
    seen.add(id);
    const title: Localized = { ar, en, fr, es };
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

  const curated = getContentBank('outside', 'ar').filter(item => item.value.category === category);
  const merged = new Map<string, ContentItem<ContentCard>>();
  for (const item of [...curated, ...remote]) merged.set(item.id, item);
  return [...merged.values()];
}

export function loadOutsideCategoryBank(category: OutsideCategoryId): Promise<readonly ContentItem<ContentCard>[]> {
  const existing = cache.get(category);
  if (existing) return existing;

  const pending = load(category).catch(() => {
    // Keep the curated fallback usable offline, but allow a later selection to retry the full pack.
    cache.delete(category);
    return getContentBank('outside', 'ar').filter(item => item.value.category === category);
  });
  cache.set(category, pending);
  return pending;
}
