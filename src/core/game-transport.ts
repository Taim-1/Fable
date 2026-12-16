import type { EngineResult, Seat } from './game-engine';

export interface GameTransport<TAction, TViewer, TView> {
  /** Return only the projection intended for this viewer. */
  getView(viewer: TViewer): TView;
  /** Submit an action on behalf of a known seat. */
  dispatch(seatId: string, action: TAction, now: number): EngineResult<void>;
  /** Subscribe to revision changes, never to raw engine state. */
  subscribe(listener: (revision: number) => void): () => void;
  /** Read a seat descriptor without exposing game state. */
  getSeat(seatId: string): Seat | undefined;
  readonly revision: number;
}
