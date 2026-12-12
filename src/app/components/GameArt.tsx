import type { JSX } from 'react';
import type { GameId } from '@/domain/types';

interface Props {
  readonly gameId: GameId;
  readonly className?: string;
  readonly priority?: boolean;
}

/**
 * Each approved game uses a locally bundled, licensed photograph.
 * The same source image is reused in catalogue, setup and live-session views.
 */
export function GameArt({ gameId, className = '', priority = false }: Props): JSX.Element {
  return (
    <span
      className={['game-art', `game-art--${gameId}`, className].filter(Boolean).join(' ')}
      aria-hidden="true"
    >
      <img
        src={`/games/photos/${gameId}.jpg`}
        alt=""
        width={1200}
        height={1500}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        draggable={false}
      />
    </span>
  );
}
