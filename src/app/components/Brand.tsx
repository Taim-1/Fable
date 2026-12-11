import type { JSX } from 'react';

interface BrandProps {
  readonly compact?: boolean;
  readonly className?: string;
}

/** Separate vector mark and live text wordmark keep the logo crisp at all sizes. */
export function Brand({ compact = false, className = '' }: BrandProps): JSX.Element {
  return (
    <div
      className={['brand-lockup', 'brand-lockup--refresh', compact ? 'brand-lockup--compact' : '', className]
        .filter(Boolean)
        .join(' ')}
      role="img"
      aria-label="FABLE"
    >
      <img className="brand-mark" src="/brand/fable-mark.svg" alt="" draggable={false} />
      <span className="brand-wordmark" aria-hidden="true">FABLE</span>
    </div>
  );
}
