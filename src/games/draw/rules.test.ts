import { describe, expect, it } from 'vitest';
import { scoreDrawing, selectDrawingPlayer } from './rules';

describe('Draw & Guess scoring',()=>{
  it('awards one point when the drawing is guessed',()=>{
    expect(scoreDrawing(true)).toEqual({guessed:true,points:1});
  });
  it('awards no points when the drawing is not guessed',()=>{
    expect(scoreDrawing(false)).toEqual({guessed:false,points:0});
  });
  it('chooses a valid artist and avoids the previous artist when possible',()=>{
    expect(selectDrawingPlayer(4,null,()=>0)).toBe(0);
    expect(selectDrawingPlayer(4,0,()=>0)).toBe(1);
    expect(selectDrawingPlayer(4,0,()=>0.999999)).toBe(3);
  });
  it('rejects an empty player list',()=>{
    expect(()=>selectDrawingPlayer(0,null)).toThrow(RangeError);
  });
});


describe('drawing history memory bound', () => {
  it('keeps only the newest eight full-canvas snapshots', async () => {
    const { appendDrawingHistory, DRAWING_HISTORY_LIMIT } = await import('./rules');
    const history: number[] = [];
    for (let snapshot = 1; snapshot <= 12; snapshot += 1) {
      appendDrawingHistory(history, snapshot);
    }
    expect(DRAWING_HISTORY_LIMIT).toBe(8);
    expect(history).toEqual([5, 6, 7, 8, 9, 10, 11, 12]);
  });
});
