import { useCallback } from 'react';
import type { Player } from '@/domain/types';
import type { EngineResult } from '@/core/game-engine';
import { useSessionState } from '@/app/session/useSessionState';
import {
  advanceWordTurn,
  createWordSession,
  getWordSessionView,
  resolveWordTurn,
  restoreWordSession,
  startWordRound,
} from '@/games/word/session-adapter';
import type { WordTurnOutcome, WordView } from '@/games/word/engine';

type LegacyWordPhase = 'playing' | 'turn-result';

interface UseWordSessionOptions {
  readonly sessionId?: string;
  readonly players: readonly Pick<Player, 'id' | 'name'>[];
  readonly onScore: (score: number) => void;
  readonly onPlayerIndex: (index: number) => void;
  readonly onAward: (playerName: string, points: number, gameId: 'word') => void;
}

/**
 * Owns Guess the Word's team totals and engine checkpoint.
 * The legacy storage keys remain unchanged so saved matches can be restored.
 */
export function useWordSession({
  sessionId,
  players,
  onScore,
  onPlayerIndex,
  onAward,
}: UseWordSessionOptions) {
  const [teamScores, setTeamScores] = useSessionState<readonly number[]>(
    sessionId,
    'standard.scores',
    [0, 0],
  );
  const [engineState, setEngineState] = useSessionState<import('@/games/word/engine').WordState | null>(
    sessionId,
    'standard.word-engine-state',
    null,
  );

  const restore = useCallback((
    legacyPlayerIndex: number,
    legacyPhase: LegacyWordPhase,
  ) => {
    if (engineState) return { ok: true as const, value: engineState };
    return restoreWordSession(players, teamScores, legacyPlayerIndex, legacyPhase);
  }, [engineState, players, teamScores]);

  const startRound = useCallback((): EngineResult<WordView> => {
    const current = engineState
      ? { ok: true as const, value: engineState }
      : createWordSession(players, teamScores);
    if (!current.ok) return current;

    const firstPlayer = players[0];
    if (!firstPlayer) {
      return {
        ok: false,
        error: { code: 'invalid-config', message: 'A first player is required to start Guess the Word.' },
      };
    }

    const transition = startWordRound(current.value, firstPlayer.id, Date.now());
    if (!transition.ok) return transition;
    const projected = getWordSessionView(transition.value);
    if (!projected.ok) return projected;

    setEngineState(transition.value);
    setTeamScores(projected.value.teamScores);
    onScore(projected.value.teamScores[0] + projected.value.teamScores[1]);
    onPlayerIndex(projected.value.currentSeatIndex);
    return projected;
  }, [engineState, players, teamScores, setEngineState, setTeamScores, onScore, onPlayerIndex]);

  const resolveTurn = useCallback((
    playerId: string,
    outcome: Exclude<WordTurnOutcome, 'legacy'>,
    legacyPlayerIndex: number,
    legacyPhase: LegacyWordPhase,
  ): EngineResult<WordView> => {
    const current = restore(legacyPlayerIndex, legacyPhase);
    if (!current.ok) return current;

    const transition = resolveWordTurn(current.value, playerId, outcome, Date.now());
    if (!transition.ok) return transition;
    const projected = getWordSessionView(transition.value);
    if (!projected.ok) return projected;

    setEngineState(transition.value);
    setTeamScores(projected.value.teamScores);
    onScore(projected.value.teamScores[0] + projected.value.teamScores[1]);
    const points = projected.value.lastTurnResult?.points ?? 0;
    const player = players.find(item => item.id === playerId);
    if (player && points > 0) onAward(player.name, points, 'word');
    return projected;
  }, [restore, players, setEngineState, setTeamScores, onScore, onAward]);

  const advanceTurn = useCallback((
    playerId: string,
    legacyPlayerIndex: number,
    legacyPhase: LegacyWordPhase,
  ): EngineResult<WordView> => {
    const current = restore(legacyPlayerIndex, legacyPhase);
    if (!current.ok) return current;

    const transition = advanceWordTurn(current.value, playerId, Date.now());
    if (!transition.ok) return transition;
    const projected = getWordSessionView(transition.value);
    if (!projected.ok) return projected;

    setEngineState(transition.value);
    setTeamScores(projected.value.teamScores);
    onScore(projected.value.teamScores[0] + projected.value.teamScores[1]);
    onPlayerIndex(projected.value.currentSeatIndex);
    return projected;
  }, [restore, setEngineState, setTeamScores, onScore, onPlayerIndex]);

  return { teamScores, startRound, resolveTurn, advanceTurn, restore };
}
