import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { useDrawSession } from '@/app/session/useDrawSession';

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
  sessionId = 'draw-hook-test',
  initialPhase = 'intro',
  initialPlayerIndex = 0,
  initialScore = 0,
  randomSource = () => 0,
  onAward = vi.fn(),
}: {
  readonly sessionId?: string;
  readonly initialPhase?: string;
  readonly initialPlayerIndex?: number;
  readonly initialScore?: number;
  readonly randomSource?: () => number;
  readonly onAward?: (playerName: string, points: number, gameId: 'draw') => void;
}): JSX.Element {
  const [phase, setPhase] = useState(initialPhase);
  const [playerIndex, setPlayerIndex] = useState(initialPlayerIndex);
  const [score, setScore] = useState(initialScore);
  const [error, setError] = useState('');
  const session = useDrawSession({
    sessionId,
    players,
    legacyPlayerIndex: playerIndex,
    legacyPhase: phase,
    legacyScore: score,
    onScore: setScore,
    onPlayerIndex: setPlayerIndex,
    onAward,
    randomSource,
  });

  return (
    <div>
      <output data-testid="phase">{phase}</output>
      <output data-testid="artist">{session.lastArtistIndex ?? -1}</output>
      <output data-testid="player-index">{playerIndex}</output>
      <output data-testid="score">{score}</output>
      <output data-testid="error">{error}</output>
      <button type="button" onClick={() => {
        const created = session.initializeRound();
        if (created.ok) {
          setPlayerIndex(created.value.artistSeatIndex);
          setPhase('handoff');
        } else setError(created.error.message);
      }}>Start round</button>
      <button type="button" onClick={() => {
        const started = session.startDrawing(players[playerIndex]!.id, playerIndex, phase, score);
        if (started.ok) setPhase('drawing');
        else setError(started.error.message);
      }}>Start drawing</button>
      <button type="button" onClick={() => {
        const finished = session.finishDrawing(players[playerIndex]!.id, playerIndex, phase, score);
        if (finished.ok) setPhase('draw-review');
        else setError(finished.error.message);
      }}>Finish drawing</button>
      <button type="button" onClick={() => {
        const result = session.resolveResult(true, playerIndex, phase, score);
        if (result.ok) setPhase('result');
        else setError(result.error.message);
      }}>Guessed</button>
      <button type="button" onClick={session.reset}>Reset round</button>
    </div>
  );
}

describe('useDrawSession', () => {
  it('selects a different artist after a round reset', () => {
    render(<Harness sessionId="draw-no-repeat" />);
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    expect(screen.getByTestId('artist').textContent).toBe('0');
    fireEvent.click(screen.getByRole('button', { name: 'Reset round' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    expect(screen.getByTestId('artist').textContent).toBe('1');
  });

  it('runs the artist drawing, review and scoring flow exactly once', () => {
    const onAward = vi.fn();
    render(<Harness onAward={onAward} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start drawing' }));
    expect(screen.getByTestId('phase').textContent).toBe('drawing');

    fireEvent.click(screen.getByRole('button', { name: 'Finish drawing' }));
    expect(screen.getByTestId('phase').textContent).toBe('draw-review');

    fireEvent.click(screen.getByRole('button', { name: 'Guessed' }));
    expect(screen.getByTestId('phase').textContent).toBe('result');
    expect(screen.getByTestId('score').textContent).toBe('1');
    expect(onAward).toHaveBeenCalledWith('A', 1, 'draw');

    fireEvent.click(screen.getByRole('button', { name: 'Guessed' }));
    expect(screen.getByTestId('error').textContent).toMatch(/already been submitted/i);
    expect(onAward).toHaveBeenCalledTimes(1);
  });

  it('restores a legacy drawing checkpoint with its original artist before finishing', () => {
    const sessionId = 'draw-legacy-restore';
    const prefix = 'fable.v1.session-state.' + sessionId + '.';
    localStorage.setItem(prefix + 'standard.last-draw-artist-index', JSON.stringify({
      schema: 1,
      value: 1,
    }));

    render(<Harness sessionId={sessionId} initialPhase="drawing" initialPlayerIndex={1} />);
    fireEvent.click(screen.getByRole('button', { name: 'Finish drawing' }));
    expect(screen.getByTestId('phase').textContent).toBe('draw-review');
    fireEvent.click(screen.getByRole('button', { name: 'Guessed' }));
    expect(screen.getByTestId('score').textContent).toBe('1');
    expect(screen.getByTestId('error').textContent).toBe('');
  });
});
