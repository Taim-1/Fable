export interface IdentifiableGame { readonly id:string; }

/** Pick a game for the surprise entry point without repeating the previous surprise when possible. */
export function pickSurpriseGame<T extends IdentifiableGame>(
  games: readonly T[],
  previousGameId: string | null,
  random: () => number = Math.random,
): T | null {
  if (games.length === 0) return null;
  const alternatives = previousGameId && games.length > 1
    ? games.filter(game => game.id !== previousGameId)
    : games;
  const pool = alternatives.length > 0 ? alternatives : games;
  const sample = random();
  const normalized = Number.isFinite(sample) ? Math.min(0.999999999, Math.max(0, sample)) : 0;
  return pool[Math.floor(normalized * pool.length)] ?? null;
}
