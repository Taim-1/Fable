import type { Language } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import { RoundCompletionActions } from '@/app/session/RoundCompletionActions';

interface TimedPromptPanelProps {
  readonly eyebrow: string;
  readonly timer: number;
  readonly timeLabel: string;
  readonly prompt: string;
  readonly description: string;
  readonly skipLabel: string;
  readonly correctLabel: string;
  readonly onResolve: (correct: boolean) => void;
}

interface TimedTurnResultPanelProps {
  readonly language: Language;
  readonly eyebrow: string;
  readonly result: string;
  readonly prompt: string;
  readonly scoreLabel: string;
  readonly scoreValue: string;
  readonly streakLabel?: string;
  readonly streakValue?: string;
  readonly tournament: readonly PlayerTournamentScore[];
  readonly isLastPlayer: boolean;
  readonly nextLabel: string;
  readonly onNext: () => void;
  readonly onRepeatGame: () => void;
  readonly onChangeGame: () => void;
  readonly onRestartNight: () => void;
}

export function TimedPromptPanel({
  eyebrow,
  timer,
  timeLabel,
  prompt,
  description,
  skipLabel,
  correctLabel,
  onResolve,
}: TimedPromptPanelProps): JSX.Element {
  return (
    <div className="session-card timed-card">
      <span className="eyebrow">{eyebrow}</span>
      <div className="timer-dial"><strong>{timer}</strong><small>{timeLabel}</small></div>
      <div className="prompt-panel">{prompt}</div>
      <p>{description}</p>
      <div className="button-row">
        <button className="secondary-button" onClick={() => onResolve(false)}>{skipLabel}</button>
        <button className="primary-button" onClick={() => onResolve(true)}>{correctLabel}</button>
      </div>
    </div>
  );
}

export function TimedTurnResultPanel({
  language,
  eyebrow,
  result,
  prompt,
  scoreLabel,
  scoreValue,
  streakLabel,
  streakValue,
  tournament,
  isLastPlayer,
  nextLabel,
  onNext,
  onRepeatGame,
  onChangeGame,
  onRestartNight,
}: TimedTurnResultPanelProps): JSX.Element {
  return (
    <div className="session-card result-card">
      <span className="result-spark">✦</span>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{result}</h2>
      <p>{prompt}</p>
      <div className="score-strip"><span>{scoreLabel}</span><strong>{scoreValue}</strong></div>
      {streakLabel !== undefined && streakValue !== undefined && (
        <div className="score-strip"><span>{streakLabel}</span><strong>{streakValue}</strong></div>
      )}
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
      {isLastPlayer ? (
        <RoundCompletionActions
          language={language}
          onRepeatGame={onRepeatGame}
          onChangeGame={onChangeGame}
          onRestartNight={onRestartNight}
        />
      ) : (
        <button className="primary-button" onClick={onNext}>
          {nextLabel} <span>↗</span>
        </button>
      )}
    </div>
  );
}
