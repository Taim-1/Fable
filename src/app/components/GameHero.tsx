import type { CSSProperties, JSX } from 'react';
import type { GameId } from '@/domain/types';
import { GameArt } from '@/app/components/GameArt';
type Variant = 'setup' | 'session';
interface Props {
  readonly gameId: GameId;
  readonly accent: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly description?: string;
  readonly variant: Variant;
}
/** One cinematic, photo-led game cover shared by setup and all round screens. */
export function GameHero({ gameId, accent, eyebrow, title, description, variant }: Props): JSX.Element {
  const style = { '--game-accent': accent } as CSSProperties;
  return (
    <section className={`fable-game-hero fable-game-hero--${variant}`} style={style} aria-labelledby={`fable-game-title-${gameId}`}>
      <GameArt gameId={gameId} priority sizes={variant === 'setup' ? 'min(320px, 100vw)' : '100vw'} />
      <span className="fable-game-hero-shade" aria-hidden="true" />
      <div className="fable-game-hero-copy">
        <span className="eyebrow">{eyebrow}</span>
        <h1 id={`fable-game-title-${gameId}`}>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
    </section>
  );
}
