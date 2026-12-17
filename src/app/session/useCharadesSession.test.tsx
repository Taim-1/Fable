import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { useCharadesSession } from '@/app/session/useCharadesSession';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const players = [
  { id: 'p1', name: 'A' },
  { id: 'p2', name: 'B' },
  { id: 'p3', name: 'C' },
] as const;

function Harness({
  sessionId = 'charades-hook-test',
  onAward = vi.fn(),
  initialScore = 0,
  initialPlayerIndex = 0,
}: {
  readonly sessionId?: string;
  readonly onAward?: (playerName: string, points: number, gameId: 'charades') => void;
  readonly initialScore?: number;
  readonly initialPlayerIndex?: number;
}): JSX.Element {
  const [score, setScore] = useState(initialScore);
  const [playerIndex, setPlayerIndex] = useState(initialPlayerIndex);
  const [phase, setPhase] = useState('loading');
  const [error, setError] = useState('');
  const session = useCharadesSession({
    sessionId,
    players,
    onScore: setScore,
    onPlayerIndex: setPlayerIndex,
    onAward,
  });

  return (
    <div>
      <output data-testid="score">{score}</output>
      <output data-testid="player-index">{playerIndex}</output>
      <output data-testid="phase">{phase}</output>
      <output data-testid="error">{error}</output>
      <output data-testid="streak">{session.streaks[players[playerIndex]?.id ?? ''] ?? 0}</output>
      <button type="button" onClick={() => {
        const created = session.initialize();
        if (created.ok) setPhase('playing');
        else setError(created.error.message);
      }}>Start</button>
      <button type="button" onClick={() => {
        const result = session.resolveTurn(players[playerIndex]!.id, 'correct', score, playerIndex, 'playing');
        if (result.ok) setPhase('turn-result');
        else setError(result.error.message);
      }}>Correct</button>
      <button type="button" onClick={() => {
        const result = session.advanceTurn(players[playerIndex]!.id, score, playerIndex, 'turn-result');
        if (result.ok) setPhase('playing');
        else setError(result.error.message);
      }}>Next player</button>
      <button type="button" onClick={session.reset}>Reset</button>
    </div>
  );
}

describe('useCharadesSession', () => {
  it('initializes, scores a correct turn, tracks streaks and advances the next seat', () => {
    const onAward = vi.fn();
    render(<Harness onAward={onAward} />);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByTestId('phase').textContent).toBe('playing');

    fireEvent.click(screen.getByRole('button', { name: 'Correct' }));
    expect(screen.getByTestId('score').textContent).toBe('1');
    expect(screen.getByTestId('streak').textContent).toBe('1');
    expect(onAward).toHaveBeenCalledWith('A', 1, 'charades');

    fireEvent.click(screen.getByRole('button', { name: 'Next player' }));
    expect(screen.getByTestId('player-index').textContent).toBe('1');
    expect(screen.getByTestId('score').textContent).toBe('1');
  });

  it('preserves streak totals across a reset and new round while resetting the round score', () => {
    const first = render(<Harness sessionId="charades-streak-persist" />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Correct' }));
    expect(screen.getByTestId('streak').textContent).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    first.unmount();

    render(<Harness sessionId="charades-streak-persist" />);
    expect(screen.getByTestId('streak').textContent).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByTestId('score').textContent).toBe('0');
  });

  it('restores a legacy player index, round score and existing per-player streaks', () => {
    const sessionId = 'charades-legacy-restore';
    const prefix = 'fable.v1.session-state.' + sessionId + '.';
    localStorage.setItem(prefix + 'standard.charades-streaks', JSON.stringify({
      schema: 1,
      value: { p1: 2, p2: 1 },
    }));

    render(<Harness sessionId={sessionId} initialScore={4} initialPlayerIndex={1} />);
    fireEvent.click(screen.getByRole('button', { name: 'Correct' }));

    expect(screen.getByTestId('score').textContent).toBe('6');
    expect(screen.getByTestId('player-index').textContent).toBe('1');
    expect(screen.getByTestId('streak').textContent).toBe('2');
  });
});
