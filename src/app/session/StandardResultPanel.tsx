import type { Language } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import { RoundCompletionActions } from '@/app/session/RoundCompletionActions';

interface StandardResultPanelProps {
  readonly language: Language;
  readonly eyebrow: string;
  readonly heading: string;
  readonly subtitle?: string;
  readonly drawingPreview: string | null;
  readonly drawingAlt: string;
  readonly scoreLabel: string;
  readonly scoreValue: number;
  readonly tournament: readonly PlayerTournamentScore[];
  readonly onRepeatGame: () => void;
  readonly onChangeGame: () => void;
  readonly onRestartNight: () => void;
}

export function StandardResultPanel({
  language,
  eyebrow,
  heading,
  subtitle,
  drawingPreview,
  drawingAlt,
  scoreLabel,
  scoreValue,
  tournament,
  onRepeatGame,
  onChangeGame,
  onRestartNight,
}: StandardResultPanelProps): JSX.Element {
  return (
    <div className="session-card result-card">
      <span className="result-spark">✦</span>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{heading}</h2>
      {subtitle !== undefined && <p>{subtitle}</p>}
      {drawingPreview && <img className="drawing-preview" src={drawingPreview} alt={drawingAlt} />}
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
