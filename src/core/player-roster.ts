import { playerScoreKey } from '@/core/tournament';

/** Keep only valid, unique player names while preserving the first chosen spelling. */
export function normalizePlayerNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const names: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const name = item.trim().replace(/\s+/g, ' ');
    const key = playerScoreKey(name);
    if (!key || seen.has(key) || name.length > 24) continue;
    names.push(name);
    seen.add(key);
  }
  return names;
}
