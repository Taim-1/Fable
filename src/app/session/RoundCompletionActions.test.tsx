import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RoundCompletionActions } from './RoundCompletionActions';

afterEach(cleanup);

describe('RoundCompletionActions', () => {
  it('offers exactly a new round and a continue action in Arabic', () => {
    const onNewRound = vi.fn();
    const onContinue = vi.fn();

    render(<RoundCompletionActions language="ar" onNewRound={onNewRound} onContinue={onContinue} />);

    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /جولة جديدة/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /إكمال/ })).toBeTruthy();
    expect(screen.getByText(/سيبقى مجموع نقاطكم محفوظاً/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /جولة جديدة/ }));
    fireEvent.click(screen.getByRole('button', { name: /إكمال/ }));

    expect(onNewRound).toHaveBeenCalledTimes(1);
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['en', 'New round', 'Continue'],
    ['fr', 'Nouvelle manche', 'Continuer'],
    ['es', 'Nueva ronda', 'Continuar'],
  ] as const)('localizes both completion choices for %s', (language, newRound, continueLabel) => {
    render(<RoundCompletionActions language={language} onNewRound={vi.fn()} onContinue={vi.fn()} />);
    expect(screen.getByRole('button', { name: newRound })).toBeTruthy();
    expect(screen.getByRole('button', { name: continueLabel })).toBeTruthy();
  });
});
