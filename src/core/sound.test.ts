import {describe,expect,it} from 'vitest';
import {getUiSoundNotes,resolveUiSoundCue,type SoundCue} from '@/core/sound';
describe('FABLE interaction sound design',()=>{
 const cues:readonly SoundCue[]=['tap','confirm','back','reveal','success','error','tick'];
 it('defines bounded note sequences for every cue',()=>{for(const cue of cues){const notes=getUiSoundNotes(cue);expect(notes.length).toBeGreaterThan(0);for(const note of notes){expect(note.frequency).toBeGreaterThanOrEqual(80);expect(note.frequency).toBeLessThanOrEqual(2000);expect(note.offset).toBeGreaterThanOrEqual(0);expect(note.duration).toBeGreaterThan(0);expect(note.duration).toBeLessThanOrEqual(.25);expect(note.volume).toBeGreaterThan(0);expect(note.volume).toBeLessThanOrEqual(.02);}}});
 it('gives reveal, success, error and timer distinct signatures',()=>{expect(getUiSoundNotes('success')).toHaveLength(3);expect(getUiSoundNotes('reveal')).toHaveLength(3);expect(getUiSoundNotes('error')).not.toEqual(getUiSoundNotes('success'));expect(getUiSoundNotes('tick')).toHaveLength(1);});
 it('prefers explicit valid cues over button class defaults',()=>{expect(resolveUiSoundCue(['primary-button'],'success')).toBe('success');expect(resolveUiSoundCue(['primary-button'])).toBe('confirm');});
 it('falls back safely for unknown cue names and classes',()=>{expect(resolveUiSoundCue(['unknown'],'not-a-cue')).toBe('tap');expect(resolveUiSoundCue([])).toBe('tap');});
});
