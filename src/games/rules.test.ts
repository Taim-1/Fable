import { describe, expect, it } from 'vitest';
import { assignMafiaRoles, getInvestigationAlignment, getMafiaCount, getMafiaTargets, getMafiaWinner, resolveNight, tallyVotes } from '@/games/mafia/rules';
import { chooseOutsider, evaluateOutsiderGuess, resolveOutsideVote } from '@/games/outside-story/rules';
import { chooseIdentity, getWhoAmIScore } from '@/games/who-am-i/rules';
import { createBalancedTeams, getTeamWinner, chooseNextWord, getNextWordTurn } from '@/games/guess-the-word/rules';
import type { GamePlayer } from '@/types/game';
const players:GamePlayer[]=Array.from({length:8},(_,i)=>({id:String(i+1),name:'Player '+(i+1)}));
describe('Mafia rules',()=>{
 it('uses the agreed Mafia count bands',()=>expect([4,5,6,8,9,12,13,16,17,20].map(getMafiaCount)).toEqual([1,1,2,2,3,3,4,4,5,5]));
 it('assigns unique players and exact role counts',()=>{
  const roles=assignMafiaRoles(players,()=>0.25);
  expect(roles).toHaveLength(8);
  expect(roles.filter(x=>x.role==='mafia')).toHaveLength(2);
  expect(roles.filter(x=>x.role==='doctor')).toHaveLength(1);
  expect(roles.filter(x=>x.role==='detective')).toHaveLength(1);
  expect(new Set(roles.map(x=>x.playerId)).size).toBe(8);
 });
 it('never offers a living Mafia member as a night target',()=>{
  const roles=[
   {playerId:'1',role:'mafia' as const},
   {playerId:'2',role:'mafia' as const},
   {playerId:'3',role:'doctor' as const},
   {playerId:'4',role:'citizen' as const},
  ];
  expect(getMafiaTargets(['1','2','3','4'],roles)).toEqual(['3','4']);
  expect(getMafiaTargets(['2','3','4'],roles)).toEqual(['3','4']);
 });
 it('reveals only Mafia alignment to the detective',()=>{
  expect(getInvestigationAlignment('mafia')).toBe('mafia');
  expect(getInvestigationAlignment('doctor')).toBe('citizen');
  expect(getInvestigationAlignment('detective')).toBe('citizen');
  expect(getInvestigationAlignment('citizen')).toBe('citizen');
 });
 it('protects a saved target and resolves victory',()=>{
  expect(resolveNight('2','2',['1','2'])).toBeNull();
  expect(resolveNight('2',null,['1','2'])).toBe('2');
  const roles=[{playerId:'1',role:'mafia' as const},{playerId:'2',role:'citizen' as const}];
  expect(getMafiaWinner(['2'],roles)).toBe('town');
  expect(getMafiaWinner(['1','2'],roles)).toBe('mafia');
 });
 it('does not eliminate on a tie',()=>expect(tallyVotes(['1','2'],['1','2'])).toMatchObject({winnerId:null,tied:true}));
});
describe('Outside the Story rules',()=>{
 it('selects an outsider and compares guesses',()=>{
  expect(chooseOutsider(players.slice(0,3),()=>0)).toBe('1');
  expect(evaluateOutsiderGuess('Space Station',' space station! ')).toBe(true);
  expect(evaluateOutsiderGuess('Space Station','Airport')).toBe(false);
 });
 it('detects whether the outsider received the most votes',()=>{
  expect(resolveOutsideVote(['2','2','1'],['1','2','3'],'2').outsiderCaught).toBe(true);
  expect(resolveOutsideVote(['2','1'],['1','2','3'],'3').outsiderCaught).toBe(false);
 });
});
describe('Who Am I rules',()=>{
 it('selects identities and validates scores',()=>{
  expect(chooseIdentity(['Pilot','Penguin'],()=>0.9)).toBe('Penguin');
  expect(getWhoAmIScore(4)).toBe(4);
  expect(getWhoAmIScore(-1)).toBe(0);
 });
});
describe('Guess the Word rules',()=>{
 it('balances teams and calculates the winner',()=>{
  const teams=createBalancedTeams(players);
  expect(teams.a).toHaveLength(4);expect(teams.b).toHaveLength(4);
  expect(getTeamWinner(4,2)).toBe('team-a');expect(getTeamWinner(2,4)).toBe('team-b');expect(getTeamWinner(3,3)).toBe('draw');
 });
 it('advances to the next player and alternates teams after every turn', () => {
  expect(getNextWordTurn(4, 0, 1)).toEqual({ index: 1, round: 1, finished: false });
  expect(getNextWordTurn(4, 1, 1)).toEqual({ index: 2, round: 1, finished: false });
  expect(getNextWordTurn(4, 3, 1)).toEqual({ index: 0, round: 2, finished: false });
 });
 it('ends only after the final player finishes the last round', () => {
  expect(getNextWordTurn(4, 2, 2)).toEqual({ index: 3, round: 2, finished: false });
  expect(getNextWordTurn(4, 3, 2)).toEqual({ index: 0, round: 3, finished: true });
 });
 it('rejects invalid player counts and indices', () => {
  expect(() => getNextWordTurn(3, 0, 1)).toThrow(RangeError);
  expect(() => getNextWordTurn(4, 4, 1)).toThrow(RangeError);
 });
 it('avoids an immediate repeated word',()=>expect(chooseNextWord(['One','Two','Three'],'One',()=>0)).toBe('Two'));
});
