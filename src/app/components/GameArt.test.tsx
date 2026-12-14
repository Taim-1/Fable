import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GAMES } from '@/domain/catalog';
import { GameArt } from '@/app/components/GameArt';
import { Brand } from '@/app/components/Brand';

afterEach(cleanup);

describe('FABLE photography and brand assets', () => {
  it('maps every approved game to a bundled real photographic cover', () => {
    const { container } = render(
      <>
        {GAMES.map(game => <GameArt key={game.id} gameId={game.id} />)}
      </>,
    );

    const images = Array.from(container.querySelectorAll('img'));
    expect(images).toHaveLength(8);
    expect(images.map(image => image.getAttribute('src'))).toEqual(
      GAMES.map(game => `/games/photos/${game.id}.webp`),
    );
    expect(images.every(image => image.getAttribute('loading') === 'lazy')).toBe(true);
    expect(images.every(image => image.getAttribute('decoding') === 'async')).toBe(true);
    expect(images.map(image => image.getAttribute('srcset'))).toEqual(
      GAMES.map(game => `/games/photos/${game.id}-640.webp 640w, /games/photos/${game.id}.webp 1600w`),
    );
  });

  it('selects high-priority loading and a caller-provided responsive slot size', () => {
    const { container } = render(<GameArt gameId="mafia" priority sizes="320px" />);
    const image = container.querySelector('img');
    expect(image?.getAttribute('loading')).toBe('eager');
    expect(image?.getAttribute('fetchpriority')).toBe('high');
    expect(image?.getAttribute('sizes')).toBe('320px');
  });

  it('renders the FABLE purple mark and spaced live-text wordmark', () => {
    const { container } = render(<Brand compact />);
    const mark = container.querySelector('.brand-mark');
    const wordmark = container.querySelector('.brand-wordmark');
    const lockup = container.querySelector('.brand-lockup--refresh');

    expect(mark?.getAttribute('src')).toBe('/brand/fable-brand-symbol.svg');
    expect(container.querySelectorAll('.brand-mark')).toHaveLength(1);
    expect(wordmark?.tagName).toBe('SPAN');
    expect(wordmark?.textContent).toBe('FABLE');
    expect(wordmark?.getAttribute('aria-hidden')).toBe('true');
    expect(lockup?.getAttribute('aria-label')).toBe('FABLE');
  });
});
