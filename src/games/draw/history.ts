/** Bound full-canvas undo snapshots to protect memory on lower-end mobile devices. */
export const DRAWING_HISTORY_LIMIT = 8;

export function appendDrawingHistory<T>(history: T[], snapshot: T): void {
  history.push(snapshot);
  if (history.length > DRAWING_HISTORY_LIMIT) history.shift();
}
