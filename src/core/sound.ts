export type SoundCue='tap'|'confirm'|'back'|'reveal'|'success'|'error'|'tick';
export type HapticCue='tap'|'confirm'|'reveal'|'success'|'failure'|'elimination'|'victory';

export interface SoundNote {
  readonly frequency: number;
  readonly offset: number;
  readonly duration: number;
  readonly volume: number;
}

const SOUND_NOTES: Readonly<Record<SoundCue, readonly SoundNote[]>> = {
  tap: [{ frequency: 620, offset: 0, duration: .075, volume: .014 }],
  confirm: [{ frequency: 520, offset: 0, duration: .09, volume: .018 }, { frequency: 780, offset: .065, duration: .11, volume: .016 }],
  back: [{ frequency: 520, offset: 0, duration: .085, volume: .012 }],
  reveal: [{ frequency: 330, offset: 0, duration: .13, volume: .016 }, { frequency: 495, offset: .09, duration: .13, volume: .017 }, { frequency: 740, offset: .18, duration: .16, volume: .015 }],
  success: [{ frequency: 523.25, offset: 0, duration: .13, volume: .016 }, { frequency: 659.25, offset: .105, duration: .14, volume: .016 }, { frequency: 783.99, offset: .215, duration: .2, volume: .018 }],
  error: [{ frequency: 310, offset: 0, duration: .1, volume: .014 }, { frequency: 230, offset: .095, duration: .13, volume: .012 }],
  tick: [{ frequency: 880, offset: 0, duration: .035, volume: .008 }],
};

const CUE_CLASSES: Readonly<Record<string, SoundCue>> = {
  'primary-button': 'confirm',
  'back-button': 'back',
  'game-card': 'reveal',
  'choice': 'tap',
  'toggle-switch': 'tap',
  'text-button': 'tap',
  'round-icon-button': 'tap',
  'home-v3-cta': 'confirm',
};

let audioContext: AudioContext | null = null;
let masterBus: GainNode | null = null;
let effectsBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let ambienceFilter: BiquadFilterNode | null = null;
let ambienceGain: GainNode | null = null;
let ambienceOscillators: OscillatorNode[] = [];
let ambienceTheme = '';

function clampUnit(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

function ensureAudioGraph(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Constructor = window.AudioContext;
  if (!Constructor) return null;
  audioContext ??= new Constructor();
  if (!masterBus) {
    masterBus = audioContext.createGain();
    effectsBus = audioContext.createGain();
    musicBus = audioContext.createGain();
    effectsBus.connect(masterBus);
    musicBus.connect(masterBus);
    masterBus.connect(audioContext.destination);
    masterBus.gain.value = .8;
    effectsBus.gain.value = .72;
    musicBus.gain.value = .24;
  }
  return audioContext;
}

export function getUiSoundNotes(cue: SoundCue): readonly SoundNote[] {
  return SOUND_NOTES[cue];
}

export function resolveUiSoundCue(classNames: readonly string[], explicit?: string): SoundCue {
  if (explicit && Object.prototype.hasOwnProperty.call(SOUND_NOTES, explicit)) return explicit as SoundCue;
  for (const className of classNames) {
    const cue = CUE_CLASSES[className];
    if (cue) return cue;
  }
  return 'tap';
}

export function resolveHapticCue(classNames: readonly string[]): HapticCue {
  if (classNames.includes('primary-button') || classNames.includes('home-v3-cta')) return 'confirm';
  if (classNames.includes('game-card') || classNames.includes('home-v3-game-card')) return 'reveal';
  if (classNames.includes('secondary-button')) return 'tap';
  return 'tap';
}

export function playUiSound(
  enabled: boolean,
  cue: SoundCue = 'tap',
  masterVolume = .8,
  effectsVolume = .72,
): void {
  if (!enabled) return;
  try {
    const context = ensureAudioGraph();
    if (!context || !masterBus || !effectsBus) return;
    if (context.state === 'suspended') void context.resume();
    masterBus.gain.setTargetAtTime(clampUnit(masterVolume), context.currentTime, .035);
    effectsBus.gain.setTargetAtTime(clampUnit(effectsVolume), context.currentTime, .035);
    const now = context.currentTime;
    for (const note of SOUND_NOTES[cue]) {
      const start = now + note.offset;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(note.frequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(80, note.frequency * (cue === 'back' ? .82 : 1.035)),
        start + Math.min(.055, note.duration * .55),
      );
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(note.volume, start + .012);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + note.duration);
      oscillator.connect(envelope);
      envelope.connect(effectsBus);
      oscillator.start(start);
      oscillator.stop(start + note.duration + .008);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
      };
    }
  } catch {
    // Sound is optional; gameplay must never depend on audio.
  }
}

function themeFrequency(themeId: string): number {
  let hash = 0;
  for (let index = 0; index < themeId.length; index += 1) {
    hash = (hash * 31 + themeId.charCodeAt(index)) | 0;
  }
  return 92 + (Math.abs(hash) % 38);
}

/** Low-volume synthesized ambience is generated locally and begins only after a user gesture. */
export function startThemeAmbience(
  enabled: boolean,
  masterVolume: number,
  musicVolume: number,
  themeId: string,
): void {
  if (!enabled || clampUnit(masterVolume) === 0 || clampUnit(musicVolume) === 0) {
    stopThemeAmbience();
    return;
  }
  try {
    const context = ensureAudioGraph();
    if (!context || !masterBus || !musicBus) return;
    if (context.state === 'suspended') void context.resume();
    masterBus.gain.setTargetAtTime(clampUnit(masterVolume), context.currentTime, .08);
    musicBus.gain.setTargetAtTime(clampUnit(musicVolume), context.currentTime, .08);
    const baseFrequency = themeFrequency(themeId);
    if (ambienceOscillators.length > 0) {
      if (ambienceTheme !== themeId) {
        ambienceOscillators[0]?.frequency.setTargetAtTime(baseFrequency, context.currentTime, .5);
        ambienceOscillators[1]?.frequency.setTargetAtTime(baseFrequency * 1.505, context.currentTime, .7);
        ambienceTheme = themeId;
      }
      ambienceGain?.gain.setTargetAtTime(.022, context.currentTime, .4);
      return;
    }

    ambienceFilter = context.createBiquadFilter();
    ambienceFilter.type = 'lowpass';
    ambienceFilter.frequency.value = 360;
    ambienceGain = context.createGain();
    ambienceGain.gain.value = .0001;
    ambienceFilter.connect(ambienceGain);
    ambienceGain.connect(musicBus);

    const low = context.createOscillator();
    low.type = 'sine';
    low.frequency.value = baseFrequency;
    const high = context.createOscillator();
    high.type = 'sine';
    high.frequency.value = baseFrequency * 1.505;
    low.connect(ambienceFilter);
    high.connect(ambienceFilter);
    low.start();
    high.start();
    ambienceOscillators = [low, high];
    ambienceTheme = themeId;
    ambienceGain.gain.setTargetAtTime(.022, context.currentTime, .55);
  } catch {
    // Ambient audio is decorative and never affects local game logic.
  }
}

export function stopThemeAmbience(): void {
  if (!audioContext || !ambienceGain) return;
  const context = audioContext;
  ambienceGain.gain.setTargetAtTime(.0001, context.currentTime, .08);
  const oldOscillators = ambienceOscillators;
  ambienceOscillators = [];
  ambienceTheme = '';
  for (const oscillator of oldOscillators) {
    try {
      oscillator.stop(context.currentTime + .32);
      oscillator.onended = () => oscillator.disconnect();
    } catch {
      oscillator.disconnect();
    }
  }
  const oldFilter = ambienceFilter;
  const oldGain = ambienceGain;
  ambienceFilter = null;
  ambienceGain = null;
  window.setTimeout(() => {
    oldFilter?.disconnect();
    oldGain?.disconnect();
  }, 420);
}
