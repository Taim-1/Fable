import { useState } from 'react';
import type { Language } from '@/domain/types';
import { messages } from '@/i18n/messages';

interface Props {
  readonly language: Language;
  readonly onRepeatGame: () => void;
  readonly onChangeGame: () => void;
  readonly onRestartNight: () => void;
}

export function RoundCompletionActions({ language, onRepeatGame, onChangeGame, onRestartNight }: Props): JSX.Element {
  const copy = messages[language];
  const [continueOpen, setContinueOpen] = useState(false);

  return (
    <section className="round-completion" aria-label={copy.result}>
      <div className="round-completion-heading">
        <span className="round-completion-kicker">FABLE · {copy.result}</span>
        <p>{copy.scoreCarriesOver}</p>
      </div>
      <div className="round-completion-actions" role="group" aria-label={copy.result}>
        <button
          type="button"
          className="round-completion-option round-completion-option--primary"
          aria-expanded={continueOpen}
          onClick={() => setContinueOpen(value => !value)}
        >
          <span className="round-completion-option-icon" aria-hidden="true">↻</span>
          <span className="round-completion-option-copy">
            <strong>{copy.continueWithScore}</strong>
            <small>{copy.continueWithScoreHint}</small>
          </span>
          <span className="round-completion-option-arrow" aria-hidden="true">{continueOpen ? '⌃' : '⌄'}</span>
        </button>
        <button
          type="button"
          className="round-completion-option round-completion-option--fresh"
          onClick={onRestartNight}
        >
          <span className="round-completion-option-icon" aria-hidden="true">⟲</span>
          <span className="round-completion-option-copy">
            <strong>{copy.startFresh}</strong>
            <small>{copy.startFreshHint}</small>
          </span>
          <span className="round-completion-option-arrow" aria-hidden="true">↗</span>
        </button>
      </div>
      {continueOpen && (
        <div className="round-completion-choices" role="group" aria-label={copy.continueWithScore}>
          <button type="button" className="round-completion-choice" onClick={onRepeatGame}>
            <strong>{copy.repeatCurrentGame}</strong>
            <small>{copy.newRoundHint}</small>
          </button>
          <button type="button" className="round-completion-choice" onClick={onChangeGame}>
            <strong>{copy.chooseAnotherGame}</strong>
            <small>{copy.continueHint}</small>
          </button>
        </div>
      )}
    </section>
  );
}
