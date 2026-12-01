import type { GameId } from '@/domain/types';

export interface PlayerTournamentScore {
  readonly playerName: string;
  readonly total: number;
  readonly byGame: Readonly<Partial<Record<GameId, number>>>;
}

export interface TournamentState {
  readonly version: 1;
  readonly scores: Readonly<Record<string, PlayerTournamentScore>>;
  readonly gamesPlayed: readonly GameId[];
  readonly participants: readonly string[];
  readonly roster: readonly string[];
}

export const EMPTY_TOURNAMENT: TournamentState = { version: 1, scores: {}, gamesPlayed: [], participants: [], roster: [] };

export function playerScoreKey(name: string): string {
  return name.normalize('NFKC').trim().toLowerCase()
    .normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ');
}

export function normalizeTournament(value: unknown): TournamentState {
  if (!value || typeof value !== 'object') return EMPTY_TOURNAMENT;
  const raw = value as Partial<TournamentState>;
  if (raw.version !== 1 || !raw.scores || typeof raw.scores !== 'object') return EMPTY_TOURNAMENT;
  const scores: Record<string, PlayerTournamentScore> = Object.create(null) as Record<string, PlayerTournamentScore>;
  for (const entry of Object.values(raw.scores)) {
    if (!entry || typeof entry !== 'object' || typeof entry.playerName !== 'string' || !entry.playerName.trim()) continue;
    const canonicalKey = playerScoreKey(entry.playerName);
    if (!canonicalKey) continue;
    const byGame: Partial<Record<GameId, number>> = { ...(scores[canonicalKey]?.byGame ?? {}) };
    let total = Object.values(byGame).reduce((sum, points) => sum + (points ?? 0), 0);
    for (const [game, points] of Object.entries(entry.byGame && typeof entry.byGame === 'object' ? entry.byGame : {})) {
      if (!['mafia','outside','who','word','charades','most-likely','word-chain','draw'].includes(game)
        || !Number.isSafeInteger(points) || (points as number) < 0) continue;
      const increment = points as number;
      const nextGameTotal = (byGame[game as GameId] ?? 0) + increment;
      const nextTotal = total + increment;
      // Persisted storage is untrusted: ignore unsafe values and any merge that
      // would overflow a safe integer rather than exposing corrupted rankings.
      if (!Number.isSafeInteger(nextGameTotal) || !Number.isSafeInteger(nextTotal)) continue;
      byGame[game as GameId] = nextGameTotal;
      total = nextTotal;
    }
    const playerName = scores[canonicalKey]?.playerName ?? entry.playerName.trim();
    scores[canonicalKey] = { playerName, total, byGame };
  }
  const validGames = ['mafia','outside','who','word','charades','most-likely','word-chain','draw'];
  const gamesPlayed = Array.isArray(raw.gamesPlayed) ? [...new Set(raw.gamesPlayed.filter((id): id is GameId => validGames.includes(id)))]:[];
  const participants = Array.isArray(raw.participants) ? raw.participants.filter((name): name is string => typeof name === 'string' && !!name.trim()) : [];
  const uniqueParticipants = [...new Map([...participants, ...Object.values(scores).map(score => score.playerName)].map(name => [playerScoreKey(name), name.trim()])).values()];
  const roster = Array.isArray(raw.roster) ? raw.roster.filter((name): name is string => typeof name === 'string' && !!name.trim()) : uniqueParticipants;
  const uniqueRoster = [...new Map(roster.map(name => [playerScoreKey(name), name.trim()])).values()];
  return { version: 1, scores, gamesPlayed, participants: uniqueParticipants, roster: uniqueRoster };
}

export function registerTournamentPlayers(state: TournamentState, names: readonly string[]): TournamentState {
  const cleanNames: string[] = [];
  const currentKeys = new Set<string>();
  for (const rawName of names) {
    const name = rawName.trim();
    const key = playerScoreKey(name);
    if (key && !currentKeys.has(key)) {
      cleanNames.push(name);
      currentKeys.add(key);
    }
  }
  const known = new Set(state.participants.map(playerScoreKey));
  const participants = [...state.participants, ...cleanNames.filter(name => !known.has(playerScoreKey(name)))];
  return { ...state, participants, roster: cleanNames };
}

export function awardTournamentPoints(state: TournamentState, playerName: string, gameId: GameId, points: number): TournamentState {
  const name = playerName.trim();
  const key = playerScoreKey(name);
  if (!key || !Number.isSafeInteger(points) || points <= 0) return state;
  const safePoints = points;
  if (!['mafia','outside','who','word','charades','most-likely','word-chain','draw'].includes(gameId)) return state;
  const hasPrevious = Object.prototype.hasOwnProperty.call(state.scores, key);
  const previous = hasPrevious ? state.scores[key]! : { playerName: name, total: 0, byGame: {} };
  const previousGamePoints = previous.byGame[gameId] ?? 0;
  const nextGamePoints = previousGamePoints + safePoints;
  const nextTotal = previous.total + safePoints;
  if (!Number.isSafeInteger(nextGamePoints) || !Number.isSafeInteger(nextTotal)) return state;
  const scores: Record<string, PlayerTournamentScore> = Object.assign(Object.create(null) as Record<string, PlayerTournamentScore>, state.scores);
  const byGame = { ...previous.byGame, [gameId]: nextGamePoints };
  scores[key] = { playerName: previous.playerName, total: nextTotal, byGame };
  return {
    version: 1,
    scores,
    gamesPlayed: state.gamesPlayed.includes(gameId) ? state.gamesPlayed : [...state.gamesPlayed, gameId],
    participants: state.participants.some(participant => playerScoreKey(participant) === key) ? state.participants : [...state.participants, name],
    roster: state.roster.some(participant => playerScoreKey(participant) === key) ? state.roster : [...state.roster, name],
  };
}

export function rankTournament(state: TournamentState): readonly PlayerTournamentScore[] {
  const entries = state.participants.map(name => state.scores[playerScoreKey(name)] ?? { playerName: name, total: 0, byGame: {} });
  return entries.sort((a, b) => b.total - a.total || a.playerName.localeCompare(b.playerName));
}
