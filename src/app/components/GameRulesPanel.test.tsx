import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { GameRulesPanel } from '@/app/components/GameRulesPanel';

afterEach(cleanup);

describe('GameRulesPanel', () => {
  it('starts collapsed and reveals localized rules on demand', () => {
    const { container } = render(<GameRulesPanel gameId="who" language="ar" />);
    const panel = container.querySelector('details');
    expect(panel).not.toBeNull();
    expect(panel?.open).toBe(false);

    fireEvent.click(screen.getByText('قواعد اللعبة'));

    expect(panel?.open).toBe(true);
    expect(screen.getByText('الهدف:')).toBeTruthy();
    expect(screen.getByText(/خمسة أسئلة بالضبط/)).toBeTruthy();
  });

  it('localizes the panel for left-to-right languages', () => {
    render(<GameRulesPanel gameId="word-chain" language="en" />);
    expect(screen.getByText('Game rules')).toBeTruthy();
    fireEvent.click(screen.getByText('Game rules'));
    expect(screen.getByText('How to play')).toBeTruthy();
    expect(screen.getByText(/There is no timer/)).toBeTruthy();
  });

  it('shows the localized Mafia role and voting rules', () => {
    render(<GameRulesPanel gameId="mafia" language="ar" />);
    fireEvent.click(screen.getByText('قواعد اللعبة'));
    expect(screen.getByText(/القنّاص/)).toBeTruthy();
    expect(screen.getByText(/القائد الجيد/)).toBeTruthy();
    expect(screen.getByText(/فريق المدينة فقط/)).toBeTruthy();
  });
});
