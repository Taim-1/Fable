import type { Language } from '@/domain/types';
import { messages } from '@/i18n/messages';

interface Props {
  readonly language: Language;
  readonly onNewRound: () => void;
  readonly onContinue: () => void;
}

export function RoundCompletionActions({ language, onNewRound, onContinue }: Props): JSX.Element {
  const copy = messages[language];

  return (
    <div className="round-completion">
      <div className="round-completion-actions" role="group" aria-label={copy.result}>
        <button type="button" className="primary-button" onClick={onNewRound}>
          <span aria-hidden="true">↻</span>
          <span>{copy.newRound}</span>
        </button>
        <button type="button" className="secondary-button" onClick={onContinue}>
          <span>{copy.continuePlaying}</span>
          <span aria-hidden="true">↗</span>
        </button>
      </div>
      <p className="round-score-retention">
        <span aria-hidden="true">✦</span>
        {copy.scoreCarriesOver}
      </p>
    </div>
  );
}
