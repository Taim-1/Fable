import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StandardResultPanel } from '@/app/session/StandardResultPanel';

afterEach(cleanup);

describe('StandardResultPanel', () => {
  it('renders result details, optional drawing, score and a bounded tournament preview', () => {
    const tournament = Array.from({ length: 7 }, (_, index) => ({
      playerName: 'Player '+(index+1),
      total: 30-index,
      byGame: {},
    }));
    render(
      <StandardResultPanel
        language="en"
        eyebrow="Result · Round 3 · FABLE"
        heading="The outsider was caught"
        subtitle="Secret topic: pizza"
        drawingPreview="data:image/png;base64,AAAA"
        drawingAlt="Drawing"
        scoreLabel="Score"
        scoreValue={8}
        tournament={tournament}
        onRepeatGame={vi.fn()}
        onChangeGame={vi.fn()}
        onRestartNight={vi.fn()}
      />,
    );

    expect(screen.getByText('The outsider was caught')).toBeTruthy();
    expect(screen.getByText('Secret topic: pizza')).toBeTruthy();
    expect(screen.getByText('8')).toBeTruthy();
    expect(screen.getByAltText('Drawing').getAttribute('src')).toBe('data:image/png;base64,AAAA');
    expect(screen.getByText(/5\. Player 5/)).toBeTruthy();
    expect(screen.queryByText(/6\. Player 6/)).toBeNull();
  });

  it('keeps repeat/change/fresh-night actions attached to their existing callbacks', () => {
    const onRepeatGame = vi.fn();
    const onChangeGame = vi.fn();
    const onRestartNight = vi.fn();
    render(
      <StandardResultPanel
        language="en"
        eyebrow="Result · Round 1 · FABLE"
        heading="Done"
        drawingPreview={null}
        drawingAlt="Drawing"
        scoreLabel="Score"
        scoreValue={0}
        tournament={[]}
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
