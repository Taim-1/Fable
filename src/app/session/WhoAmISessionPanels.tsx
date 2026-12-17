interface WhoQuestionPanelProps {
  readonly eyebrow: string;
  readonly playerName?: string;
  readonly prompt: string;
  readonly value: string;
  readonly placeholder: string;
  readonly submitLabel: string;
  readonly onChange: (value: string) => void;
  readonly onSubmit: () => void;
}

interface WhoAnswerPanelProps {
  readonly eyebrow: string;
  readonly question: string;
  readonly prompt: string;
  readonly noLabel: string;
  readonly yesLabel: string;
  readonly onAnswer: (yes: boolean) => void;
}

interface WhoResponsePanelProps {
  readonly eyebrow: string;
  readonly question: string;
  readonly responseLabel: string;
  readonly continueLabel: string;
  readonly onContinue: () => void;
}

interface WhoGuessPanelProps {
  readonly eyebrow: string;
  readonly playerName?: string;
  readonly prompt: string;
  readonly value: string;
  readonly placeholder: string;
  readonly submitLabel: string;
  readonly onChange: (value: string) => void;
  readonly onSubmit: () => void;
}

export function WhoQuestionPanel({
  eyebrow,
  playerName,
  prompt,
  value,
  placeholder,
  submitLabel,
  onChange,
  onSubmit,
}: WhoQuestionPanelProps): JSX.Element {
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

export function WhoAnswerPanel({
  eyebrow,
  question,
  prompt,
  noLabel,
  yesLabel,
  onAnswer,
}: WhoAnswerPanelProps): JSX.Element {
  return (
    <div className="session-card">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{question}</h2>
      <p>{prompt}</p>
      <div className="button-row">
        <button className="secondary-button" onClick={() => onAnswer(false)}>{noLabel}</button>
        <button className="primary-button" onClick={() => onAnswer(true)}>{yesLabel}</button>
      </div>
    </div>
  );
}

export function WhoResponsePanel({
  eyebrow,
  question,
  responseLabel,
  continueLabel,
  onContinue,
}: WhoResponsePanelProps): JSX.Element {
  return (
    <div className="session-card">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{question}</h2>
      <div className="private-content">{responseLabel}</div>
      <button className="primary-button" onClick={onContinue}>
        {continueLabel} <span>↗</span>
      </button>
    </div>
  );
}

export function WhoGuessPanel({
  eyebrow,
  playerName,
  prompt,
  value,
  placeholder,
  submitLabel,
  onChange,
  onSubmit,
}: WhoGuessPanelProps): JSX.Element {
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
