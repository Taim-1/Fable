import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '@/domain/types';
import { messages } from '@/i18n/messages';
import { scoreRules } from '@/i18n/score-rules';
import { screenCopy } from '@/i18n/screen-copy';
import { formatNumber, formatPlayerCount, formatPlayerRange } from '@/i18n/format';
import { defaultMafiaRoleCounts } from '@/games/mafia/rules';
import { mafiaSessionCopy, modeCopy, roleInstructions, roleText } from '@/i18n/mafia';

describe('FABLE localization',()=>{
 it('keeps the common translation catalog keys equal and non-empty',()=>{
  const keys=Object.keys(messages.en).sort();
  for(const lang of LANGUAGES){expect(Object.keys(messages[lang]).sort(),lang).toEqual(keys);for(const [key,value] of Object.entries(messages[lang]))expect(value.trim(),lang+'.'+key).not.toBe('');}
 });
 it('provides eight score explanations for every supported language',()=>{
  for(const lang of LANGUAGES){expect(scoreRules[lang]).toHaveLength(8);expect(scoreRules[lang].every(x=>x.trim())).toBe(true);}
 });
 it('keeps shared screen labels complete across all four locales',()=>{
  const keys=Object.keys(screenCopy.en).sort();
  for(const lang of LANGUAGES){expect(Object.keys(screenCopy[lang]).sort()).toEqual(keys);expect(screenCopy[lang].drawing.canvas).not.toBe('');}
 });
 it('formats Arabic numerals and plural forms, plus other locale plurals',()=>{
  expect(formatNumber('ar',12)).toBe('١٢');expect(formatPlayerCount('ar',0)).toBe('٠ لاعب');expect(formatPlayerCount('ar',1)).toBe('لاعب واحد');expect(formatPlayerCount('ar',2)).toBe('لاعبان');expect(formatPlayerCount('ar',5)).toBe('٥ لاعبين');expect(formatPlayerCount('ar',12)).toBe('١٢ لاعباً');
  expect(formatPlayerCount('en',1)).toBe('1 player');expect(formatPlayerCount('en',2)).toBe('2 players');expect(formatPlayerCount('fr',2)).toBe('2 joueurs');expect(formatPlayerCount('es',2)).toBe('2 jugadores');expect(formatPlayerRange('ar',2,20)).toBe('٢–٢٠ لاعبين');
 });
 it('keeps all nine Mafia role names and instructions translated',()=>{
  const roles=Object.keys(roleText.en).sort();expect(roles).toHaveLength(9);
  for(const lang of LANGUAGES){expect(Object.keys(roleText[lang]).sort()).toEqual(roles);expect(Object.keys(roleInstructions[lang]).sort()).toEqual(roles);for(const role of roles as (keyof typeof roleText.en)[]){expect(roleText[lang][role].trim()).not.toBe('');expect(roleInstructions[lang][role].trim()).not.toBe('');}}
 });
 it('keeps Mafia moderator and action copy keys aligned',()=>{
  const keys=Object.keys(modeCopy.en).sort();
  for(const lang of LANGUAGES){expect(Object.keys(modeCopy[lang]).sort()).toEqual(keys);expect(Object.keys(modeCopy[lang].roles).sort()).toEqual(Object.keys(modeCopy.en.roles).sort());expect(Object.keys(mafiaSessionCopy[lang]).sort()).toEqual(Object.keys(mafiaSessionCopy.en).sort());}
  expect(Object.keys(defaultMafiaRoleCounts)).toEqual(expect.arrayContaining(Object.keys(modeCopy.en.roles)));
 });
});
