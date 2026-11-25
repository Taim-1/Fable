import { describe, expect, it } from 'vitest';
import { assignMafiaRoles, determineMafiaWinner, resolveNight, tallyVotes } from '@/games/mafia/rules';
import type { Player } from '@/domain/types';
const players:Player[]=[
 {id:'p1',name:'A'},{id:'p2',name:'B'},{id:'p3',name:'C'},{id:'p4',name:'D'},{id:'p5',name:'E'},{id:'p6',name:'F'},
];
describe('Mafia rules',()=>{
 it('assigns one mafia, a doctor and detective in a six-player game',()=>{
  const roles=assignMafiaRoles(players,()=>0);
  expect(roles.filter(item=>item.role==='mafia')).toHaveLength(1);
  expect(roles.filter(item=>item.role==='doctor')).toHaveLength(1);
  expect(roles.filter(item=>item.role==='detective')).toHaveLength(1);
 });
 it('prevents a night elimination when the doctor saves the target',()=>{
  expect(resolveNight('p2','p2',players.map(item=>item.id))).toEqual({eliminatedPlayerId:null,saved:true});
 });
 it('detects the winning side',()=>{
  const roles=assignMafiaRoles(players,()=>0);
  expect(determineMafiaWinner(roles,[])).toBe('town');
 });
 it('reports a tie instead of randomly eliminating a player',()=>{
  expect(tallyVotes(['a','b'])).toEqual({winner:null,tied:true});
 });
});