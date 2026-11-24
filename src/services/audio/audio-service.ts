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
export function startAmbientMusic(): void {
  try {
    if (musicLayer || ambientLayer) return;
    const context = getAudioContext();
    if (!context || !musicBus || !ambientBus) return;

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
  } catch {
    stopAmbientMusic();
  }
}

export function stopAmbientMusic(): void {
  if (!audioContext) return;
  fadeOutAudioLayer(musicLayer, audioContext);
  fadeOutAudioLayer(ambientLayer, audioContext);
  musicLayer = null;
  ambientLayer = null;
}

/** Releases audio resources when the app shell is disposed. */
export function disposeAudio(): void {
  stopAmbientMusic();
  if (!audioContext) return;
  const context = audioContext;
  audioContext = null;
  masterBus = null;
  musicBus = null;
  sfxBus = null;
  ambientBus = null;
  void context.close().catch(() => undefined);
}
