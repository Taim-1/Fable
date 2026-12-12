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
    expect(screen.getByText(/يملك كل قنّاص رصاصة واحدة طوال المباراة/)).toBeTruthy();
    expect(screen.getByText(/إذا تلقى القائد الجيد تصويتاً ضده/)).toBeTruthy();
    expect(screen.getByText(/إذا خرج شيخ المافيا من اللعبة/)).toBeTruthy();
    expect(screen.getByText(/إذا خرج الولد الطيب/)).toBeTruthy();
    expect(screen.getByText(/في النهار يصوّت المواطنون والقائد الجيد فقط/)).toBeTruthy();
    expect(screen.getByText(/يمكن أن يكون الهدف من المافيا أو أن يكون عضو التسكيت نفسه/)).toBeTruthy();
  });
});
