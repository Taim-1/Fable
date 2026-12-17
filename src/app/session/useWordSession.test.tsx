import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { useWordSession } from '@/app/session/useWordSession';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const players = [
  { id: 'p1', name: 'A' },
  { id: 'p2', name: 'B' },
  { id: 'p3', name: 'C' },
  { id: 'p4', name: 'D' },
] as const;

function Harness({
  sessionId = 'word-hook-test',
  initialPlayerIndex = 0,
  onAward = vi.fn(),
}: {
  readonly sessionId?: string;
  readonly initialPlayerIndex?: number;
  readonly onAward?: (playerName: string, points: number, gameId: 'word') => void;
}): JSX.Element {
  const [score, setScore] = useState(0);
  const [playerIndex, setPlayerIndex] = useState(initialPlayerIndex);
  const [phase, setPhase] = useState('loading');
  const [error, setError] = useState('');
  const session = useWordSession({
    sessionId,
    players,
    onScore: setScore,
    onPlayerIndex: setPlayerIndex,
    onAward,
  });

  return (
    <div>
      <output data-testid="score">{score}</output>
      <output data-testid="team-scores">{session.teamScores.join(':')}</output>
      <output data-testid="player-index">{playerIndex}</output>
      <output data-testid="phase">{phase}</output>
      <output data-testid="error">{error}</output>
      <button type="button" onClick={() => {
        const result = session.startRound();
        if (result.ok) setPhase('playing');
        else setError(result.error.message);
      }}>Start</button>
      <button type="button" onClick={() => {
        const result = session.resolveTurn(players[playerIndex]!.id, 'correct', playerIndex, 'playing');
        if (result.ok) setPhase(result.value.phase);
        else setError(result.error.message);
      }}>Correct</button>
      <button type="button" onClick={() => {
        const result = session.resolveTurn(players[playerIndex]!.id, 'timeout', playerIndex, 'playing');
        if (result.ok) setPhase(result.value.phase);
        else setError(result.error.message);
      }}>Timeout</button>
      <button type="button" onClick={() => {
        const result = session.advanceTurn(players[playerIndex]!.id, playerIndex, 'turn-result');
        if (result.ok) setPhase('playing');
        else setError(result.error.message);
      }}>Next player</button>
    </div>
  );
}

describe('useWordSession', () => {
  it('initializes the round, scores each team by seat order and advances the current player', () => {
    const onAward = vi.fn();
    render(<Harness onAward={onAward} />);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByTestId('phase').textContent).toBe('playing');

    fireEvent.click(screen.getByRole('button', { name: 'Correct' }));
    expect(screen.getByTestId('team-scores').textContent).toBe('1:0');
    expect(screen.getByTestId('score').textContent).toBe('1');
    expect(onAward).toHaveBeenCalledWith('A', 1, 'word');

    fireEvent.click(screen.getByRole('button', { name: 'Next player' }));
    expect(screen.getByTestId('player-index').textContent).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Correct' }));
    expect(screen.getByTestId('team-scores').textContent).toBe('1:1');
    expect(screen.getByTestId('score').textContent).toBe('2');
    expect(onAward).toHaveBeenCalledWith('B', 1, 'word');
  });

  it('does not award points for timeouts and retains the current team totals', () => {
    const onAward = vi.fn();
    render(<Harness onAward={onAward} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Timeout' }));

    expect(screen.getByTestId('team-scores').textContent).toBe('0:0');
    expect(screen.getByTestId('score').textContent).toBe('0');
    expect(onAward).not.toHaveBeenCalled();
  });

  it('restores legacy team scores and active-player index before resolving a turn', () => {
    const sessionId = 'word-legacy-restore';
    const prefix = 'fable.v1.session-state.' + sessionId + '.';
    localStorage.setItem(prefix + 'standard.scores', JSON.stringify({
      schema: 1,
      value: [3, 4],
    }));

    const onAward = vi.fn();
    render(<Harness sessionId={sessionId} initialPlayerIndex={2} onAward={onAward} />);
    fireEvent.click(screen.getByRole('button', { name: 'Correct' }));

    expect(screen.getByTestId('team-scores').textContent).toBe('4:4');
    expect(screen.getByTestId('score').textContent).toBe('8');
    expect(onAward).toHaveBeenCalledWith('C', 1, 'word');
  });

  it('starts the next round from an ended checkpoint while retaining the team totals', () => {
    render(<Harness sessionId="word-next-round" />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    for (let index = 0; index < players.length; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Correct' }));
      if (index < players.length - 1) fireEvent.click(screen.getByRole('button', { name: 'Next player' }));
    }

    expect(screen.getByTestId('phase').textContent).toBe('ended');
    expect(screen.getByTestId('team-scores').textContent).toBe('2:2');

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByTestId('phase').textContent).toBe('playing');
    expect(screen.getByTestId('player-index').textContent).toBe('0');
    expect(screen.getByTestId('team-scores').textContent).toBe('2:2');
  });
});
