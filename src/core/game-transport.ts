import type { EngineResult, Seat } from "./game-engine";
import type { GameViewer } from "./seat";

/**
 * A transport presents one viewer-scoped endpoint. A LAN implementation keeps
 * the host state on the host and caches only the projection for this endpoint.
 */
export interface GameTransport<TAction, TViewer extends GameViewer, TView> {
  /** Return a projection only when the viewer belongs to this endpoint. */
  getView(viewer: TViewer): EngineResult<TView>;
  /** Submit a seat-scoped intent; never accept a client-authored state snapshot. */
  dispatch(seatId: string, action: TAction, now: number): EngineResult<void>;
  /** Subscribe to accepted revision changes, never to raw engine state. */
  subscribe(listener: (revision: number) => void): () => void;
  /** Read an assigned seat descriptor without exposing game state. */
  getSeat(seatId: string): Seat | undefined;
  readonly revision: number;
}
