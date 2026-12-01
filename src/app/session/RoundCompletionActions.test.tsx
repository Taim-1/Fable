import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RoundCompletionActions } from './RoundCompletionActions';

afterEach(cleanup);

describe('RoundCompletionActions', () => {
  it('keeps the first view simple and expands the two score-preserving paths', () => {
    const onRepeatGame = vi.fn();
    const onChangeGame = vi.fn();
    const onRestartNight = vi.fn();
    render(
      <RoundCompletionActions
        language="ar"
        onRepeatGame={onRepeatGame}
        onChangeGame={onChangeGame}
        onRestartNight={onRestartNight}
      />,
    );

    expect(screen.getAllByRole('button')).toHaveLength(2);
    const continueButton = screen.getByRole('button', { name: /أكملوا مع النقاط/ });
    expect(continueButton).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(continueButton);

    expect(screen.getByRole('button', { name: /أعيدوا اللعبة نفسها/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /اختاروا لعبة أخرى/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /أعيدوا اللعبة نفسها/ }));
    fireEvent.click(screen.getByRole('button', { name: /اختاروا لعبة أخرى/ }));

    expect(onRepeatGame).toHaveBeenCalledTimes(1);
    expect(onChangeGame).toHaveBeenCalledTimes(1);
    expect(onRestartNight).not.toHaveBeenCalled();
  });

  it('keeps fresh-night reset as a distinct explicit action', () => {
    const onRestartNight = vi.fn();
    render(
      <RoundCompletionActions
        language="en"
        onRepeatGame={vi.fn()}
        onChangeGame={vi.fn()}
        onRestartNight={onRestartNight}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Start a fresh game night/ }));
    expect(onRestartNight).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['en', 'Continue with score', 'Start a fresh game night'],
    ['fr', 'Continuer avec les scores', 'Nouvelle soirée'],
    ['es', 'Continuar con la puntuación', 'Empezar una noche nueva'],
  ] as const)('localizes completion actions for %s', (language, continueLabel, freshLabel) => {
    render(
      <RoundCompletionActions
        language={language}
        onRepeatGame={vi.fn()}
        onChangeGame={vi.fn()}
        onRestartNight={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: new RegExp(continueLabel) })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: new RegExp(freshLabel) })).toBeInTheDocument();
  });
});
