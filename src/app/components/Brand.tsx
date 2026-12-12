import type { JSX } from 'react';

interface BrandProps {
  readonly compact?: boolean;
  readonly className?: string;
}

/** The approved FABLE lockup: purple F monogram and spaced FABLE wordmark. */
export function Brand({ compact = false, className = '' }: BrandProps): JSX.Element {
  return (
    <div
      className={['brand-lockup', 'brand-lockup--refresh', compact ? 'brand-lockup--compact' : '', className]
        .filter(Boolean)
        .join(' ')}
      role="img"
      aria-label="FABLE"
    >
      <img className="brand-mark" src="/brand/fable-brand-symbol.svg" alt="" draggable={false} />
      <span className="brand-wordmark" aria-hidden="true">FABLE</span>
    </div>
  );
}
