import { describe, expect, it } from 'vitest';
import { normalizePlayerNames } from './player-roster';

describe('saved player names', () => {
  it('keeps unique, trimmed names in their original order', () => {
    expect(normalizePlayerNames([' Alex ', 'SAM', 'alex', '  Jordan  '])).toEqual(['Alex', 'SAM', 'Jordan']);
  });

  it('ignores invalid values, empty names and names longer than the input limit', () => {
    expect(normalizePlayerNames([null, 4, '', '   ', 'x'.repeat(25)])).toEqual([]);
  });

  it('does not mutate the source array', () => {
    const input = ['Alex', 'Sam'];
    normalizePlayerNames(input);
    expect(input).toEqual(['Alex', 'Sam']);
  });
});
