import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { GAMES, GAME_BY_ID } from '@/domain/catalog';
import { FABLE_THEME } from '@/domain/themes';
import { messages } from '@/i18n/messages';
import { HomeScreen } from '@/app/screens/HomeScreen';
import { SettingsScreen } from '@/app/screens/SettingsScreen';
import { SetupScreen } from '@/app/screens/SetupScreen';
import type { Player, Preferences } from '@/domain/types';

const players: readonly Player[] = [
  { id: 'p1', name: 'Sam' },
  { id: 'p2', name: 'Alex' },
  { id: 'p3', name: 'Taylor' },
];

const preferences: Preferences = {
  language: 'en',
  orientation: 'portrait',
  performanceMode: 'balanced',
  sound: true,
  haptics: true,
  masterVolume: 0.8,
  musicVolume: 0.24,
  effectsVolume: 0.72,
  reducedMotion: false,
};

afterEach(() => {
  cleanup();
  axe.reset();
});

async function expectNoAxeViolations(element: JSX.Element): Promise<void> {
  const { container, unmount } = render(<main>{element}</main>);
  const results = await axe.run(container, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    },
    // jsdom has no layout engine; contrast is audited in real-browser/device review.
    rules: {
      'color-contrast': { enabled: false },
      'icon-ligature': { enabled: false },
    },
  });
  const violations = results.violations.map(violation => ({
    id: violation.id,
    impact: violation.impact,
    targets: violation.nodes.map(node => node.target.join(' ')),
  }));
  unmount();
  expect(violations).toEqual([]);
}

describe('FABLE screen accessibility', () => {
  it('keeps the home catalogue and navigation accessible', async () => {
    await expectNoAxeViolations(
      <HomeScreen
        games={GAMES}
        language="en"
        copy={messages.en}
        theme={FABLE_THEME}
        onSelect={vi.fn()}
        onSurpriseGame={vi.fn()}
        onPage={vi.fn()}
        tournament={[]}
        onResetTournament={vi.fn()}
        reducedMotion
      />,
    );
  });

  it('keeps settings controls named and correctly exposed', async () => {
    await expectNoAxeViolations(
      <SettingsScreen
        preferences={preferences}
        copy={messages.en}
        onChange={vi.fn()}
        onBack={vi.fn()}
      />,
    );
  });

  it('keeps the player setup and orientation controls accessible', async () => {
    await expectNoAxeViolations(
      <SetupScreen
        game={GAME_BY_ID.draw}
        players={players}
        language="en"
        copy={messages.en}
        onName={vi.fn()}
        onAdd={vi.fn()}
        onRemove={vi.fn()}
        onMove={vi.fn()}
        onBack={vi.fn()}
        onStart={vi.fn()}
        invalid={false}
      />,
    );
  });
});
