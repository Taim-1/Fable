import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { GameSession } from '@/app/session/GameSession';
import { GAME_BY_ID } from '@/domain/catalog';
import { messages } from '@/i18n/messages';
import { getContentBank } from '@/data/content';
import { validateNextWord } from '@/games/word-chain/rules';
import type { Player } from '@/domain/types';

const players: readonly Player[] = [
  { id: 'player-1', name: 'Sam' },
  { id: 'player-2', name: 'Alex' },
];

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('GameSession submission safety', () => {
  it('awards a Word Chain answer only once when the submit event fires twice in one render', async () => {
    const bank = getContentBank('word-chain', 'en');
    const pair = bank.flatMap((start, startIndex) =>
      bank.filter(candidate =>
        validateNextWord(candidate.value.title.en, start.value.title.en, [start.value.title.en], 'en') === 'valid',
      ).map(candidate => ({ start, startIndex, next: candidate.value.title.en })),
    )[0];
    expect(pair).toBeTruthy();
    const randomValue = ((pair?.startIndex ?? 0) + 0.5) / bank.length;
    vi.spyOn(Math, 'random').mockReturnValue(randomValue);
    const onAward = vi.fn();

    const { container } = render(
      <GameSession
        game={GAME_BY_ID['word-chain']}
        players={players}
        language="en"
        onExit={vi.fn()}
        onAward={onAward}
        tournament={[]}
        onResetTournament={() => true}
      />,
    );

    const startButton = await screen.findByRole('button', { name: /Start game/ });
    fireEvent.click(startButton);
    await screen.findByRole('heading', { name: 'Last word' });

    // Resolve the deterministic starting word from the real localized bank.
    const startingWord = pair?.start.value.title.en;
    const nextWord = pair?.next;
    expect(startingWord).toBeTruthy();
    expect(nextWord).toBeTruthy();
    expect(container.querySelector('.prompt-panel')?.textContent).toBe(startingWord);
    const answer = screen.getByPlaceholderText(messages.en.answer);
    fireEvent.change(answer, { target: { value: nextWord } });
    const submit = screen.getByRole('button', { name: new RegExp(messages.en.submit) });

    act(() => {
      fireEvent.click(submit);
      fireEvent.click(submit);
    });

    await waitFor(() => {
      expect(onAward).toHaveBeenCalledTimes(1);
    });
    expect(onAward).toHaveBeenCalledWith('Sam', 1, 'word-chain');
    await screen.findByText(nextWord!);
  });
});
