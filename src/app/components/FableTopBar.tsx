import type { JSX } from 'react';
import { Brand } from '@/app/components/Brand';
import { Icon } from '@/app/components/Icon';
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
          <Icon name="arrow"/>
        </button>
      </div>
    </header>
  );
}
