import type { ComponentType } from 'react';
import type { Language } from '@/domain/types';

interface DrawingBoardProps {
  readonly language: Language;
  readonly onSnapshot: (image: string) => void;
}

interface DrawDrawingPanelProps {
  readonly eyebrow: string;
  readonly playerName: string;
  readonly title: string;
  readonly hint: string;
  readonly language: Language;
  readonly DrawingBoard?: ComponentType<DrawingBoardProps>;
  readonly onSnapshot: (image: string) => void;
  readonly finishLabel: string;
  readonly onFinish: () => void;
}

interface DrawReviewPanelProps {
  readonly eyebrow: string;
  readonly heading: string;
  readonly title: string;
  readonly drawingData: string | null;
  readonly imageAlt: string;
  readonly noLabel: string;
  readonly yesLabel: string;
  readonly onComplete: (guessed: boolean) => void;
}

export function DrawDrawingPanel({
  eyebrow,
  playerName,
  title,
  hint,
  language,
  DrawingBoard,
  onSnapshot,
  finishLabel,
  onFinish,
}: DrawDrawingPanelProps): JSX.Element {
  return (
    <div className="session-card drawing-card">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{playerName}</h2>
      <p>{title}</p>
      <p className="drawing-hint">{hint}</p>
      {DrawingBoard ? <DrawingBoard language={language} onSnapshot={onSnapshot} /> : null}
      <button className="primary-button" onClick={onFinish}>
        {finishLabel} <span>↗</span>
      </button>
    </div>
  );
}

export function DrawReviewPanel({
  eyebrow,
  heading,
  title,
  drawingData,
  imageAlt,
  noLabel,
  yesLabel,
  onComplete,
}: DrawReviewPanelProps): JSX.Element {
  return (
    <div className="session-card">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{heading}</h2>
      <p>{title}</p>
      {drawingData && <img className="drawing-preview" src={drawingData} alt={imageAlt} />}
      <div className="button-row">
        <button className="secondary-button" onClick={() => onComplete(false)}>{noLabel}</button>
        <button className="primary-button" onClick={() => onComplete(true)}>{yesLabel}</button>
      </div>
    </div>
  );
}
