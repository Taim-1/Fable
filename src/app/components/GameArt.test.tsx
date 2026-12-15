import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GAMES } from '@/domain/catalog';
import { GameArt } from '@/app/components/GameArt';
import { Brand } from '@/app/components/Brand';

afterEach(cleanup);

describe('FABLE game photography and brand assets', () => {
  it('maps every game to its own locally bundled photographic cover', () => {
    const { container } = render(<>{GAMES.map(game => <GameArt key={game.id} gameId={game.id} />)}</>);
    const images = Array.from(container.querySelectorAll('img'));
    expect(images).toHaveLength(8);
    expect(images.map(image => image.getAttribute('src'))).toEqual(GAMES.map(game => `/games/photos/${game.id}.webp`));
    expect(images.map(image => image.getAttribute('srcset'))).toEqual(GAMES.map(game => `/games/photos/${game.id}-640.webp 640w, /games/photos/${game.id}.webp 1600w`));
    expect(images.every(image => image.getAttribute('sizes') === '(max-width: 760px) 50vw, (max-width: 1050px) 50vw, 25vw')).toBe(true);
    expect(images.every(image => image.getAttribute('loading') === 'lazy')).toBe(true);
    expect(images.every(image => image.getAttribute('decoding') === 'async')).toBe(true);
    expect(images.every(image => image.getAttribute('fetchpriority') === 'auto')).toBe(true);

    const credits = JSON.parse(readFileSync('public/games/photos/credits.json', 'utf8')) as {
      photos: readonly { originalFile?: string; appFile: string; alt: string; displayVariant?: { format: string }; }[];
    };
    const gamePhotos = credits.photos.filter(photo => photo.originalFile?.includes('/games/'));
    expect(gamePhotos).toHaveLength(8);
    expect(gamePhotos.map(photo => photo.appFile)).toEqual(GAMES.map(game => `public/games/photos/${game.id}.webp`));
    expect(gamePhotos.every(photo => photo.displayVariant?.format === 'WebP' && photo.alt.length > 12)).toBe(true);
  });

  it('selects high-priority loading for a chosen game setup cover', () => {
    const { container } = render(<GameArt gameId="mafia" priority sizes="min(320px, 100vw)" />);
    const image = container.querySelector('img');
    expect(image?.getAttribute('loading')).toBe('eager');
    expect(image?.getAttribute('fetchpriority')).toBe('high');
    expect(image?.getAttribute('sizes')).toBe('min(320px, 100vw)');
  });

  it('renders the FABLE brand mark and wordmark', () => {
    const { container } = render(<Brand compact />);
    expect(container.querySelector('.brand-mark')?.getAttribute('src')).toBe('/brand/fable-brand-symbol.svg');
    expect(container.querySelector('.brand-wordmark')?.textContent).toBe('FABLE');
    expect(container.querySelector('.brand-lockup--refresh')?.getAttribute('aria-label')).toBe('FABLE');
  });
});
