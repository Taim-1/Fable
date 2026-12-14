import type { JSX } from 'react';
import type { GameId } from '@/domain/types';

interface Props {
  readonly gameId: GameId;
  readonly className?: string;
  readonly priority?: boolean;
  readonly sizes?: string;
}

/** Local WebP display copy; untouched full-resolution JPEG master stays archived outside public/. */
export function GameArt({ gameId, className = '', priority = false, sizes = '100vw' }: Props): JSX.Element {
  return (
    <span
      className={['game-art', `game-art--${gameId}`, className].filter(Boolean).join(' ')}
      aria-hidden="true"
    >
      <img
        src={`/games/photos/${gameId}.webp`}
        srcSet={`/games/photos/${gameId}-640.webp 640w, /games/photos/${gameId}.webp 1600w`}
        sizes={sizes}
        alt=""
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        draggable={false}
      />
    </span>
  );
}
