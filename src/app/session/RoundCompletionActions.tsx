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
    <section className="round-completion" aria-label={copy.result}>
      <div className="round-completion-heading">
        <span className="round-completion-kicker">FABLE · {copy.result}</span>
        <p>{copy.scoreCarriesOver}</p>
      </div>
      <div className="round-completion-actions" role="group" aria-label={copy.result}>
        <button type="button" className="round-completion-option round-completion-option--primary" onClick={onNewRound}>
          <span className="round-completion-option-icon" aria-hidden="true">↻</span>
          <span className="round-completion-option-copy">
            <strong>{copy.newRound}</strong>
            <small>{copy.newRoundHint}</small>
          </span>
          <span className="round-completion-option-arrow" aria-hidden="true">↗</span>
        </button>
        <button type="button" className="round-completion-option round-completion-option--secondary" onClick={onContinue}>
          <span className="round-completion-option-icon" aria-hidden="true">＋</span>
          <span className="round-completion-option-copy">
            <strong>{copy.continuePlaying}</strong>
            <small>{copy.continueHint}</small>
          </span>
          <span className="round-completion-option-arrow" aria-hidden="true">↗</span>
        </button>
      </div>
    </section>
  );
}
