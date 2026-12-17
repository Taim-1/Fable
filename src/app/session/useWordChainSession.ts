import { useCallback, useRef } from 'react';
import type { Language } from '@/domain/types';
import { useSessionState } from '@/app/session/useSessionState';
import {
  createWordChainSession,
  getWordChainRetryableValidation,
  getWordChainSessionView,
  restoreWordChainSession,
  submitWordChainSession,
} from '@/games/word-chain/session-adapter';

type WordChainPhase = 'result' | 'chain-play' | 'chain-result';

interface WordChainPlayer {
  readonly id: string;
  readonly name: string;
}

interface WordChainErrorMessages {
  readonly enterWord: string;
  readonly lettersOnly: string;
  readonly oneWordOnly: string;
}

interface UseWordChainSessionOptions {
  readonly sessionId?: string;
  readonly players: readonly WordChainPlayer[];
  readonly language: Language;
  readonly firstWord: string;
  readonly roundNumber: number;
  readonly errorMessages: WordChainErrorMessages;
  readonly onError: (message: string) => void;
  readonly onResult: (message: string) => void;
  readonly onPhase: (phase: WordChainPhase) => void;
  readonly onPlayerIndex: (index: number) => void;
  readonly onClearAnswer: () => void;
  readonly onAward: (playerName: string, points: number, gameId: 'word-chain') => void;
}

/**
 * Owns Word Chain's persisted engine checkpoint and Pass & Play turn orchestration.
 * The storage keys deliberately match the previous StandardGameSession keys.
 */
export function useWordChainSession({
  sessionId,
  players,
  language,
  firstWord,
  roundNumber,
  errorMessages,
  onError,
  onResult,
  onPhase,
  onPlayerIndex,
  onClearAnswer,
  onAward,
}: UseWordChainSessionOptions) {
  const [words, setWords] = useSessionState<readonly string[]>(
    sessionId,
    'standard.chain-words',
    [],
  );
  const [engineState, setEngineState] = useSessionState<import('@/games/word-chain/engine').WordChainState | null>(
    sessionId,
    'standard.word-chain-engine-state',
    null,
  );
  const lastSubmissionKey = useRef<string | null>(null);

  const initialize = useCallback((): void => {
    const initialized = createWordChainSession(players, language, firstWord);
    if (!initialized.ok) {
      onError(errorMessages.enterWord);
      onResult(errorMessages.enterWord);
      onPhase('result');
      return;
    }

    const projected = getWordChainSessionView(initialized.value);
    if (!projected.ok) {
      onError(errorMessages.enterWord);
      onResult(errorMessages.enterWord);
      onPhase('result');
      return;
    }

    setEngineState(initialized.value);
    setWords(projected.value.words);
    onPlayerIndex(initialized.value.currentSeatIndex);
    onPhase('chain-play');
  }, [
    players,
    language,
    firstWord,
    errorMessages.enterWord,
    onError,
    onResult,
    onPhase,
    onPlayerIndex,
    setEngineState,
    setWords,
  ]);

  const submit = useCallback((answer: string): void => {
    const value = answer.trim();
    if (!value) {
      onError(errorMessages.enterWord);
      return;
    }

    const restoredState = engineState
      ? { ok: true as const, value: engineState }
      : restoreWordChainSession(players, language, words);
    if (!restoredState.ok) {
      onError(errorMessages.enterWord);
      return;
    }

    const currentState = restoredState.value;
    if (!engineState) setEngineState(currentState);

    const activeSeat = currentState.seats[currentState.currentSeatIndex];
    const activePlayer = activeSeat
      ? players.find(player => player.id === activeSeat.playerId)
      : undefined;
    if (!activeSeat || !activePlayer) {
      onError(errorMessages.enterWord);
      return;
    }

    const submissionKey = roundNumber + ':' + currentState.words.length + ':' + activeSeat.id;
    if (lastSubmissionKey.current === submissionKey) return;

    const transition = submitWordChainSession(currentState, activePlayer.id, value, Date.now());
    if (!transition.ok) {
      const validation = getWordChainRetryableValidation(transition.error);
      onError(
        validation === 'empty'
          ? errorMessages.enterWord
          : validation === 'letters-only'
            ? errorMessages.lettersOnly
            : validation === 'multiple-words'
              ? errorMessages.oneWordOnly
              : errorMessages.enterWord,
      );
      return;
    }

    lastSubmissionKey.current = submissionKey;
    const nextState = transition.value;
    const projected = getWordChainSessionView(nextState);
    if (!projected.ok) {
      onError(errorMessages.enterWord);
      return;
    }

    const view = projected.value;
    setEngineState(nextState);
    setWords(view.words);
    onPlayerIndex(nextState.currentSeatIndex);

    if (view.phase === 'ended') {
      onResult(
        view.endReason === 'duplicate'
          ? language === 'ar'
            ? 'تكررت الكلمة عند ' + activePlayer.name
            : language === 'fr'
              ? 'Mot répété par ' + activePlayer.name
              : language === 'es'
                ? 'Palabra repetida por ' + activePlayer.name
                : activePlayer.name + ' repeated a word'
          : language === 'ar'
            ? 'انتهت السلسلة عند ' + activePlayer.name
            : language === 'fr'
              ? 'La chaîne s’arrête avec ' + activePlayer.name
              : language === 'es'
                ? 'La cadena termina con ' + activePlayer.name
                : 'The chain ends with ' + activePlayer.name,
      );
      onPhase('chain-result');
      return;
    }

    onClearAnswer();
    onError('');
    onAward(activePlayer.name, 1, 'word-chain');
  }, [
    engineState,
    players,
    language,
    words,
    roundNumber,
    errorMessages.enterWord,
    errorMessages.lettersOnly,
    errorMessages.oneWordOnly,
    onError,
    onResult,
    onPhase,
    onPlayerIndex,
    onClearAnswer,
    onAward,
    setEngineState,
    setWords,
  ]);

  const reset = useCallback((): void => {
    lastSubmissionKey.current = null;
    setWords([]);
    setEngineState(null);
  }, [setWords, setEngineState]);

  return { words, initialize, submit, reset };
}
