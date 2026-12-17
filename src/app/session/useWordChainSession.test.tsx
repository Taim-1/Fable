import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWordChainSession } from '@/app/session/useWordChainSession';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const players = [
  { id: 'p1', name: 'A' },
  { id: 'p2', name: 'B' },
] as const;

function Harness({
  sessionId = 'word-chain-hook-test',
  firstWord = 'apple',
  onAward = vi.fn(),
}: {
  readonly sessionId?: string;
  readonly firstWord?: string;
  readonly onAward?: (playerName: string, points: number, gameId: 'word-chain') => void;
}): JSX.Element {
  const [answer, setAnswer] = useState('elephant');
  const [phase, setPhase] = useState('loading');
  const [playerIndex, setPlayerIndex] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const session = useWordChainSession({
    sessionId,
    players,
    language: 'en',
    firstWord,
    roundNumber: 1,
    errorMessages: {
      enterWord: 'Enter a word',
      lettersOnly: 'Letters only',
      oneWordOnly: 'One word only',
    },
    onError: setError,
    onResult: setResult,
    onPhase: setPhase,
    onPlayerIndex: setPlayerIndex,
    onClearAnswer: () => setAnswer(''),
    onAward,
  });

  return (
    <div>
      <output data-testid="phase">{phase}</output>
      <output data-testid="player-index">{playerIndex}</output>
      <output data-testid="words">{session.words.join('|')}</output>
      <output data-testid="error">{error}</output>
      <output data-testid="result">{result}</output>
      <input aria-label="Word" value={answer} onChange={event => setAnswer(event.target.value)} />
      <button type="button" onClick={session.initialize}>Start</button>
      <button type="button" onClick={() => session.submit(answer)}>Submit</button>
    </div>
  );
}

describe('useWordChainSession', () => {
  it('initializes the round, accepts a valid word, advances the seat and awards one point', () => {
    const onAward = vi.fn();
    render(<Harness onAward={onAward} />);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByTestId('phase').textContent).toBe('chain-play');
    expect(screen.getByTestId('words').textContent).toBe('apple');
    expect(screen.getByTestId('player-index').textContent).toBe('0');

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(screen.getByTestId('words').textContent).toBe('apple|elephant');
    expect(screen.getByTestId('player-index').textContent).toBe('1');
    expect((screen.getByRole('textbox', { name: 'Word' }) as HTMLInputElement).value).toBe('');
    expect(screen.getByTestId('error').textContent).toBe('');
    expect(onAward).toHaveBeenCalledWith('A', 1, 'word-chain');
  });

  it('keeps the active turn on retryable multi-word input', () => {
    const onAward = vi.fn();
    render(<Harness onAward={onAward} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Word' }), { target: { value: 'elephant tail' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(screen.getByTestId('phase').textContent).toBe('chain-play');
    expect(screen.getByTestId('words').textContent).toBe('apple');
    expect(screen.getByTestId('error').textContent).toBe('One word only');
    expect(screen.getByTestId('player-index').textContent).toBe('0');
    expect(onAward).not.toHaveBeenCalled();
  });

  it('ends the chain on a repeated valid word and localizes the result', () => {
    const onAward = vi.fn();
    render(<Harness firstWord="level" onAward={onAward} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Word' }), { target: { value: 'level' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(screen.getByTestId('phase').textContent).toBe('chain-result');
    expect(screen.getByTestId('result').textContent).toBe('A repeated a word');
    expect(screen.getByTestId('words').textContent).toBe('level');
    expect(onAward).not.toHaveBeenCalled();
  });

  it('restores its existing persisted engine and accepted-word checkpoints when remounted', () => {
    const first = render(<Harness sessionId="word-chain-persist" />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    first.unmount();

    render(<Harness sessionId="word-chain-persist" />);
    expect(screen.getByTestId('words').textContent).toBe('apple|elephant');
    fireEvent.change(screen.getByRole('textbox', { name: 'Word' }), { target: { value: 'tiger' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(screen.getByTestId('words').textContent).toBe('apple|elephant|tiger');
    expect(screen.getByTestId('player-index').textContent).toBe('0');
  });
});
