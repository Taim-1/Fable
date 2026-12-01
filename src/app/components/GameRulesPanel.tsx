import type { GameId, Language } from '@/domain/types';
import { GAME_RULEBOOK } from '@/games/rulebook';
import { messages } from '@/i18n/messages';

interface Props {
  readonly gameId: GameId;
  readonly language: Language;
}

export function GameRulesPanel({ gameId, language }: Props): JSX.Element | null {
  const rules = GAME_RULEBOOK[gameId]?.[language];
  if (!rules) return null;
  const copy = messages[language];

  return (
    <details className="game-rules-panel">
      <summary>{copy.rules}</summary>
      <div className="game-rules-content">
        <p><strong>{copy.goal}:</strong> {rules.goal}</p>
        <div>
          <strong>{copy.howToPlay}</strong>
          <ol>{rules.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
        </div>
        <p><strong>{copy.scoring}:</strong> {rules.scoring}</p>
      </div>
    </details>
  );
}
