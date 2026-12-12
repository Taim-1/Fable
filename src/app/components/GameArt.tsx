import type { JSX } from 'react';
import type { GameId } from '@/domain/types';

interface Props {
  readonly gameId: GameId;
  readonly className?: string;
  readonly priority?: boolean;
}

/** Local WebP display copy; untouched full-resolution JPEG master stays archived outside public/. */
export function GameArt({ gameId, className = '', priority = false }: Props): JSX.Element {
  return (
    <span
      className={['game-art', `game-art--${gameId}`, className].filter(Boolean).join(' ')}
      aria-hidden="true"
    >
      <img
        src={`/games/photos/${gameId}.webp`}
        alt=""
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        draggable={false}
      />
    </span>
  );
}
