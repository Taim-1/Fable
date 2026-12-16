import type { JSX } from 'react';
import type { GameId } from '@/domain/types';

interface Props {
  readonly gameId: GameId;
  readonly className?: string;
  readonly priority?: boolean;
  readonly sizes?: string;
}

/** Locally bundled, game-specific photographic cover with a small responsive source for phones. */
export function GameArt({
  gameId,
  className = '',
  priority = false,
  sizes = '(max-width: 760px) 50vw, (max-width: 1050px) 50vw, 25vw',
}: Props): JSX.Element {
  return (
    <span className={['game-art', `game-art--${gameId}`, className].filter(Boolean).join(' ')} aria-hidden="true">
      <img
        src={`/games/photos/${gameId}.webp`}
        srcSet={`/games/photos/${gameId}-640.webp 640w, /games/photos/${gameId}.webp 1600w`}
        sizes={sizes}
        width={1600}
        height={960}
        alt=""
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        {...{ fetchpriority: priority ? 'high' : 'auto' }}
        draggable={false}
      />
    </span>
  );
}
