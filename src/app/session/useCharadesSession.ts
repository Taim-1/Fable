import { useCallback } from 'react';
import type { Player } from '@/domain/types';
import type { EngineResult } from '@/core/game-engine';
import { useSessionState } from '@/app/session/useSessionState';
import {
  advanceCharadesTurn,
  createCharadesSession,
  getCharadesSessionView,
  resolveCharadesTurn,
  restoreCharadesSession,
} from '@/games/charades/session-adapter';
import type { CharadesState, CharadesTurnOutcome, CharadesView } from '@/games/charades/engine';

type LegacyCharadesPhase = 'playing' | 'turn-result';

interface UseCharadesSessionOptions {
  readonly sessionId?: string;
  readonly players: readonly Pick<Player, 'id' | 'name'>[];
  readonly onScore: (score: number) => void;
  readonly onPlayerIndex: (index: number) => void;
  readonly onAward: (playerName: string, points: number, gameId: 'charades') => void;
}

/**
 * Owns Charades engine checkpoints and its persistent per-player streak table.
 * Both storage keys are intentionally retained for compatibility with saved games.
 */
export function useCharadesSession({
  sessionId,
  players,
  onScore,
  onPlayerIndex,
  onAward,
}: UseCharadesSessionOptions) {
  const [streaks, setStreaks] = useSessionState<Readonly<Record<string, number>>>(
    sessionId,
    'standard.charades-streaks',
    {},
  );
  const [engineState, setEngineState] = useSessionState<CharadesState | null>(
    sessionId,
    'standard.charades-engine-state',
    null,
  );

  const initialize = useCallback((): EngineResult<CharadesState> => {
    const initialized = createCharadesSession(players, streaks);
    if (initialized.ok) setEngineState(initialized.value);
    return initialized;
  }, [players, streaks, setEngineState]);

  const restore = useCallback((
    legacyScore: number,
    legacyPlayerIndex: number,
    legacyPhase: LegacyCharadesPhase,
  ): EngineResult<CharadesState> => {
    if (engineState) return { ok: true, value: engineState };
    return restoreCharadesSession(players, streaks, legacyScore, legacyPlayerIndex, legacyPhase);
  }, [engineState, players, streaks]);

  const resolveTurn = useCallback((
    playerId: string,
    outcome: Exclude<CharadesTurnOutcome, 'legacy'>,
    legacyScore: number,
    legacyPlayerIndex: number,
    legacyPhase: LegacyCharadesPhase,
  ): EngineResult<CharadesView> => {
    const restored = restore(legacyScore, legacyPlayerIndex, legacyPhase);
    if (!restored.ok) return restored;

    const transition = resolveCharadesTurn(restored.value, playerId, outcome, Date.now());
    if (!transition.ok) return transition;
    const projected = getCharadesSessionView(transition.value);
    if (!projected.ok) return projected;

    setEngineState(transition.value);
    setStreaks(transition.value.streaks);
    onScore(projected.value.score);
    const player = players.find(item => item.id === playerId);
    const points = projected.value.turnResult?.points ?? 0;
    if (player && points > 0) onAward(player.name, points, 'charades');
    return projected;
  }, [restore, players, setEngineState, setStreaks, onScore, onAward]);

  const advanceTurn = useCallback((
    playerId: string,
    legacyScore: number,
    legacyPlayerIndex: number,
    legacyPhase: LegacyCharadesPhase,
  ): EngineResult<CharadesView> => {
    const restored = restore(legacyScore, legacyPlayerIndex, legacyPhase);
    if (!restored.ok) return restored;

    const transition = advanceCharadesTurn(restored.value, playerId, Date.now());
    if (!transition.ok) return transition;
    const projected = getCharadesSessionView(transition.value);
    if (!projected.ok) return projected;

    setEngineState(transition.value);
    setStreaks(transition.value.streaks);
    onScore(projected.value.score);
    onPlayerIndex(projected.value.currentSeatIndex);
    return projected;
  }, [restore, setEngineState, setStreaks, onScore, onPlayerIndex]);

  const reset = useCallback((): void => {
    setEngineState(null);
  }, [setEngineState]);

  return { streaks, initialize, restore, resolveTurn, advanceTurn, reset };
}
