import { describe, expect, it } from 'vitest';
import { resolveScreenOrientation } from '@/core/orientation';

describe('resolveScreenOrientation', () => {
  it('uses the selected portrait mode on the home screen', () => {
    expect(resolveScreenOrientation('portrait', null)).toBe('portrait');
  });

  it('keeps Draw & Guess portrait until the player opts into landscape', () => {
    expect(resolveScreenOrientation('portrait', 'draw')).toBe('portrait');
    expect(resolveScreenOrientation('portrait', 'draw', true)).toBe('landscape');
  });

  it("restores the user's chosen orientation for every other game", () => {
    expect(resolveScreenOrientation('portrait', 'mafia')).toBe('portrait');
    expect(resolveScreenOrientation('auto', 'outside')).toBe('auto');
    expect(resolveScreenOrientation('landscape', 'word')).toBe('landscape');
  });
});
