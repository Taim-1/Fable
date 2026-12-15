import type { JSX } from 'react';
import type { GameId } from '@/domain/types';

interface Props {
  readonly gameId: GameId;
  readonly className?: string;
  readonly priority?: boolean;
}

/** Locally bundled illustrated cover, tailored to the selected FABLE game. */
export function GameArt({ gameId, className = '', priority = false }: Props): JSX.Element {
  return (
    <span className={['game-art', `game-art--${gameId}`, className].filter(Boolean).join(' ')} aria-hidden="true">
      <img
        src={`/games/artwork/${gameId}.svg`}
        width={640}
        height={960}
        alt=""
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchpriority={priority ? 'high' : 'auto'}
        draggable={false}
      />
    </span>
  );
}
