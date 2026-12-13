import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAMES } from '@/domain/catalog';
import { FABLE_THEME } from '@/domain/themes';
import { messages } from '@/i18n/messages';
import { HomeScreen } from '@/app/screens/HomeScreen';

afterEach(cleanup);

describe('FABLE home reference and catalogue behavior', () => {
  it('uses the bundled night photograph and shows four games per page', () => {
    const { container } = render(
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

    expect(container.querySelector('.home-v3-world')?.getAttribute('src')).toBe('/brand/nightverse-world.webp');
    expect(container.querySelectorAll('.home-v3-game-card')).toHaveLength(4);
    const cardImages = Array.from(container.querySelectorAll<HTMLImageElement>('.home-v3-game-card img'));
    expect(cardImages.map(image => image.getAttribute('loading'))).toEqual(['eager', 'eager', 'lazy', 'lazy']);
    expect(cardImages.every(image => image.getAttribute('decoding') === 'async')).toBe(true);
    expect(container.textContent).toContain('Mafia');
    expect(container.textContent).toContain('Trust no one. Everyone has a secret.');
    expect(container.textContent).toContain('Ask. Guess. Discover the outsider.');
    expect(container.textContent).not.toContain('Charades');
  });

  it('switches to the other four games without an exit-wait phase', () => {
    const { container } = render(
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

    const nextPage = container.querySelectorAll<HTMLButtonElement>('.home-v3-pagination button')[1];
    expect(nextPage).toBeTruthy();
    fireEvent.click(nextPage);

    expect(container.querySelectorAll('.home-v3-game-card')).toHaveLength(4);
    expect(container.textContent).toContain('Charades');
    expect(container.textContent).toContain('Draw & Guess');
    expect(container.textContent).not.toContain('Mafia');
  });
});
