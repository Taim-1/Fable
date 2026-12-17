import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMostLikelySession } from '@/app/session/useMostLikelySession';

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
  sessionId = 'most-likely-hook-test',
  initialVotes = [],
  onAward = vi.fn(),
}: {
  readonly sessionId?: string;
  readonly initialVotes?: readonly number[];
  readonly onAward?: (playerName: string, points: number, gameId: 'most-likely') => void;
}): JSX.Element {
  const [votes, setVotes] = useState<readonly number[]>(initialVotes);
  const [voteIndex, setVoteIndex] = useState(0);
  const [targetIndex, setTargetIndex] = useState(1);
  const [phase, setPhase] = useState('loading');
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [score, setScore] = useState(0);
  const session = useMostLikelySession({
    sessionId,
    players,
    language: 'en',
    chooseLabel: 'Choose a player',
    tieLabel: 'It is a tie',
    onError: setError,
    onResult: setResult,
    onPhase: setPhase,
    onVotesChange: setVotes,
    onVoteIndexChange: setVoteIndex,
    onClearVoteChoice: () => setTargetIndex(1),
    onScore: setScore,
    onAward,
  });

  return (
    <div>
      <output data-testid="phase">{phase}</output>
      <output data-testid="votes">{votes.join(',')}</output>
      <output data-testid="vote-index">{voteIndex}</output>
      <output data-testid="score">{score}</output>
      <output data-testid="result">{result}</output>
      <output data-testid="error">{error}</output>
      <input
        aria-label="Vote target"
        type="number"
        value={targetIndex}
        onChange={event => setTargetIndex(Number(event.target.value))}
      />
      <button type="button" onClick={session.initialize}>Start</button>
      <button type="button" onClick={() => { session.releasePending(); setPhase('vote'); }}>Continue</button>
      <button type="button" onClick={() => session.submitVote(targetIndex, votes)}>Cast vote</button>
    </div>
  );
}

describe('useMostLikelySession', () => {
  it('preserves sequential ballots, self-voting, winner score and awards', () => {
    const onAward = vi.fn();
    render(<Harness onAward={onAward} />);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByTestId('phase').textContent).toBe('vote-handoff');

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cast vote' }));
    expect(screen.getByTestId('votes').textContent).toBe('1');
    expect(screen.getByTestId('vote-index').textContent).toBe('1');
    expect(screen.getByTestId('phase').textContent).toBe('vote-handoff');

    fireEvent.click(screen.getByRole('button', { name: 'Cast vote' }));
    expect(screen.getByTestId('votes').textContent).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cast vote' }));
    expect(screen.getByTestId('votes').textContent).toBe('1,1');
    expect(screen.getByTestId('vote-index').textContent).toBe('2');

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cast vote' }));
    expect(screen.getByTestId('phase').textContent).toBe('result');
    expect(screen.getByTestId('score').textContent).toBe('3');
    expect(screen.getByTestId('result').textContent).toBe('B got the most votes');
    expect(onAward).toHaveBeenCalledWith('B', 3, 'most-likely');
    expect(screen.getByTestId('error').textContent).toBe('');
  });

  it('preserves a tie without awarding an arbitrary winner', () => {
    const onAward = vi.fn();
    render(<Harness onAward={onAward} />);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Vote target' }), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cast vote' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Vote target' }), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cast vote' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Vote target' }), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cast vote' }));

    expect(screen.getByTestId('phase').textContent).toBe('result');
    expect(screen.getByTestId('score').textContent).toBe('0');
    expect(screen.getByTestId('result').textContent).toBe('It is a tie');
    expect(onAward).not.toHaveBeenCalled();
  });

  it('restores legacy accepted ballots before accepting the next voter', () => {
    const onAward = vi.fn();
    render(<Harness sessionId="most-likely-legacy" initialVotes={[1, 1]} onAward={onAward} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cast vote' }));

    expect(screen.getByTestId('phase').textContent).toBe('result');
    expect(screen.getByTestId('votes').textContent).toBe('1,1,1');
    expect(screen.getByTestId('score').textContent).toBe('3');
    expect(onAward).toHaveBeenCalledWith('B', 3, 'most-likely');
  });
});
