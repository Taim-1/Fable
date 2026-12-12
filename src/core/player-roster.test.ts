import { describe, expect, it } from 'vitest';
import type { Player } from '@/domain/types';
import { movePlayerInRoster, normalizePlayerNames } from '@/core/player-roster';

const roster: readonly Player[] = [
  { id: 'p1', name: 'Ava', avatar: 'avatar-1', score: 2 },
  { id: 'p2', name: 'Noah', avatar: 'avatar-2', score: 5 },
  { id: 'p3', name: 'Mila', avatar: 'avatar-3', score: 1 },
];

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

describe('player roster ordering', () => {
  it('moves a player up while preserving that player’s data', () => {
    const reordered = movePlayerInRoster(roster, 'p3', 'up');
    expect(reordered.map(player => player.id)).toEqual(['p1', 'p3', 'p2']);
    expect(reordered[1]).toEqual(roster[2]);
    expect(reordered[2]?.score).toBe(5);
  });

  it('moves a player down and keeps the remaining order stable', () => {
    const reordered = movePlayerInRoster(roster, 'p1', 'down');
    expect(reordered.map(player => player.id)).toEqual(['p2', 'p1', 'p3']);
  });

  it('keeps first and last players inside the roster bounds', () => {
    expect(movePlayerInRoster(roster, 'p1', 'up').map(player => player.id)).toEqual(['p1', 'p2', 'p3']);
    expect(movePlayerInRoster(roster, 'p3', 'down').map(player => player.id)).toEqual(['p1', 'p2', 'p3']);
  });

  it('ignores player identifiers that are not in the roster', () => {
    expect(movePlayerInRoster(roster, 'missing', 'up').map(player => player.id)).toEqual(['p1', 'p2', 'p3']);
  });
});
