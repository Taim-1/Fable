import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GAMES } from '@/domain/catalog';
import { GameArt } from '@/app/components/GameArt';
import { Brand } from '@/app/components/Brand';

afterEach(cleanup);

describe('FABLE artwork and brand assets', () => {
  it('maps every approved game to a large bundled illustration', () => {
    const { container } = render(
      <>
        {GAMES.map(game => <GameArt key={game.id} gameId={game.id} />)}
      </>,
    );

    const images = Array.from(container.querySelectorAll('img'));
    expect(images).toHaveLength(8);
    expect(images.map(image => image.getAttribute('src'))).toEqual(
      GAMES.map(game => `/games/${game.id}.svg`),
    );
    expect(images.every(image => image.getAttribute('width') === '640')).toBe(true);
    expect(images.every(image => image.getAttribute('height') === '420')).toBe(true);
  });

  it('uses the new abstract mark and custom wordmark instead of the former F mark', () => {
    const { container } = render(<Brand compact />);
    const mark = container.querySelector('.brand-mark');
    const wordmark = container.querySelector('.brand-wordmark');

    expect(mark?.getAttribute('src')).toBe('/brand/fable-mark.svg');
    expect(wordmark?.getAttribute('src')).toBe('/brand/fable-wordmark.svg');
    expect(wordmark?.getAttribute('alt')).toBe('FABLE');
  });
});
