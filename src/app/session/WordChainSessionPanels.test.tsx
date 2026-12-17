import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WordChainPlayPanel, WordChainResultPanel } from '@/app/session/WordChainSessionPanels';

afterEach(cleanup);

describe('WordChainSessionPanels', () => {
  it('shows the latest word, clears errors as the answer changes, and gates submission', () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    const { rerender } = render(
      <WordChainPlayPanel
        eyebrow="Word Chain · Player One"
        lastWordHeading="Last word"
        lastWord="river"
        prompt="Start with the last letter."
        value=""
        error="Try a different word."
        placeholder="Your answer"
        submitLabel="Submit"
        onChange={onChange}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByText('river')).toBeTruthy();
    expect(screen.getByText('Try a different word.')).toBeTruthy();
    expect((screen.getByRole('button', { name: /Submit/ }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByPlaceholderText('Your answer'), { target: { value: 'riverbank' } });
    expect(onChange).toHaveBeenCalledWith('riverbank');

    rerender(
      <WordChainPlayPanel
        eyebrow="Word Chain · Player One"
        lastWordHeading="Last word"
        lastWord="river"
        prompt="Start with the last letter."
        value="riverbank"
        error=""
        placeholder="Your answer"
        submitLabel="Submit"
        onChange={onChange}
        onSubmit={onSubmit}
      />,
    );
    expect((screen.getByRole('button', { name: /Submit/ }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByText('Try a different word.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('renders accepted words in order and keeps score/completion controls intact', () => {
    const tournament = Array.from({ length: 6 }, (_, index) => ({
      playerName: 'Player '+(index+1),
      total: 20-index,
      byGame: {},
    }));
    const onRepeatGame = vi.fn();
    const onChangeGame = vi.fn();
    const onRestartNight = vi.fn();

    render(
      <WordChainResultPanel
        language="en"
        eyebrow="Result · Round 1"
        result="Round complete"
        words={['river', 'road', 'dawn']}
        scoreLabel="Score"
        scoreValue={2}
        tournament={tournament}
        onRepeatGame={onRepeatGame}
        onChangeGame={onChangeGame}
        onRestartNight={onRestartNight}
      />,
    );

    expect(screen.getByText('01')).toBeTruthy();
    expect(screen.getByText('02')).toBeTruthy();
    expect(screen.getByText('03')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText(/5\. Player 5/)).toBeTruthy();
    expect(screen.queryByText(/6\. Player 6/)).toBeNull();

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
