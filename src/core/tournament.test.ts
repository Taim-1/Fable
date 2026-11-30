import { describe, expect, it } from 'vitest';
import { awardTournamentPoints, EMPTY_TOURNAMENT, normalizeTournament, playerScoreKey, rankTournament, registerTournamentPlayers } from './tournament';

describe('tournament scoring', () => {
  it('accumulates points across games for the same player name', () => {
    const afterFirst = awardTournamentPoints(EMPTY_TOURNAMENT, 'Alex', 'charades', 3);
    const afterSecond = awardTournamentPoints(afterFirst, ' alex ', 'draw', 2);
    expect(afterSecond.scores.alex?.total).toBe(5);
    expect(afterSecond.scores.alex?.byGame).toEqual({ charades: 3, draw: 2 });
    expect(afterSecond.gamesPlayed).toEqual(['charades', 'draw']);
  });

  it('keeps the entire player roster, including players who have not scored yet', () => {
    const roster = registerTournamentPlayers(EMPTY_TOURNAMENT, ['Alex', 'Sam', 'Jordan']);
    const scored = awardTournamentPoints(roster, 'Alex', 'draw', 1);
    expect(scored.participants).toEqual(['Alex', 'Sam', 'Jordan']);
    expect(scored.roster).toEqual(['Alex', 'Sam', 'Jordan']);
    expect(rankTournament(scored).map(player => [player.playerName, player.total])).toEqual([['Alex', 1], ['Jordan', 0], ['Sam', 0]]);
  });


  it('updates the active roster while retaining everyone in the tournament', () => {
    const firstGame = registerTournamentPlayers(EMPTY_TOURNAMENT, ['Alex', 'Sam']);
    const nextGame = registerTournamentPlayers(firstGame, ['Sam', 'Jordan']);
    expect(nextGame.roster).toEqual(['Sam', 'Jordan']);
    expect(nextGame.participants).toEqual(['Alex', 'Sam', 'Jordan']);
  });

  it('normalizes names consistently without merging distinct spellings unnecessarily', () => {
    expect(playerScoreKey('  Élodie   Martin ')).toBe('elodie martin');
  });

  it('ranks by total and uses a stable alphabetical tie break', () => {
    const state = awardTournamentPoints(
      awardTournamentPoints(EMPTY_TOURNAMENT, 'Zoe', 'word', 2),
      'Amir', 'draw', 2,
    );
    expect(rankTournament(state).map(player => player.playerName)).toEqual(['Amir', 'Zoe']);
  });

  it('repairs malformed persisted data and recomputes totals from game breakdowns', () => {
    const state = normalizeTournament({
      version: 1,
      scores: {
        alex: { playerName: 'Alex', total: 999, byGame: { draw: 4, unknown: 50, word: -1 } },
        broken: { playerName: '', byGame: {} },
      },
      gamesPlayed: ['draw', 'unknown'],
    });
    expect(state.scores.alex?.total).toBe(4);
    expect(Object.keys(state.scores)).toEqual(['alex']);
    expect(state.gamesPlayed).toEqual(['draw']);
    expect(state.roster).toEqual(['Alex']);
  });


  it('canonicalizes persisted score keys and merges duplicate player identities safely', () => {
    const state = normalizeTournament({
      version: 1,
      scores: {
        legacyAlex: { playerName: 'Álex', byGame: { draw: 2 } },
        anotherAlex: { playerName: 'alex', byGame: { word: 3 } },
        unsafe: { playerName: '__proto__', byGame: { mafia: 1 } },
      },
      gamesPlayed: [],
    });
    expect(state.scores.alex?.total).toBe(5);
    expect(state.scores.alex?.byGame).toEqual({ draw: 2, word: 3 });
    expect(state.scores['__proto__']?.total).toBe(1);
    expect(rankTournament(state).map(player => player.total)).toEqual([5, 1]);
  });

  it('ignores unsafe persisted points and prevents overflow while merging duplicate names', () => {
    const state = normalizeTournament({
      version: 1,
      scores: {
        first: { playerName: 'Alex', byGame: { draw: Number.MAX_SAFE_INTEGER, word: 1, charades: 1e100 } },
        second: { playerName: 'alex', byGame: { draw: 1, word: 2 } },
      },
      gamesPlayed: [],
    });
    expect(state.scores.alex?.byGame).toEqual({ draw: Number.MAX_SAFE_INTEGER, word: 3 });
    expect(state.scores.alex?.total).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('rejects non-integer and unsafe score awards', () => {
    expect(awardTournamentPoints(EMPTY_TOURNAMENT, 'Alex', 'draw', 1.5)).toBe(EMPTY_TOURNAMENT);
    expect(awardTournamentPoints(EMPTY_TOURNAMENT, 'Alex', 'draw', Number.MAX_SAFE_INTEGER + 1)).toBe(EMPTY_TOURNAMENT);
  });

  it('ignores zero, negative and non-finite awards', () => {
    expect(awardTournamentPoints(EMPTY_TOURNAMENT, 'Alex', 'draw', 0)).toBe(EMPTY_TOURNAMENT);
    expect(awardTournamentPoints(EMPTY_TOURNAMENT, 'Alex', 'draw', Number.NaN)).toBe(EMPTY_TOURNAMENT);
  });
  it('safely scores player names that match JavaScript object prototype keys', () => {
    const scored = awardTournamentPoints(EMPTY_TOURNAMENT, '__proto__', 'mafia', 2);
    expect(scored.scores['__proto__']?.total).toBe(2);
    expect(rankTournament(scored).map(player => player.playerName)).toEqual(['__proto__']);
  });

  it('rejects an award that would overflow the safe integer total', () => {
    const almostFull = awardTournamentPoints(EMPTY_TOURNAMENT, 'Alex', 'draw', Number.MAX_SAFE_INTEGER);
    expect(almostFull.scores.alex?.total).toBe(Number.MAX_SAFE_INTEGER);
    expect(awardTournamentPoints(almostFull, 'Alex', 'draw', 1)).toBe(almostFull);
  });

  it('does not accept unknown game identifiers at runtime', () => {
    expect(awardTournamentPoints(EMPTY_TOURNAMENT, 'Alex', 'not-a-game' as never, 1)).toBe(EMPTY_TOURNAMENT);
  });

  it('normalizes player identity consistently across device locales', () => {
    expect(playerScoreKey('I')).toBe(playerScoreKey('i'));
    expect(playerScoreKey('İ')).toBe(playerScoreKey('i'));
  });

});
