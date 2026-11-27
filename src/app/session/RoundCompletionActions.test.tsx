import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RoundCompletionActions } from './RoundCompletionActions';

afterEach(cleanup);

describe('RoundCompletionActions', () => {
  it('offers two primary paths and lets players continue without losing the score', () => {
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
    expect(screen.getByText(/سيبقى مجموع نقاطكم محفوظاً/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /متابعة بنفس النقاط/ }));
    expect(screen.getAllByRole('button')).toHaveLength(4);

    fireEvent.click(screen.getByRole('button', { name: /إعادة اللعبة الحالية/ }));
    fireEvent.click(screen.getByRole('button', { name: /اختيار لعبة أخرى/ }));
    fireEvent.click(screen.getByRole('button', { name: /بدء ليلة لعب جديدة/ }));

    expect(onRepeatGame).toHaveBeenCalledTimes(1);
    expect(onChangeGame).toHaveBeenCalledTimes(1);
    expect(onRestartNight).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['en', 'Continue with score', 'Start a fresh game night'],
    ['fr', 'Continuer avec le score', 'Recommencer la soirée'],
    ['es', 'Continuar con la puntuación', 'Empezar una sesión nueva'],
  ] as const)('localizes the two primary completion choices for %s', (language, continueLabel, freshLabel) => {
    render(
      <RoundCompletionActions
        language={language}
        onRepeatGame={vi.fn()}
        onChangeGame={vi.fn()}
        onRestartNight={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: new RegExp(continueLabel) })).toBeTruthy();
    expect(screen.getByRole('button', { name: new RegExp(freshLabel) })).toBeTruthy();
  });
});
