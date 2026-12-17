interface OutsideDiscussionPanelProps {
  readonly eyebrow: string;
  readonly heading: string;
  readonly description: string;
  readonly voteLabel: string;
  readonly onStartVoting: () => void;
}

interface OutsiderGuessPanelProps {
  readonly eyebrow: string;
  readonly playerName?: string;
  readonly prompt: string;
  readonly value: string;
  readonly placeholder: string;
  readonly submitLabel: string;
  readonly onChange: (value: string) => void;
  readonly onSubmit: () => void;
}

export function OutsideDiscussionPanel({
  eyebrow,
  heading,
  description,
  voteLabel,
  onStartVoting,
}: OutsideDiscussionPanelProps): JSX.Element {
  return (
    <div className="session-card">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{heading}</h2>
      <p>{description}</p>
      <button className="primary-button" onClick={onStartVoting}>
        {voteLabel} <span>↗</span>
      </button>
    </div>
  );
}

export function OutsiderGuessPanel({
  eyebrow,
  playerName,
  prompt,
  value,
  placeholder,
  submitLabel,
  onChange,
  onSubmit,
}: OutsiderGuessPanelProps): JSX.Element {
  return (
    <div className="session-card">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{playerName}</h2>
      <p>{prompt}</p>
      <input
        className="session-input"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
      />
      <button className="primary-button" disabled={!value.trim()} onClick={onSubmit}>
        {submitLabel} <span>↗</span>
      </button>
    </div>
  );
}
