import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GAMES } from '@/domain/catalog';
import { GameArt } from '@/app/components/GameArt';
import { Brand } from '@/app/components/Brand';

afterEach(cleanup);

describe('NightVerse artwork and brand assets', () => {
  it('maps every approved game to a bundled real photographic cover', () => {
    const { container } = render(
      <>
        {GAMES.map(game => <GameArt key={game.id} gameId={game.id} />)}
      </>,
    );

    const images = Array.from(container.querySelectorAll('img'));
    expect(images).toHaveLength(8);
    expect(images.map(image => image.getAttribute('src'))).toEqual(
      GAMES.map(game => `/games/photos/${game.id}.jpg`),
    );
    expect(images.every(image => image.getAttribute('width') === '1200')).toBe(true);
    expect(images.every(image => image.getAttribute('height') === '1500')).toBe(true);
  });

  it('renders the NightVerse mark and spaced live-text wordmark', () => {
    const { container } = render(<Brand compact />);
    const mark = container.querySelector('.brand-mark');
    const wordmark = container.querySelector('.brand-wordmark');
    const lockup = container.querySelector('.brand-lockup--refresh');

    expect(mark?.getAttribute('src')).toBe('/brand/nightverse-mark.svg');
    expect(container.querySelectorAll('.brand-mark')).toHaveLength(1);
    expect(wordmark?.tagName).toBe('SPAN');
    expect(wordmark?.textContent).toBe('NIGHTVERSE');
    expect(wordmark?.getAttribute('aria-hidden')).toBe('true');
    expect(lockup?.getAttribute('aria-label')).toBe('NIGHTVERSE');
  });
});
