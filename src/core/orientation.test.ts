import { describe, expect, it } from 'vitest';
import { resolveScreenOrientation } from '@/core/orientation';

describe('resolveScreenOrientation', () => {
  it('uses the selected portrait mode on the home screen', () => {
    expect(resolveScreenOrientation('portrait', null)).toBe('portrait');
  });

  it('switches Draw & Guess to landscape while it is active', () => {
    expect(resolveScreenOrientation('portrait', 'draw')).toBe('landscape');
  });

  it('restores the user's chosen orientation for every other game', () => {
    expect(resolveScreenOrientation('portrait', 'mafia')).toBe('portrait');
    expect(resolveScreenOrientation('auto', 'outside')).toBe('auto');
    expect(resolveScreenOrientation('landscape', 'word')).toBe('landscape');
  });
});
