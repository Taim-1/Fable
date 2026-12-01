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
    expect(screen.getByText('الهدف:')).toBeInTheDocument();
    expect(screen.getByText(/خمسة أسئلة بالضبط/)).toBeInTheDocument();
  });

  it('localizes the panel for left-to-right languages', () => {
    render(<GameRulesPanel gameId="word-chain" language="en" />);
    expect(screen.getByText('Game rules')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Game rules'));
    expect(screen.getByText('How to play')).toBeInTheDocument();
    expect(screen.getByText(/There is no timer/)).toBeInTheDocument();
  });

  it('does not expose a rule panel for Mafia until its agreed role flow is implemented here', () => {
    const { container } = render(<GameRulesPanel gameId="mafia" language="ar" />);
    expect(container.querySelector('.game-rules-panel')).toBeNull();
  });
});
