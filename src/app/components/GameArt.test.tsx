import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GAMES } from '@/domain/catalog';
import { GameArt } from '@/app/components/GameArt';
import { Brand } from '@/app/components/Brand';

afterEach(cleanup);

describe('FABLE game artwork and brand assets', () => {
  it('maps every game to its own bundled illustrated cover', () => {
    const { container } = render(<>{GAMES.map(game => <GameArt key={game.id} gameId={game.id} />)}</>);
    const images = Array.from(container.querySelectorAll('img'));
    expect(images).toHaveLength(8);
    expect(images.map(image => image.getAttribute('src'))).toEqual(GAMES.map(game => `/games/artwork/${game.id}.svg`));
    expect(images.every(image => image.getAttribute('loading') === 'lazy')).toBe(true);
    expect(images.every(image => image.getAttribute('decoding') === 'async')).toBe(true);
    expect(images.every(image => image.getAttribute('fetchpriority') === 'auto')).toBe(true);
    expect(images.every(image => image.getAttribute('width') === '640' && image.getAttribute('height') === '960')).toBe(true);

    const credits = JSON.parse(readFileSync('public/games/photos/credits.json', 'utf8')) as {
      photos: readonly { gameId?: string; appFile: string; alt: string; format?: string }[];
    };
    const gameCovers = credits.photos.filter(photo => photo.gameId);
    expect(gameCovers.map(photo => photo.gameId)).toEqual(GAMES.map(game => game.id));
    expect(gameCovers.every(photo => photo.appFile.endsWith('.svg') && photo.format === 'SVG' && photo.alt.length > 20)).toBe(true);
  });

  it('selects high-priority loading for a chosen game setup cover', () => {
    const { container } = render(<GameArt gameId="mafia" priority />);
    const image = container.querySelector('img');
    expect(image?.getAttribute('loading')).toBe('eager');
    expect(image?.getAttribute('fetchpriority')).toBe('high');
  });

  it('renders the FABLE brand mark and wordmark', () => {
    const { container } = render(<Brand compact />);
    expect(container.querySelector('.brand-mark')?.getAttribute('src')).toBe('/brand/fable-brand-symbol.svg');
    expect(container.querySelector('.brand-wordmark')?.textContent).toBe('FABLE');
    expect(container.querySelector('.brand-lockup--refresh')?.getAttribute('aria-label')).toBe('FABLE');
  });
});
