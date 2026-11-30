export interface DrawingOutcome { readonly guessed:boolean; readonly points:number }

export function selectDrawingPlayer(playerCount:number,previousIndex:number|null,random:()=>number=Math.random):number {
  if(!Number.isSafeInteger(playerCount)||playerCount<1||playerCount>18)throw new RangeError('Drawing requires between one and eighteen players.');
  const eligible=Array.from({length:playerCount},(_,index)=>index).filter(index=>index!==previousIndex);
  const sample=random();
  const safeSample=Number.isFinite(sample)?Math.max(0,Math.min(.999999999,sample)):0;
  return eligible[Math.floor(safeSample*eligible.length)]??0;
}

export function scoreDrawing(guessed:boolean):DrawingOutcome {
  return {guessed,points:guessed?1:0};
}


/** Bound full-canvas undo snapshots to protect memory on lower-end mobile devices. */
export const DRAWING_HISTORY_LIMIT = 8;

export function appendDrawingHistory<T>(history: T[], snapshot: T): void {
  history.push(snapshot);
  if (history.length > DRAWING_HISTORY_LIMIT) history.shift();
}
