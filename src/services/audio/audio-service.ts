export interface AudioMix {
  readonly master: number;
  readonly music: number;
  readonly sfx: number;
  readonly ambient: number;
}

export const DEFAULT_AUDIO_MIX: AudioMix = {
  master: 0.85,
  music: 0.7,
  sfx: 0.8,
  ambient: 0.55,
};

export function normalizeAudioMix(value: Partial<AudioMix>): AudioMix {
  const clamp = (candidate: number | undefined, fallback: number): number =>
    typeof candidate === 'number' && Number.isFinite(candidate)
      ? Math.max(0, Math.min(1, candidate))
      : fallback;

  return {
    master: clamp(value.master, DEFAULT_AUDIO_MIX.master),
    music: clamp(value.music, DEFAULT_AUDIO_MIX.music),
    sfx: clamp(value.sfx, DEFAULT_AUDIO_MIX.sfx),
    ambient: clamp(value.ambient, DEFAULT_AUDIO_MIX.ambient),
  };
}

let audioContext: AudioContext | null = null;
let masterBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let ambientBus: GainNode | null = null;
interface AudioLayer {
  readonly master: GainNode;
  readonly oscillators: readonly OscillatorNode[];
}

let musicLayer: AudioLayer | null = null;
let ambientLayer: AudioLayer | null = null;
let currentMix: AudioMix = DEFAULT_AUDIO_MIX;

let musicTrackElement: HTMLAudioElement | null = null;
let ambienceTrackElement: HTMLAudioElement | null = null;
let musicTrackSource: MediaElementAudioSourceNode | null = null;
let ambienceTrackSource: MediaElementAudioSourceNode | null = null;
let musicTrackGain: GainNode | null = null;
let ambienceTrackGain: GainNode | null = null;
let activeMediaTheme: string | null = null;

export interface ThemeMediaPaths {
  readonly music: string;
  readonly ambience: string;
  readonly albedo: string;
  readonly normal: string;
  readonly roughness: string;
  readonly emissive: string;
}

export function getThemeMediaPaths(themeId: string): ThemeMediaPaths {
  const safeTheme = /^[a-zA-Z][a-zA-Z0-9]*$/.test(themeId) ? themeId : 'purpleGalaxy';
  const base = '/packs/';
  return {
    music: base + 'music/' + safeTheme + '.wav',
    ambience: base + 'ambience/' + safeTheme + '.wav',
    albedo: base + 'textures/' + safeTheme + '-albedo.webp',
    normal: base + 'textures/' + safeTheme + '-normal.webp',
    roughness: base + 'textures/' + safeTheme + '-roughness.webp',
    emissive: base + 'textures/' + safeTheme + '-emissive.webp',
  };
}


function applyAudioMix(): void {
  if (!audioContext || !masterBus || !musicBus || !sfxBus || !ambientBus) return;
  const now = audioContext.currentTime;
  const apply = (node: GainNode, value: number): void => {
    node.gain.cancelScheduledValues(now);
    node.gain.setTargetAtTime(value, now, 0.035);
  };
  apply(masterBus, currentMix.master);
  apply(musicBus, currentMix.music);
  apply(sfxBus, currentMix.sfx);
  apply(ambientBus, currentMix.ambient);
}

function connectAudioGraph(context: AudioContext): void {
  if (masterBus) return;
  masterBus = context.createGain();
  musicBus = context.createGain();
  sfxBus = context.createGain();
  ambientBus = context.createGain();

  musicBus.connect(masterBus);
  sfxBus.connect(masterBus);
  ambientBus.connect(masterBus);
  masterBus.connect(context.destination);
  applyAudioMix();
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null;
  try {
    audioContext ??= new window.AudioContext();
    connectAudioGraph(audioContext);
    if (audioContext.state === 'suspended') void audioContext.resume().catch(() => undefined);
    return audioContext;
  } catch {
    return null;
  }
}

/** Changes independent channel levels without creating or waking an AudioContext. */
export function setAudioMix(value: Partial<AudioMix>): void {
  currentMix = normalizeAudioMix({ ...currentMix, ...value });
  applyAudioMix();
}

/** A quiet, locally synthesized interface tap routed through the SFX and master buses. */
export function playUiSound(enabled = true): void {
  if (!enabled) return;
  try {
    const context = getAudioContext();
    if (!context || !sfxBus) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(740, start);
    oscillator.frequency.exponentialRampToValueAtTime(520, start + 0.075);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.018, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.095);
    oscillator.connect(gain);
    gain.connect(sfxBus);
    oscillator.start(start);
    oscillator.stop(start + 0.1);
  } catch {
    // Audio is an enhancement; unsupported devices remain fully usable.
  }
}

/**
 * Creates one locally synthesized layer routed through its own volume bus.
 * Call from a user gesture so browsers can unlock audio playback.
 */
function createAudioLayer(
  context: AudioContext,
  destination: GainNode,
  voices: readonly { frequency: number; gain: number; type: OscillatorType }[],
  peakLevel: number,
  fadeInSeconds: number,
): AudioLayer {
  const master = context.createGain();
  const now = context.currentTime;
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(peakLevel, now + fadeInSeconds);
  master.connect(destination);

  const oscillators: OscillatorNode[] = [];
  try {
    for (const voice of voices) {
      const oscillator = context.createOscillator();
      const level = context.createGain();
      oscillator.type = voice.type;
      oscillator.frequency.setValueAtTime(voice.frequency, now);
      level.gain.setValueAtTime(voice.gain, now);
      oscillator.connect(level);
      level.connect(master);
      oscillators.push(oscillator);
      oscillator.start(now);
    }
  } catch (error) {
    const stopAt = context.currentTime;
    master.gain.cancelScheduledValues(stopAt);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), stopAt);
    master.gain.exponentialRampToValueAtTime(0.0001, stopAt + 0.08);
    for (const oscillator of oscillators) {
      try {
        oscillator.stop(stopAt + 0.1);
      } catch {
        // An oscillator may not have started.
      }
    }
    throw error;
  }

  return { master, oscillators };
}

function fadeOutAudioLayer(layer: AudioLayer | null, context: AudioContext): void {
  if (!layer) return;
  const now = context.currentTime;
  layer.master.gain.cancelScheduledValues(now);
  layer.master.gain.setValueAtTime(Math.max(layer.master.gain.value, 0.0001), now);
  layer.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
  for (const oscillator of layer.oscillators) {
    try {
      oscillator.stop(now + 0.5);
    } catch {
      // An oscillator may already have stopped.
    }
  }
}

/**
 * Starts a quiet, original music bed and a separate ambient shimmer.
 * Both layers are synthesized locally and controlled by independent volume buses.
 */
function createMediaTrack(
  context: AudioContext,
  destination: GainNode,
  kind: 'music' | 'ambience',
): { element: HTMLAudioElement; gain: GainNode } {
  const existing = kind === 'music' ? musicTrackElement : ambienceTrackElement;
  const existingGain = kind === 'music' ? musicTrackGain : ambienceTrackGain;
  if (existing && existingGain) return { element: existing, gain: existingGain };

  const element = document.createElement('audio');
  element.preload = 'none';
  element.loop = true;
  element.volume = 1;
  element.setAttribute('playsinline', '');
  const source = context.createMediaElementSource(element);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  source.connect(gain);
  gain.connect(destination);

  if (kind === 'music') {
    musicTrackElement = element;
    musicTrackSource = source;
    musicTrackGain = gain;
  } else {
    ambienceTrackElement = element;
    ambienceTrackSource = source;
    ambienceTrackGain = gain;
  }
  return { element, gain };
}

function playMediaTrack(
  context: AudioContext,
  element: HTMLAudioElement,
  gain: GainNode,
  path: string,
  onUnavailable: () => void,
): void {
  element.onerror = onUnavailable;
  if (!element.src.endsWith(path)) {
    element.pause();
    element.src = path;
    element.load();
  }
  const now = context.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(0.0001, now);
  const attempt = element.play();
  if (attempt && typeof attempt.then === 'function') {
    void attempt.then(() => {
      if (audioContext !== context) return;
      gain.gain.setTargetAtTime(0.82, context.currentTime, 0.42);
    }).catch(() => {
      // Autoplay restrictions are retried on the next user gesture.
    });
  }
}

function startMusicFallback(context: AudioContext): void {
  if (musicLayer || !musicBus) return;
  musicLayer = createAudioLayer(
    context,
    musicBus,
    [
      { frequency: 110, gain: 0.2, type: 'sine' },
      { frequency: 164.81, gain: 0.13, type: 'sine' },
      { frequency: 220, gain: 0.09, type: 'triangle' },
      { frequency: 261.63, gain: 0.055, type: 'sine' },
    ],
    0.12,
    2.2,
  );
}

function startAmbienceFallback(context: AudioContext): void {
  if (ambientLayer || !ambientBus) return;
  ambientLayer = createAudioLayer(
    context,
    ambientBus,
    [
      { frequency: 293.66, gain: 0.12, type: 'sine' },
      { frequency: 369.99, gain: 0.07, type: 'sine' },
      { frequency: 440, gain: 0.035, type: 'triangle' },
    ],
    0.035,
    3.2,
  );
}

/**
 * Streams the selected theme's locally bundled WAV soundtrack and ambience through
 * separate volume buses. The media elements loop without decoding the full track into RAM.
 * Call from a user gesture so mobile browsers can unlock playback.
 */
export function startAmbientMusic(themeId = 'purpleGalaxy'): void {
  try {
    const context = getAudioContext();
    if (!context || !musicBus || !ambientBus) return;
    const paths = getThemeMediaPaths(themeId);
    const music = createMediaTrack(context, musicBus, 'music');
    const ambience = createMediaTrack(context, ambientBus, 'ambience');
    activeMediaTheme = themeId;

    playMediaTrack(context, music.element, music.gain, paths.music, () => startMusicFallback(context));
    playMediaTrack(context, ambience.element, ambience.gain, paths.ambience, () => startAmbienceFallback(context));

    // Old fallback layers are only retained while a browser cannot decode the bundled media.
    if (musicLayer && music.element.error === null && music.element.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      fadeOutAudioLayer(musicLayer, context);
      musicLayer = null;
    }
    if (ambientLayer && ambience.element.error === null && ambience.element.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      fadeOutAudioLayer(ambientLayer, context);
      ambientLayer = null;
    }
  } catch {
    stopAmbientMusic();
  }
}

export function stopAmbientMusic(): void {
  if (!audioContext) return;
  const now = audioContext.currentTime;
  fadeOutAudioLayer(musicLayer, audioContext);
  fadeOutAudioLayer(ambientLayer, audioContext);
  musicLayer = null;
  ambientLayer = null;

  for (const [element, gain] of [
    [musicTrackElement, musicTrackGain],
    [ambienceTrackElement, ambienceTrackGain],
  ] as const) {
    if (element) {
      element.pause();
      try {
        element.currentTime = 0;
      } catch {
        // Metadata may not have loaded yet.
      }
    }
    if (gain) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.055);
    }
  }
}

/** Releases audio resources when the app shell is disposed. */
export function disposeAudio(): void {
  stopAmbientMusic();
  if (!audioContext) return;
  const context = audioContext;
  for (const element of [musicTrackElement, ambienceTrackElement]) {
    if (!element) continue;
    element.onerror = null;
    element.pause();
    element.removeAttribute('src');
    element.load();
  }
  musicTrackSource?.disconnect();
  ambienceTrackSource?.disconnect();
  musicTrackGain?.disconnect();
  ambienceTrackGain?.disconnect();
  musicTrackElement = null;
  ambienceTrackElement = null;
  musicTrackSource = null;
  ambienceTrackSource = null;
  musicTrackGain = null;
  ambienceTrackGain = null;
  activeMediaTheme = null;
  audioContext = null;
  masterBus = null;
  musicBus = null;
  sfxBus = null;
  ambientBus = null;
  void context.close().catch(() => undefined);
}


export type GameCue = 'start' | 'handoff' | 'reveal' | 'night' | 'round' | 'vote' | 'result';

export interface GameCueNote {
  readonly frequency: number;
  readonly delay: number;
  readonly duration: number;
  readonly volume: number;
  readonly wave: OscillatorType;
}

const GAME_CUE_NOTES: Readonly<Record<GameCue, readonly GameCueNote[]>> = Object.freeze({
  start: [
    { frequency: 523.25, delay: 0, duration: 0.22, volume: 0.045, wave: 'sine' },
    { frequency: 659.25, delay: 0.11, duration: 0.26, volume: 0.04, wave: 'triangle' },
    { frequency: 783.99, delay: 0.23, duration: 0.42, volume: 0.04, wave: 'sine' },
  ],
  handoff: [
    { frequency: 493.88, delay: 0, duration: 0.14, volume: 0.022, wave: 'sine' },
    { frequency: 659.25, delay: 0.055, duration: 0.2, volume: 0.018, wave: 'triangle' },
  ],
  reveal: [
    { frequency: 392, delay: 0, duration: 0.18, volume: 0.035, wave: 'triangle' },
    { frequency: 587.33, delay: 0.09, duration: 0.25, volume: 0.032, wave: 'sine' },
    { frequency: 880, delay: 0.18, duration: 0.38, volume: 0.026, wave: 'sine' },
  ],
  night: [
    { frequency: 220, delay: 0, duration: 0.38, volume: 0.026, wave: 'sine' },
    { frequency: 164.81, delay: 0.14, duration: 0.48, volume: 0.022, wave: 'triangle' },
    { frequency: 110, delay: 0.29, duration: 0.62, volume: 0.018, wave: 'sine' },
  ],
  round: [
    { frequency: 329.63, delay: 0, duration: 0.16, volume: 0.024, wave: 'triangle' },
    { frequency: 440, delay: 0.08, duration: 0.19, volume: 0.023, wave: 'triangle' },
  ],
  vote: [
    { frequency: 440, delay: 0, duration: 0.13, volume: 0.028, wave: 'sine' },
    { frequency: 554.37, delay: 0.1, duration: 0.15, volume: 0.026, wave: 'triangle' },
    { frequency: 659.25, delay: 0.2, duration: 0.24, volume: 0.024, wave: 'sine' },
  ],
  result: [
    { frequency: 523.25, delay: 0, duration: 0.2, volume: 0.035, wave: 'sine' },
    { frequency: 659.25, delay: 0.1, duration: 0.22, volume: 0.033, wave: 'triangle' },
    { frequency: 783.99, delay: 0.2, duration: 0.28, volume: 0.03, wave: 'triangle' },
    { frequency: 1046.5, delay: 0.32, duration: 0.52, volume: 0.025, wave: 'sine' },
  ],
});

export function getGameCueNotes(cue: GameCue): readonly GameCueNote[] {
  return GAME_CUE_NOTES[cue];
}

/** Plays short original, locally synthesized cues for meaningful game phase changes. */
export function playGameCue(cue: GameCue, enabled = true): void {
  if (!enabled) return;
  try {
    const context = getAudioContext();
    if (!context || !sfxBus) return;
    const startAt = context.currentTime + 0.012;
    for (const note of getGameCueNotes(cue)) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const start = startAt + note.delay;
      const end = start + note.duration;
      oscillator.type = note.wave;
      oscillator.frequency.setValueAtTime(note.frequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(note.frequency * 0.985, end);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(note.volume, start + Math.min(0.025, note.duration * 0.2));
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(envelope);
      envelope.connect(sfxBus);
      oscillator.start(start);
      oscillator.stop(end + 0.025);
    }
  } catch {
    // Unsupported or locked audio never blocks a game action.
  }
}
