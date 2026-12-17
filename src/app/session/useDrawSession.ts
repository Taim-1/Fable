import { useCallback, useRef } from 'react';
import type { Player } from '@/domain/types';
import type { EngineResult, RandomSource } from '@/core/game-engine';
import { useSessionState } from '@/app/session/useSessionState';
import {
  createDrawSession,
  finishDrawDrawing,
  getDrawSessionView,
  resolveDrawResult,
  restoreDrawSession,
  startDrawDrawing,
} from '@/games/draw/session-adapter';
import type { DrawState, DrawView } from '@/games/draw/engine';

interface UseDrawSessionOptions {
  readonly sessionId?: string;
  readonly players: readonly Pick<Player, 'id' | 'name'>[];
  readonly legacyPlayerIndex: number;
  readonly legacyPhase: string;
  readonly legacyScore: number;
  readonly onScore: (score: number) => void;
  readonly onPlayerIndex: (index: number) => void;
  readonly onAward: (playerName: string, points: number, gameId: 'draw') => void;
  readonly randomSource?: RandomSource;
}

/** Owns Draw & Guess artist selection, persisted engine state and scoring transitions. */
export function useDrawSession({
  sessionId,
  players,
  legacyPlayerIndex,
  legacyPhase,
  legacyScore,
  onScore,
  onPlayerIndex,
  onAward,
  randomSource = Math.random,
}: UseDrawSessionOptions) {
  const [lastArtistIndex, setLastArtistIndex] = useSessionState<number | null>(
    sessionId,
    'standard.last-draw-artist-index',
    legacyPhase !== 'loading' && legacyPhase !== 'intro' ? legacyPlayerIndex : null,
  );
  const [engineState, setEngineState] = useSessionState<DrawState | null>(
    sessionId,
    'standard.draw-engine-state',
    null,
  );
  const resultHandled = useRef(false);

  const restore = useCallback((
    playerIndex: number,
    phase: string,
    score: number,
  ): EngineResult<DrawState> => {
    if (engineState) return { ok: true, value: engineState };
    const restored = restoreDrawSession(players, playerIndex, phase, score);
    if (restored.ok) setLastArtistIndex(restored.value.artistSeatIndex);
    return restored;
  }, [engineState, players, setLastArtistIndex]);

  const initializeRound = useCallback((): EngineResult<DrawState> => {
    const created = createDrawSession(players, lastArtistIndex, randomSource);
    if (!created.ok) return created;
    setEngineState(created.value);
    setLastArtistIndex(created.value.artistSeatIndex);
    resultHandled.current = false;
    return created;
  }, [players, lastArtistIndex, randomSource, setEngineState, setLastArtistIndex]);

  const startDrawing = useCallback((
    playerId: string,
    playerIndex: number,
    phase: string,
    score: number,
  ): EngineResult<DrawView> => {
    const current = restore(playerIndex, phase, score);
    if (!current.ok) return current;
    const transition = startDrawDrawing(current.value, playerId, Date.now());
    if (!transition.ok) return transition;
    const projected = getDrawSessionView(transition.value);
    if (!projected.ok) return projected;
    setEngineState(transition.value);
    onPlayerIndex(projected.value.artistSeatIndex);
    return projected;
  }, [restore, setEngineState, onPlayerIndex]);

  const finishDrawing = useCallback((
    playerId: string,
    playerIndex: number,
    phase: string,
    score: number,
  ): EngineResult<DrawState> => {
    const current = restore(playerIndex, phase, score);
    if (!current.ok) return current;
    const transition = finishDrawDrawing(current.value, playerId, Date.now());
    if (!transition.ok) return transition;
    setEngineState(transition.value);
    return transition;
  }, [restore, setEngineState]);

  const resolveResult = useCallback((
    guessed: boolean,
    playerIndex: number,
    phase: string,
    score: number,
  ): EngineResult<DrawView> => {
    if (resultHandled.current) {
      return {
        ok: false,
        error: { code: 'conflict', message: 'The Draw & Guess result has already been submitted.' },
      };
    }
    resultHandled.current = true;

    const current = restore(playerIndex, phase, score);
    if (!current.ok) {
      resultHandled.current = false;
      return current;
    }
    const artistSeat = current.value.seats[current.value.artistSeatIndex];
    if (!artistSeat) {
      resultHandled.current = false;
      return { ok: false, error: { code: 'invalid-state', message: 'The selected artist seat is missing.' } };
    }

    const transition = resolveDrawResult(current.value, artistSeat.playerId, guessed, Date.now());
    if (!transition.ok) {
      resultHandled.current = false;
      return transition;
    }
    const projected = getDrawSessionView(transition.value, transition.value.artistSeatIndex);
    if (!projected.ok) {
      resultHandled.current = false;
      return projected;
    }

    setEngineState(transition.value);
    onScore(projected.value.score);
    const artist = players.find(player => player.id === artistSeat.playerId);
    if (guessed && artist && projected.value.lastResult?.points) {
      onAward(artist.name, projected.value.lastResult.points, 'draw');
    }
    return projected;
  }, [restore, players, setEngineState, onScore, onAward]);

  const reset = useCallback((): void => {
    setEngineState(null);
    resultHandled.current = false;
  }, [setEngineState]);

  return { lastArtistIndex, initializeRound, startDrawing, finishDrawing, resolveResult, reset };
}
