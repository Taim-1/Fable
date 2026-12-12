import type { Player } from '@/domain/types';
import { playerScoreKey } from '@/core/tournament';

export type PlayerMoveDirection = 'up' | 'down';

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

/** Reorder a roster without changing player identities or attached game state. */
export function movePlayerInRoster(
  players: readonly Player[],
  playerId: string,
  direction: PlayerMoveDirection,
): Player[] {
  const index = players.findIndex(player => player.id === playerId);
  if (index < 0) return [...players];
  const destination = direction === 'up' ? index - 1 : index + 1;
  if (destination < 0 || destination >= players.length) return [...players];

  const reordered = [...players];
  const current = reordered[index];
  const adjacent = reordered[destination];
  if (!current || !adjacent) return reordered;

  reordered[index] = adjacent;
  reordered[destination] = current;
  return reordered;
}
