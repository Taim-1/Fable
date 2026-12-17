import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TimedPromptPanel, TimedTurnResultPanel } from '@/app/session/TimedSessionPanels';

afterEach(cleanup);

describe('TimedSessionPanels', () => {
  it('shows the active timed prompt and maps skip/correct to explicit results', () => {
    const onResolve = vi.fn();
    render(
      <TimedPromptPanel
        eyebrow="Charades · Player One"
        timer={42}
        timeLabel="seconds"
        prompt="A lighthouse"
        description="Act without speaking."
        skipLabel="Skip"
        correctLabel="Correct"
        onResolve={onResolve}
      />,
    );

    expect(screen.getByText('42')).toBeTruthy();
    expect(screen.getByText('A lighthouse')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    fireEvent.click(screen.getByRole('button', { name: 'Correct' }));
    expect(onResolve).toHaveBeenNthCalledWith(1, false);
    expect(onResolve).toHaveBeenNthCalledWith(2, true);
  });

  it('shows score, optional streak, and the first five tournament ranks', () => {
    const tournament = Array.from({ length: 6 }, (_, index) => ({
      playerName: 'Player '+(index+1),
      total: 20-index,
      byGame: {},
    }));
    render(
      <TimedTurnResultPanel
        language="en"
        eyebrow="Result · Round 2"
        result="Correct"
        prompt="A lighthouse"
        scoreLabel="Score"
        scoreValue="4"
        streakLabel="Streak"
        streakValue="3"
        tournament={tournament}
        isLastPlayer={false}
        nextLabel="Next"
        onNext={vi.fn()}
        onRepeatGame={vi.fn()}
        onChangeGame={vi.fn()}
        onRestartNight={vi.fn()}
      />,
    );

    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText(/5\. Player 5/)).toBeTruthy();
    expect(screen.queryByText(/6\. Player 6/)).toBeNull();
    expect(screen.getByText('Streak')).toBeTruthy();
  });

  it('shows the next-player action before the final player', () => {
    const onNext = vi.fn();
    render(
      <TimedTurnResultPanel
        language="en"
        eyebrow="Result"
        result="Skipped"
        prompt="A lighthouse"
        scoreLabel="Score"
        scoreValue="0"
        tournament={[]}
        isLastPlayer={false}
        nextLabel="Next"
        onNext={onNext}
        onRepeatGame={vi.fn()}
        onChangeGame={vi.fn()}
        onRestartNight={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('shows score-carrying completion choices after the final player', () => {
    const onRepeatGame = vi.fn();
    const onChangeGame = vi.fn();
    const onRestartNight = vi.fn();
    render(
      <TimedTurnResultPanel
        language="en"
        eyebrow="Result"
        result="Correct"
        prompt="A lighthouse"
        scoreLabel="Score"
        scoreValue="5"
        tournament={[]}
        isLastPlayer
        nextLabel="Next"
        onNext={vi.fn()}
        onRepeatGame={onRepeatGame}
        onChangeGame={onChangeGame}
        onRestartNight={onRestartNight}
      />,
    );

    const continueButton = screen.getByText('Continue with score').closest('button');
    expect(continueButton).toBeTruthy();
    fireEvent.click(continueButton!);
    fireEvent.click(screen.getByRole('button', { name: /Repeat this game/ }));
    expect(onRepeatGame).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Choose another game/ }));
    expect(onChangeGame).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Start a fresh game night/ }));
    expect(onRestartNight).toHaveBeenCalledTimes(1);
  });
});
