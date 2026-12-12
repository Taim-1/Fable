import type { JSX } from 'react';

interface BrandProps {
  readonly compact?: boolean;
  readonly className?: string;
}

/** NightVerse lockup used across the FABLE game universe. */
export function Brand({ compact = false, className = '' }: BrandProps): JSX.Element {
  return (
    <div
      className={['brand-lockup', 'brand-lockup--refresh', compact ? 'brand-lockup--compact' : '', className]
        .filter(Boolean)
        .join(' ')}
      role="img"
      aria-label="NIGHTVERSE"
    >
      <img className="brand-mark" src="/brand/nightverse-mark.svg" alt="" draggable={false} />
      <span className="brand-wordmark" aria-hidden="true">NIGHTVERSE</span>
    </div>
  );
}
