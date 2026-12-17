import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Suspense } from 'react';
import { GameSession } from '@/app/session/GameSession';
import { GAME_BY_ID } from '@/domain/catalog';
import { messages } from '@/i18n/messages';
import { normalizeChainWord } from '@/games/word-chain/rules';
import type { GameId, Player } from '@/domain/types';

const copy = messages.en;
const makePlayers = (count: number): readonly Player[] =>
  Array.from({ length: count }, (_, index) => ({
    id: 'player-' + (index + 1),
    name: ['Sam', 'Alex', 'Taylor', 'Jordan', 'Casey'][index] ?? 'Player ' + (index + 1),
  }));

function renderSession(gameId: GameId, players = makePlayers(GAME_BY_ID[gameId].minPlayers)) {
  return render(
    <Suspense fallback={<div role="status">Loading game</div>}>
      <GameSession
        sessionId={'flow-' + gameId}
        game={GAME_BY_ID[gameId]}
        players={players}
        language="en"
        onExit={vi.fn()}
        onAward={vi.fn()}
        tournament={[]}
        onResetTournament={() => true}
      />
    </Suspense>,
  );
}

function escapePattern(value: string): string {
  return value.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/[{}]/g, '\\$&');
}

async function clickButton(name: string | RegExp): Promise<void> {
  const pattern = typeof name === 'string' ? new RegExp('^' + escapePattern(name)) : name;
  fireEvent.click(await screen.findByRole('button', { name: pattern }));
}

async function clickNextOrContinue(): Promise<void> {
  await clickButton(new RegExp('^(' + escapePattern(copy.next) + '|' + escapePattern(copy.continue) + ')'));
}

async function revealStandardPlayer(): Promise<void> {
  await clickButton(copy.reveal);
  await clickButton(copy.revealConfirmAction);
  await clickNextOrContinue();
}

async function startTimedTurn(): Promise<void> {
  await revealStandardPlayer();
  await clickButton(copy.correct);
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('FABLE game flows — start to a round result', () => {
  it('completes Outside the Story through category, private handoffs, voting, and result', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const players = makePlayers(3);
    renderSession('outside', players);

    await clickButton(/^Food/);
    await clickButton(copy.start);
    for (let index = 0; index < players.length; index += 1) await revealStandardPlayer();

    await clickButton(copy.vote);
    for (let index = 0; index < players.length; index += 1) {
      await clickNextOrContinue();
      const voter = screen.getByRole('heading', { level: 2 }).textContent?.trim();
      const target = voter === 'Sam' ? 'Alex' : 'Sam';
      await clickButton(new RegExp('^' + escapePattern(target) + '$'));
      await clickButton(copy.submit);
    }

    expect(await screen.findByRole('button', { name: /Continue with score/ })).toBeTruthy();
    await waitFor(() => {
      const raw = localStorage.getItem('fable.v1.session-state.flow-outside.standard.outside-engine-state');
      expect(raw).not.toBeNull();
      const checkpoint = JSON.parse(raw ?? 'null') as {
        readonly value?: {
          readonly phase?: string;
          readonly voteOutcome?: { readonly kind?: string };
          readonly score?: number;
        };
      };
      expect(checkpoint.value).toMatchObject({
        phase: 'ended',
        voteOutcome: { kind: 'escaped' },
        score: 2,
      });
    });
  });

  it('completes Who Am I through all private handoffs, group questions, and a final guess', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const players = makePlayers(3);
    renderSession('who', players);

    await clickButton(copy.start);
    for (let index = 0; index < players.length - 1; index += 1) await revealStandardPlayer();

    for (let question = 0; question < 5; question += 1) {
      fireEvent.change(screen.getByPlaceholderText(copy.askQuestion), {
        target: { value: 'Is it something familiar?' },
      });
      await clickButton(copy.submit);
      await clickButton(copy.yes);
      await clickButton(copy.continue);
    }

    fireEvent.change(screen.getByPlaceholderText(copy.answer), {
      target: { value: 'definitely-not-the-answer' },
    });
    await clickButton(copy.submit);
    expect(await screen.findByRole('button', { name: /Continue with score/ })).toBeTruthy();
    await waitFor(() => {
      const raw = localStorage.getItem('fable.v1.session-state.flow-who.standard.who-engine-state');
      expect(raw).not.toBeNull();
      const checkpoint = JSON.parse(raw ?? 'null') as {
        readonly value?: {
          readonly phase?: string;
          readonly questionCount?: number;
          readonly score?: number;
          readonly lastGuessResult?: { readonly correct?: boolean; readonly points?: number };
        };
      };
      expect(checkpoint.value).toMatchObject({
        phase: 'ended',
        questionCount: 5,
        score: 0,
        lastGuessResult: { correct: false, points: 0 },
      });
    });
  });

  it.each([
    { gameId: 'word' as const, players: 4 },
    { gameId: 'charades' as const, players: 3 },
  ])('completes the timed $gameId flow for every player and reaches round actions', async ({ gameId, players: count }) => {
    renderSession(gameId, makePlayers(count));
    await clickButton(copy.start);

    for (let player = 0; player < count; player += 1) {
      await startTimedTurn();
      if (player < count - 1) await clickButton(copy.next);
    }

    expect(await screen.findByRole('button', { name: /Continue with score/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Start a fresh game night/ })).toBeTruthy();
  });

  it('routes Guess the Word team scoring and turn progression through the engine', async () => {
    const players = makePlayers(4);
    const { container } = renderSession('word', players);
    await clickButton(copy.start);

    await revealStandardPlayer();
    await clickButton(copy.correct);
    await waitFor(() => {
      const raw = localStorage.getItem(
        'fable.v1.session-state.flow-word.standard.word-engine-state',
      );
      expect(raw).not.toBeNull();
      const checkpoint = JSON.parse(raw ?? 'null') as {
        readonly value?: {
          readonly phase?: string;
          readonly currentSeatIndex?: number;
          readonly teamScores?: readonly number[];
          readonly lastTurnResult?: { readonly outcome?: string; readonly teamIndex?: number; readonly points?: number };
        };
      };
      expect(checkpoint.value).toMatchObject({
        phase: 'turn-result',
        currentSeatIndex: 0,
        teamScores: [1, 0],
        lastTurnResult: { outcome: 'correct', teamIndex: 0, points: 1 },
      });
    });

    await clickButton(copy.next);
    await waitFor(() => {
      expect(container.querySelector('.handoff-player')?.textContent).toBe(players[1]!.name);
    });
    await revealStandardPlayer();
    await clickButton(copy.skip);
    await waitFor(() => {
      const raw = localStorage.getItem(
        'fable.v1.session-state.flow-word.standard.word-engine-state',
      );
      const checkpoint = JSON.parse(raw ?? 'null') as {
        readonly value?: {
          readonly phase?: string;
          readonly currentSeatIndex?: number;
          readonly teamScores?: readonly number[];
          readonly lastTurnResult?: { readonly outcome?: string; readonly teamIndex?: number; readonly points?: number };
        };
      };
      expect(checkpoint.value).toMatchObject({
        phase: 'turn-result',
        currentSeatIndex: 1,
        teamScores: [1, 0],
        lastTurnResult: { outcome: 'incorrect', teamIndex: 1, points: 0 },
      });
    });
  });

  it('routes Charades scoring and next-player progression through the engine', async () => {
    const players = makePlayers(3);
    const { container } = renderSession('charades', players);
    await clickButton(copy.start);

    await revealStandardPlayer();
    await clickButton(copy.correct);
    await waitFor(() => {
      const raw = localStorage.getItem(
        'fable.v1.session-state.flow-charades.standard.charades-engine-state',
      );
      expect(raw).not.toBeNull();
      const checkpoint = JSON.parse(raw ?? 'null') as {
        readonly value?: {
          readonly phase?: string;
          readonly currentSeatIndex?: number;
          readonly score?: number;
          readonly streaks?: Readonly<Record<string, number>>;
          readonly lastTurnResult?: { readonly outcome?: string; readonly points?: number };
        };
      };
      expect(checkpoint.value).toMatchObject({
        phase: 'turn-result',
        currentSeatIndex: 0,
        score: 1,
        streaks: { 'player-1': 1 },
        lastTurnResult: { outcome: 'correct', points: 1 },
      });
    });

    await clickButton(copy.next);
    await waitFor(() => {
      expect(container.querySelector('.handoff-player')?.textContent).toBe(players[1]!.name);
    });
    await revealStandardPlayer();
    await clickButton(copy.skip);
    await waitFor(() => {
      const raw = localStorage.getItem(
        'fable.v1.session-state.flow-charades.standard.charades-engine-state',
      );
      const checkpoint = JSON.parse(raw ?? 'null') as {
        readonly value?: { readonly currentSeatIndex?: number; readonly score?: number; readonly streaks?: Readonly<Record<string, number>>; };
      };
      expect(checkpoint.value).toMatchObject({
        currentSeatIndex: 1,
        score: 1,
        streaks: { 'player-1': 1, 'player-2': 0 },
      });
    });
  });

  it('routes Most Likely votes through the engine, preserves self-voting, and persists the result', async () => {
    const players = makePlayers(3);
    renderSession('most-likely', players);
    await clickButton(copy.start);

    for (let index = 0; index < players.length; index += 1) {
      await clickButton(copy.continue);
      await clickButton(/^Sam$/);
      await clickButton(copy.submit);
    }

    expect(await screen.findByRole('button', { name: /Continue with score/ })).toBeTruthy();
    await waitFor(() => {
      const raw = localStorage.getItem(
        'fable.v1.session-state.flow-most-likely.standard.most-likely-engine-state',
      );
      expect(raw).not.toBeNull();
      const checkpoint = JSON.parse(raw ?? 'null') as {
        readonly value?: {
          readonly phase?: string;
          readonly votes?: readonly string[];
          readonly winnerSeatIds?: readonly string[];
          readonly votesForWinner?: number;
        };
      };
      expect(checkpoint.value).toMatchObject({
        phase: 'ended',
        votes: ['player-1', 'player-1', 'player-1'],
        winnerSeatIds: ['player-1'],
        votesForWinner: 3,
      });
    });

    await clickButton(copy.continueWithScore);
    expect(await screen.findByRole('button', { name: new RegExp('^' + escapePattern(copy.repeatCurrentGame)) })).toBeTruthy();
  });

  it('routes a valid Word Chain turn through the engine and persists the next seat', async () => {
    const players = makePlayers(2);
    const { container } = renderSession('word-chain', players);
    await clickButton(copy.start);

    const prompt = container.querySelector('.prompt-panel');
    const openingWord = prompt?.textContent?.trim() ?? '';
    const normalizedWord = normalizeChainWord(openingWord, 'en');
    const wordLetters = Array.from(normalizedWord);
    const lastLetter = wordLetters[wordLetters.length - 1] ?? 'a';
    const candidate = lastLetter + 'orbit';

    fireEvent.change(screen.getByPlaceholderText(copy.answer), {
      target: { value: candidate },
    });
    await clickButton(copy.submit);

    await waitFor(() => {
      expect(container.querySelector('.session-card .eyebrow')?.textContent).toContain(players[1]!.name);
      expect(container.querySelector('.prompt-panel')?.textContent).toBe(candidate);
    });

    await waitFor(() => {
      const raw = localStorage.getItem(
        'fable.v1.session-state.flow-word-chain.standard.word-chain-engine-state',
      );
      expect(raw).not.toBeNull();
      const checkpoint = JSON.parse(raw ?? 'null') as {
        readonly value?: { readonly currentSeatIndex?: number; readonly words?: readonly string[] };
      };
      expect(checkpoint.value?.currentSeatIndex).toBe(1);
      expect(checkpoint.value?.words).toEqual([openingWord, candidate]);
    });
  });

  it('completes Word Chain and exposes the round result and continuation actions', async () => {
    renderSession('word-chain', makePlayers(2));
    await clickButton(copy.start);

    const prompt = screen.getByText((_text, element) => element?.classList.contains('prompt-panel') ?? false);
    const normalizedWord = normalizeChainWord(prompt.textContent?.trim() ?? '', 'en');
    const wordLetters = Array.from(normalizedWord);
    const lastLetter = wordLetters[wordLetters.length - 1] ?? 'a';
    const wrongLetter = ['a', 'b', 'c'].find(letter => letter !== lastLetter) ?? 'd';

    fireEvent.change(screen.getByPlaceholderText(copy.answer), { target: { value: wrongLetter } });
    await clickButton(copy.submit);
    expect(await screen.findByRole('button', { name: /Continue with score/ })).toBeTruthy();
  });

  it('completes Draw & Guess from a private prompt through drawing review and result', async () => {
    renderSession('draw', makePlayers(3));
    await clickButton(copy.start);
    await revealStandardPlayer();
    await clickButton(copy.finish);
    await clickButton(copy.yes);
    expect(await screen.findByRole('button', { name: /Continue with score/ })).toBeTruthy();
    await waitFor(() => {
      const raw = localStorage.getItem('fable.v1.session-state.flow-draw.standard.draw-engine-state');
      expect(raw).not.toBeNull();
      const checkpoint = JSON.parse(raw ?? 'null') as {
        readonly value?: {
          readonly phase?: string;
          readonly score?: number;
          readonly lastResult?: { readonly guessed?: boolean; readonly points?: number };
        };
      };
      expect(checkpoint.value).toMatchObject({
        phase: 'ended',
        score: 1,
        lastResult: { guessed: true, points: 1 },
      });
    });
  });

  it('completes a Mafia match through night actions, town vote, and a winning result', async () => {
    const { container } = renderSession('mafia', makePlayers(5));

    // Remove optional roles so this flow can exercise the complete round with a simple role set.
    fireEvent.click(await screen.findByText('External moderator · Moderator screen'));
    await clickButton(/^Decrease Doctors/);
    await clickButton(/^Decrease Detectives/);
    await clickButton(copy.start);
    await clickButton(copy.continue);
    await clickButton(copy.continue);

    const firstNightTarget = container.querySelector<HTMLButtonElement>('.mafia-session .choice-list button');
    expect(firstNightTarget).toBeTruthy();
    fireEvent.click(firstNightTarget!);
    await clickButton(copy.submit);
    await clickButton(copy.continue);
    await clickButton(copy.vote);
    let firstVoter = '';
    for (let vote = 0; vote < 3; vote += 1) {
      await clickButton(copy.continue);
      const voter = screen.getByRole('heading', { level: 2 }).textContent?.trim() ?? '';
      if (vote === 0) firstVoter = voter;
      expect(voter).toBeTruthy();
      if (voter === firstVoter) {
        const alternative = container.querySelector<HTMLButtonElement>('.mafia-session .choice-list button');
        expect(alternative).toBeTruthy();
        fireEvent.click(alternative!);
      } else {
        await clickButton(new RegExp('^' + escapePattern(firstVoter) + '$'));
      }
      await clickButton(copy.submit);
    }

    // Return the device to the external moderator before revealing the ballot result.
    await clickButton(copy.continue);
    await clickButton(copy.night);
    await clickButton(copy.continue);

    const secondNightTarget = container.querySelector<HTMLButtonElement>('.mafia-session .choice-list button');
    expect(secondNightTarget).toBeTruthy();
    fireEvent.click(secondNightTarget!);
    await clickButton(copy.submit);

    expect(await screen.findByRole('button', { name: /Continue with score/ })).toBeTruthy();
    expect(screen.getAllByRole('heading', { name: copy.mafia }).length).toBeGreaterThan(0);
  });

  it('migrates a saved legacy Mafia result into the engine and clears the legacy phase when replaying', async () => {
    const prefix = 'fable.v1.session-state.flow-mafia.mafia.';
    const save = (key: string, value: unknown) => localStorage.setItem(prefix + key, JSON.stringify({ schema: 1, value }));
    save('phase', 'result');
    save('role-seed', 187654321);
    save('winner', 'town');
    save('award-claimed', true);

    renderSession('mafia', makePlayers(5));
    expect(await screen.findByRole('button', { name: /Continue with score/ })).toBeTruthy();
    await clickButton(copy.continueWithScore);
    await clickButton(copy.repeatCurrentGame);

    expect(await screen.findByRole('button', { name: /^Start game/ })).toBeTruthy();
    await waitFor(() => {
      const legacyPhase = JSON.parse(localStorage.getItem(prefix + 'phase') ?? 'null') as { value?: string } | null;
      const engineCheckpoint = JSON.parse(localStorage.getItem(prefix + 'engine-state') ?? 'null') as { value?: unknown } | null;
      expect(legacyPhase?.value).toBe('intro');
      expect(engineCheckpoint?.value).toBeNull();
    });
  });

  it('keeps Good Leader reveal and individual ballots private while applying the three-vote weight', async () => {
    const players = makePlayers(5);
    const { container } = renderSession('mafia', players);
    fireEvent.click(await screen.findByText('External moderator · Moderator screen'));
    await clickButton(/^Decrease Doctors/);
    await clickButton(/^Decrease Detectives/);
    await clickButton(/^Increase Good Leaders/);
    await clickButton(copy.start);
    await clickButton(copy.continue);
    await clickButton(copy.continue);
    const rosterRows = () => Array.from(container.querySelectorAll<HTMLElement>('.moderator-roster .moderator-player'));
    const nameForRole = (role: string) => {
      const row = rosterRows().find(item => item.querySelector('small')?.textContent?.trim() === role);
      const name = row?.querySelector('strong')?.textContent?.trim();
      expect(name).toBeTruthy();
      return name!;
    };
    const leaderName = nameForRole('Good Leader');
    const mafiaBossName = nameForRole('Mafia Boss');
    const citizenToEliminate = nameForRole('Citizen');
    await clickButton(new RegExp('^' + escapePattern(citizenToEliminate) + '$'));
    await clickButton(copy.submit);
    await clickButton(copy.continue);
    const remainingCitizens = rosterRows().filter(row => row.querySelector('small')?.textContent?.trim() === 'Citizen' && !row.classList.contains('is-out')).map(row => row.querySelector('strong')?.textContent?.trim() ?? '').filter(Boolean);
    expect(remainingCitizens).toHaveLength(2);
    const weightedTarget = remainingCitizens[0]!;

    await clickButton(copy.vote);
    expect(container.querySelector('.moderator-console')).toBeNull();
    for (let ballot = 0; ballot < 3; ballot += 1) {
      await clickButton(copy.continue);
      expect(container.querySelector('.moderator-console')).toBeNull();
      expect(container.querySelector('.session-card .eyebrow')?.textContent?.trim()).toBe(copy.vote);
      const voterName = screen.getByRole('heading', { level: 2 }).textContent?.trim() ?? '';
      if (voterName === leaderName) {
        const yes = await screen.findByRole('button', { name: /Yes, I announced it aloud/ });
        expect(screen.getByRole('button', { name: /No, I did not announce it/ })).toBeTruthy();
        fireEvent.click(yes);
        expect(yes.className).toContain('selected');
        await clickButton(new RegExp('^' + escapePattern(weightedTarget) + '$'));
      } else {
        expect(screen.queryByRole('button', { name: /Yes, I announced it aloud/ })).toBeNull();
        await clickButton(new RegExp('^' + escapePattern(mafiaBossName) + '$'));
      }
      await clickButton(copy.submit);
    }
    expect(await screen.findByRole('heading', { level: 2, name: 'Voting is complete. Return the phone to the external moderator to review the result.' })).toBeTruthy();
    expect(container.querySelector('.moderator-console')).toBeNull();
    await clickButton(copy.continue);
    expect(await screen.findByRole('heading', { level: 2, name: weightedTarget + ' · ' + copy.eliminated + ' · Citizen' })).toBeTruthy();
    expect(container.querySelector('.moderator-console')).toBeTruthy();
    const moderatorLog = container.querySelector('.moderator-action-log')?.textContent ?? '';
    expect(moderatorLog).not.toContain('Day votes');
    expect(moderatorLog).not.toContain(leaderName);
    expect(moderatorLog).not.toContain(mafiaBossName);
    expect(moderatorLog).not.toContain('→');
  });

  it('keeps visible game controls discoverable as named buttons', async () => {
    renderSession('word-chain', makePlayers(2));
    const start = await screen.findByRole('button', { name: /^Start game/ });
    expect(start.getAttribute('aria-label') || start.textContent?.trim()).toMatch(/Start game/);
    expect(screen.getAllByRole('heading', { name: GAME_BY_ID['word-chain'].name.en }).length).toBeGreaterThan(0);
  });
});
