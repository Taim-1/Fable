export type SoundCue='tap'|'confirm'|'back'|'reveal'|'success'|'error'|'tick';
export interface SoundNote{readonly frequency:number;readonly offset:number;readonly duration:number;readonly volume:number;}
const SOUND_NOTES:Readonly<Record<SoundCue,readonly SoundNote[]>>={
 tap:[{frequency:620,offset:0,duration:.075,volume:.014}],
 confirm:[{frequency:520,offset:0,duration:.09,volume:.018},{frequency:780,offset:.065,duration:.11,volume:.016}],
 back:[{frequency:520,offset:0,duration:.085,volume:.012}],
 reveal:[{frequency:330,offset:0,duration:.13,volume:.016},{frequency:495,offset:.09,duration:.13,volume:.017},{frequency:740,offset:.18,duration:.16,volume:.015}],
 success:[{frequency:523.25,offset:0,duration:.13,volume:.016},{frequency:659.25,offset:.105,duration:.14,volume:.016},{frequency:783.99,offset:.215,duration:.2,volume:.018}],
 error:[{frequency:310,offset:0,duration:.1,volume:.014},{frequency:230,offset:.095,duration:.13,volume:.012}],
 tick:[{frequency:880,offset:0,duration:.035,volume:.008}],
};
const CUE_CLASSES:Readonly<Record<string,SoundCue>>={'primary-button':'confirm','back-button':'back','game-card':'reveal','choice':'tap','toggle-switch':'tap','text-button':'tap','round-icon-button':'tap'};
let audioContext:AudioContext|null=null;let masterGain:GainNode|null=null;
export function getUiSoundNotes(cue:SoundCue):readonly SoundNote[]{return SOUND_NOTES[cue];}
export function resolveUiSoundCue(classNames:readonly string[],explicit?:string):SoundCue{
 if(explicit&&Object.prototype.hasOwnProperty.call(SOUND_NOTES,explicit))return explicit as SoundCue;
 for(const className of classNames){const cue=CUE_CLASSES[className];if(cue)return cue;}
 return 'tap';
}
function getAudioContext():AudioContext|null{
 if(typeof window==='undefined')return null;const Constructor=window.AudioContext;if(!Constructor)return null;
 audioContext??=new Constructor();if(!masterGain){masterGain=audioContext.createGain();masterGain.gain.value=.82;masterGain.connect(audioContext.destination);}return audioContext;
}
export function playUiSound(enabled:boolean,cue:SoundCue='tap'):void{
 if(!enabled)return;
 try{const context=getAudioContext();if(!context||!masterGain)return;if(context.state==='suspended')void context.resume();const now=context.currentTime;
  for(const note of SOUND_NOTES[cue]){const start=now+note.offset;const oscillator=context.createOscillator();const envelope=context.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(note.frequency,start);oscillator.frequency.exponentialRampToValueAtTime(Math.max(80,note.frequency*(cue==='back'?.82:1.035)),start+Math.min(.055,note.duration*.55));envelope.gain.setValueAtTime(.0001,start);envelope.gain.exponentialRampToValueAtTime(note.volume,start+.012);envelope.gain.exponentialRampToValueAtTime(.0001,start+note.duration);oscillator.connect(envelope);envelope.connect(masterGain);oscillator.start(start);oscillator.stop(start+note.duration+.008);oscillator.onended=()=>{oscillator.disconnect();envelope.disconnect();};}
 }catch{/* Sound is optional; gameplay must never depend on audio. */}
}
