import { describe, expect, it } from 'vitest';
import { scoreDrawing } from './rules';

describe('Draw & Guess scoring',()=>{
  it('awards one point when the drawing is guessed',()=>{
    expect(scoreDrawing(true)).toEqual({guessed:true,points:1});
  });
  it('awards no points when the drawing is not guessed',()=>{
    expect(scoreDrawing(false)).toEqual({guessed:false,points:0});
  });
});
