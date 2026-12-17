import type { Language } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import { RoundCompletionActions } from '@/app/session/RoundCompletionActions';

interface WordChainPlayPanelProps {
  readonly eyebrow: string;
  readonly lastWordHeading: string;
  readonly lastWord?: string;
  readonly prompt: string;
  readonly value: string;
  readonly error: string;
  readonly placeholder: string;
  readonly submitLabel: string;
  readonly onChange: (value: string) => void;
  readonly onSubmit: () => void;
}

interface WordChainResultPanelProps {
  readonly language: Language;
  readonly eyebrow: string;
  readonly result: string;
  readonly words: readonly string[];
  readonly scoreLabel: string;
  readonly scoreValue: number;
  readonly tournament: readonly PlayerTournamentScore[];
  readonly onRepeatGame: () => void;
  readonly onChangeGame: () => void;
  readonly onRestartNight: () => void;
}

export function WordChainPlayPanel({
  eyebrow,
  lastWordHeading,
  lastWord,
  prompt,
  value,
  error,
  placeholder,
  submitLabel,
  onChange,
  onSubmit,
}: WordChainPlayPanelProps): JSX.Element {
  return (
    <div className="session-card">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{lastWordHeading}</h2>
      <div className="prompt-panel">{lastWord}</div>
      <p>{prompt}</p>
      <input
        className="session-input"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
      />
      {error && <p className="validation-message">{error}</p>}
      <button className="primary-button" disabled={!value.trim()} onClick={onSubmit}>
        {submitLabel} <span>↗</span>
      </button>
    </div>
  );
}

export function WordChainResultPanel({
  language,
  eyebrow,
  result,
  words,
  scoreLabel,
  scoreValue,
  tournament,
  onRepeatGame,
  onChangeGame,
  onRestartNight,
}: WordChainResultPanelProps): JSX.Element {
  return (
    <div className="session-card result-card">
      <span className="result-spark">✦</span>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{result}</h2>
      <div className="review-list">
        {words.map((item, index) => (
          <div className="review-row accepted" key={index}>
            <span><strong>{String(index + 1).padStart(2, '0')}</strong><small>{item}</small></span>
          </div>
        ))}
      </div>
      <div className="score-strip"><span>{scoreLabel}</span><strong>{scoreValue}</strong></div>
      {tournament.length > 0 && (
        <div className="result-list tournament-result-list">
          {tournament.slice(0, 5).map((entry, index) => (
            <div key={entry.playerName}>
              <span>{index + 1}. {entry.playerName}</span>
              <strong>{entry.total}</strong>
            </div>
          ))}
        </div>
      )}
      <RoundCompletionActions
        language={language}
        onRepeatGame={onRepeatGame}
        onChangeGame={onChangeGame}
        onRestartNight={onRestartNight}
      />
    </div>
  );
}
