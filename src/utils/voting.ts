import type { VoteResult } from '@/types/game';
export function tallyVotes(votes: readonly string[], eligibleIds: readonly string[]): VoteResult {
  const eligible = new Set(eligibleIds);
  const counts: Record<string, number> = {};
  for (const id of votes) if (eligible.has(id)) counts[id] = (counts[id] ?? 0) + 1;
  const entries = Object.entries(counts);
  if (entries.length === 0) return { winnerId: null, tied: false, counts };
  const highest = Math.max(...entries.map(([, count]) => count));
  const leaders = entries.filter(([, count]) => count === highest);
  return { winnerId: leaders.length === 1 ? leaders[0]?.[0] ?? null : null, tied: leaders.length > 1, counts };
}
