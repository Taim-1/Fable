import type { JSX } from 'react';
import { Brand } from '@/app/components/Brand';
interface Props {
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly meta?: string;
}
/** Shared branded navigation for setup, settings, and every live game. */
export function FableTopBar({ backLabel, onBack, meta }: Props): JSX.Element {
  return (
    <header className="fable-topbar">
      <Brand />
      <div className="fable-topbar-actions">
        {meta ? <span className="fable-topbar-meta" aria-label={meta}>{meta}</span> : null}
        <button type="button" className="fable-topbar-back" onClick={onBack}>
          <span>{backLabel}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12 6l6 6-6 6" /></svg>
        </button>
      </div>
    </header>
  );
}
