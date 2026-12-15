import type { GameDefinition, Player } from '@/domain/types';
import { playerScoreKey } from '@/core/tournament';

export type PlayerMoveDirection = 'up' | 'down';

/** Enforce the selected game's individual player limits and a unique named roster. */
export function isValidGameRoster(game: Pick<GameDefinition, 'minPlayers' | 'maxPlayers'>, players: readonly Player[]): boolean {
  if (!Number.isSafeInteger(game.minPlayers) || !Number.isSafeInteger(game.maxPlayers)
    || game.minPlayers < 1 || game.maxPlayers < game.minPlayers
    || players.length < game.minPlayers || players.length > game.maxPlayers) return false;
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const player of players) {
    if (!player || typeof player.id !== 'string' || typeof player.name !== 'string') return false;
    const id = player.id.trim();
    const name = player.name.trim();
    const key = playerScoreKey(name);
    if (!id || !key || name.length > 24 || ids.has(id) || names.has(key)) return false;
    ids.add(id);
    names.add(key);
  }
  return true;
}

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
export function movePlayerInRoster(players: readonly Player[], playerId: string, direction: PlayerMoveDirection): Player[] {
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
