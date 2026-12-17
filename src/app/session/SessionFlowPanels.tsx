interface SessionIntroPanelProps {
  readonly eyebrow: string;
  readonly gameName: string;
  readonly description: string;
  readonly note: string;
  readonly statusClassName?: string;
  readonly statusMessage?: string;
  readonly startLabel: string;
  readonly onStart: () => void;
}

interface SessionHandoffPanelProps {
  readonly stepLabel: string;
  readonly passLabel: string;
  readonly playerName: string;
  readonly privateLabel: string;
  readonly revealLabel: string;
  readonly onReveal: () => void;
}

interface PrivateRevealConfirmPanelProps {
  readonly gameName: string;
  readonly playerName: string;
  readonly description: string;
  readonly revealActionLabel: string;
  readonly onConfirm: () => void;
}

interface PrivateRevealPanelProps {
  readonly eyebrow: string;
  readonly playerName: string;
  readonly privateValue: string;
  readonly privateLabel: string;
  readonly autoHideHint: string;
  readonly continueLabel: string;
  readonly onContinue: () => void;
}

export function SessionIntroPanel({
  eyebrow,
  gameName,
  description,
  note,
  statusClassName,
  statusMessage,
  startLabel,
  onStart,
}: SessionIntroPanelProps): JSX.Element {
  return (
    <div className="session-card session-intro">
      <span className="session-emblem">✦</span>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{gameName}</h2>
      <p>{description}</p>
      <div className="session-note">{note}</div>
      {statusMessage !== undefined && (
        <div className={statusClassName} role="status">{statusMessage}</div>
      )}
      <button className="primary-button" onClick={onStart}>
        {startLabel} <span>↗</span>
      </button>
    </div>
  );
}

export function SessionHandoffPanel({
  stepLabel,
  passLabel,
  playerName,
  privateLabel,
  revealLabel,
  onReveal,
}: SessionHandoffPanelProps): JSX.Element {
  return (
    <div className="session-card handoff-card">
      <span className="step-label">{stepLabel}</span>
      <p>{passLabel}</p>
      <strong className="handoff-player">{playerName}</strong>
      <small>{privateLabel}</small>
      <button className="primary-button" onClick={onReveal}>
        {revealLabel} <span>↗</span>
      </button>
    </div>
  );
}

export function PrivateRevealConfirmPanel({
  gameName,
  playerName,
  description,
  revealActionLabel,
  onConfirm,
}: PrivateRevealConfirmPanelProps): JSX.Element {
  return (
    <div className="session-card private-confirm-card">
      <span className="session-emblem">✦</span>
      <span className="eyebrow">{gameName} · {playerName}</span>
      <h2>{playerName}</h2>
      <p>{description}</p>
      <button type="button" className="primary-button" onClick={onConfirm}>
        {revealActionLabel}
      </button>
    </div>
  );
}

export function PrivateRevealPanel({
  eyebrow,
  playerName,
  privateValue,
  privateLabel,
  autoHideHint,
  continueLabel,
  onContinue,
}: PrivateRevealPanelProps): JSX.Element {
  return (
    <div className="session-card private-card">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{playerName}</h2>
      <div className="private-content">{privateValue}</div>
      <p>{privateLabel}</p>
      <small className="private-card-auto-hide">{autoHideHint}</small>
      <button className="primary-button" onClick={onContinue}>
        {continueLabel} <span>↗</span>
      </button>
    </div>
  );
}
