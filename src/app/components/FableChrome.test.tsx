import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { GAMES } from '@/domain/catalog';
import { FableTopBar } from '@/app/components/FableTopBar';
import { GameHero } from '@/app/components/GameHero';

afterEach(cleanup);

describe('FABLE shared visual system', () => {
  it('uses the FABLE lockup and a working back control in shared navigation', () => {
    const onBack = vi.fn();
    const { container, getByRole } = render(<FableTopBar backLabel="Back to games" onBack={onBack} meta="03" />);
    expect(container.querySelector('.brand-lockup')?.getAttribute('aria-label')).toBe('FABLE');
    expect(getByRole('button', { name: 'Back to games' })).toBeTruthy();
    expect(container.querySelector('.fable-topbar-meta')?.textContent).toBe('03');
    expect(container.querySelector('.fable-topbar-back svg')?.getAttribute('aria-hidden')).toBe('true');
    fireEvent.click(getByRole('button', { name: 'Back to games' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('uses each game’s own bundled photo in the common cinematic hero', () => {
    for (const game of GAMES) {
      const { container, unmount } = render(<GameHero gameId={game.id} accent={game.accent} eyebrow="FABLE ORIGINAL GAME" title={game.name.en} variant="session" />);
      const hero = container.querySelector('.fable-game-hero');
      const image = hero?.querySelector('img');
      expect(hero?.classList.contains('fable-game-hero--session')).toBe(true);
      expect(image?.getAttribute('src')).toBe(`/games/photos/${game.id}.webp`);
      expect(image?.getAttribute('loading')).toBe('eager');
      unmount();
    }
  });
});
