import type { Player } from '@/domain/types';

interface VoteHandoffPanelProps {
  readonly stepLabel: string;
  readonly passLabel: string;
  readonly voterName: string;
  readonly privateLabel: string;
  readonly continueLabel: string;
  readonly onContinue: () => void;
}

interface VoteTargetPanelProps {
  readonly eyebrow: string;
  readonly voterName: string;
  readonly prompt: string;
  readonly players: readonly Player[];
  readonly selectedIndex: number | null;
  readonly disabledIndex?: number;
  readonly submitLabel: string;
  readonly onSelect: (index: number) => void;
  readonly onSubmit: () => void;
}

export function VoteHandoffPanel({
  stepLabel,
  passLabel,
  voterName,
  privateLabel,
  continueLabel,
  onContinue,
}: VoteHandoffPanelProps): JSX.Element {
  return (
    <div className="session-card handoff-card">
      <span className="step-label">{stepLabel}</span>
      <p>{passLabel}</p>
      <strong className="handoff-player">{voterName}</strong>
      <small>{privateLabel}</small>
      <button className="primary-button" onClick={onContinue}>
        {continueLabel} <span>↗</span>
      </button>
    </div>
  );
}

export function VoteTargetPanel({
  eyebrow,
  voterName,
  prompt,
  players,
  selectedIndex,
  disabledIndex,
  submitLabel,
  onSelect,
  onSubmit,
}: VoteTargetPanelProps): JSX.Element {
  return (
    <div className="session-card">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{voterName}</h2>
      <p>{prompt}</p>
      <div className="choice-list">
        {players.map((person, index) => (
          <button
            key={person.id}
            className={selectedIndex === index ? 'choice selected' : 'choice'}
            disabled={disabledIndex === index}
            onClick={() => onSelect(index)}
          >
            <span>{person.name}</span>
            <i>{selectedIndex === index ? '✓' : ''}</i>
          </button>
        ))}
      </div>
      <button className="primary-button" disabled={selectedIndex === null} onClick={onSubmit}>
        {submitLabel} <span>↗</span>
      </button>
    </div>
  );
}
