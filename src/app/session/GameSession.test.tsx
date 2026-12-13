import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Suspense, type ReactNode } from 'react';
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

const threePlayers: readonly Player[] = [
  ...players,
  { id: 'player-3', name: 'Taylor' },
];

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderSession(element: ReactNode) {
  return render(<Suspense fallback={<div role="status">Loading game</div>}>{element}</Suspense>);
}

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

    const { container } = renderSession(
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
    // A formatting mistake must be retryable and must not consume the turn.
    fireEvent.change(answer, { target: { value: nextWord + ' extra' } });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(messages.en.submit) }));
    expect(await screen.findByText(messages.en.oneWordOnly)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Last word' })).toBeTruthy();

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


  it('allows each player to vote for themselves in Most Likely To', async () => {
    const onAward = vi.fn();
    renderSession(
      <GameSession
        game={GAME_BY_ID['most-likely']}
        players={threePlayers}
        language="en"
        onExit={vi.fn()}
        onAward={onAward}
        tournament={[]}
        onResetTournament={() => true}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Start game/ }));

    const continueToVote = async () => {
      fireEvent.click(await screen.findByRole('button', { name: new RegExp(messages.en.continue) }));
    };
    const submitVote = async (targetName: string) => {
      await continueToVote();
      const target = await screen.findByRole('button', { name: targetName });
      expect((target as HTMLButtonElement).disabled).toBe(false);
      fireEvent.click(target);
      fireEvent.click(screen.getByRole('button', { name: new RegExp(messages.en.submit) }));
    };

    // Sam's self-vote must be accepted; Alex and Taylor also vote for Sam.
    await submitVote('Sam');
    await submitVote('Sam');
    await submitVote('Sam');

    await waitFor(() => {
      expect(onAward).toHaveBeenCalledWith('Sam', 3, 'most-likely');
    });
  });
});
