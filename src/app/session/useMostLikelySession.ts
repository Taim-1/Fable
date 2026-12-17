import { useCallback, useRef } from 'react';
import type { Language } from '@/domain/types';
import { useSessionState } from '@/app/session/useSessionState';
import {
  createMostLikelySession,
  getMostLikelySessionView,
  restoreMostLikelySession,
  submitMostLikelyVote,
} from '@/games/most-likely/session-adapter';

type MostLikelyPhase = 'result' | 'vote-handoff';

interface MostLikelyPlayer {
  readonly id: string;
  readonly name: string;
}

interface UseMostLikelySessionOptions {
  readonly sessionId?: string;
  readonly players: readonly MostLikelyPlayer[];
  readonly language: Language;
  readonly chooseLabel: string;
  readonly tieLabel: string;
  readonly onError: (message: string) => void;
  readonly onResult: (message: string) => void;
  readonly onPhase: (phase: MostLikelyPhase) => void;
  readonly onVotesChange: (votes: readonly number[]) => void;
  readonly onVoteIndexChange: (index: number) => void;
  readonly onClearVoteChoice: () => void;
  readonly onScore: (score: number) => void;
  readonly onAward: (playerName: string, points: number, gameId: 'most-likely') => void;
}

/**
 * Owns Most Likely To's persisted engine checkpoint and one-phone ballot flow.
 * The engine checkpoint key remains compatible with previous session saves.
 */
export function useMostLikelySession({
  sessionId,
  players,
  language,
  chooseLabel,
  tieLabel,
  onError,
  onResult,
  onPhase,
  onVotesChange,
  onVoteIndexChange,
  onClearVoteChoice,
  onScore,
  onAward,
}: UseMostLikelySessionOptions) {
  const [engineState, setEngineState] = useSessionState<import('@/games/most-likely/engine').MostLikelyState | null>(
    sessionId,
    'standard.most-likely-engine-state',
    null,
  );
  const pending = useRef(false);

  const initialize = useCallback((): void => {
    const initialized = createMostLikelySession(players);
    if (!initialized.ok) {
      onError(chooseLabel);
      onResult(chooseLabel);
      onPhase('result');
      return;
    }

    setEngineState(initialized.value);
    pending.current = false;
    onVotesChange([]);
    onVoteIndexChange(0);
    onClearVoteChoice();
    onPhase('vote-handoff');
  }, [
    players,
    chooseLabel,
    onError,
    onResult,
    onPhase,
    onVotesChange,
    onVoteIndexChange,
    onClearVoteChoice,
    setEngineState,
  ]);

  const submitVote = useCallback((targetIndex: number, acceptedVoteIndexes: readonly number[]): void => {
    if (pending.current) return;
    pending.current = true;

    const restored = engineState
      ? { ok: true as const, value: engineState }
      : restoreMostLikelySession(players, acceptedVoteIndexes);
    if (!restored.ok) {
      pending.current = false;
      onError(chooseLabel);
      return;
    }

    const currentState = restored.value;
    const voterSeat = currentState.seats[currentState.currentSeatIndex];
    const voterPlayer = voterSeat
      ? players.find(player => player.id === voterSeat.playerId)
      : undefined;
    const targetPlayer = players[targetIndex];
    if (!voterSeat || !voterPlayer || !targetPlayer) {
      pending.current = false;
      onError(chooseLabel);
      return;
    }

    const transition = submitMostLikelyVote(
      currentState,
      voterPlayer.id,
      targetPlayer.id,
      Date.now(),
    );
    if (!transition.ok) {
      pending.current = false;
      onError(chooseLabel);
      return;
    }

    const nextState = transition.value;
    const projected = getMostLikelySessionView(nextState);
    if (!projected.ok) {
      pending.current = false;
      onError(chooseLabel);
      return;
    }

    const view = projected.value;
    setEngineState(nextState);
    onVotesChange([...acceptedVoteIndexes, targetIndex]);
    onClearVoteChoice();
    onVoteIndexChange(nextState.currentSeatIndex);
    onError('');

    if (view.phase === 'voting') {
      onPhase('vote-handoff');
      return;
    }

    const winnerId = view.winnerSeatIds.length === 1 ? view.winnerSeatIds[0] : undefined;
    const winner = winnerId ? players.find(player => player.id === winnerId) : undefined;
    const points = winner ? Math.max(1, view.votesForWinner) : 0;
    onScore(points);
    if (winner) onAward(winner.name, points, 'most-likely');
    onResult(
      winner
        ? language === 'ar'
          ? 'الأغلب هو ' + winner.name
          : language === 'fr'
            ? winner.name + ' est le plus choisi'
            : language === 'es'
              ? winner.name + ' recibió más votos'
              : winner.name + ' got the most votes'
        : tieLabel,
    );
    onPhase('result');
  }, [
    engineState,
    players,
    language,
    chooseLabel,
    tieLabel,
    onError,
    onResult,
    onPhase,
    onVotesChange,
    onVoteIndexChange,
    onClearVoteChoice,
    onScore,
    onAward,
    setEngineState,
  ]);

  const releasePending = useCallback((): void => {
    pending.current = false;
  }, []);

  const reset = useCallback((): void => {
    pending.current = false;
    setEngineState(null);
  }, [setEngineState]);

  return { initialize, submitVote, releasePending, reset };
}
