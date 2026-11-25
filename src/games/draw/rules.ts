export interface DrawingOutcome { readonly guessed:boolean; readonly points:number }
export function scoreDrawing(guessed:boolean):DrawingOutcome {
  return {guessed,points:guessed?1:0};
}