let audioContext: AudioContext | null = null;
let ambientMaster: GainNode | null = null;
let ambientOscillators: OscillatorNode[] = [];

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null;
  audioContext ??= new window.AudioContext();
  if (audioContext.state === 'suspended') void audioContext.resume().catch(() => undefined);
  return audioContext;
}

export function playUiSound(enabled = true): void {
  if (!enabled) return;
  try {
    const context = getAudioContext();
    if (!context) return;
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
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.1);
  } catch {
    // Audio is an enhancement; unsupported devices remain fully usable.
  }
}

/**
 * Starts a quiet, locally generated ambient chord.
 * It uses Web Audio only: no network, downloads, or audio permissions.
 * Call from a user gesture so browsers can unlock audio playback.
 */
export function startAmbientMusic(): void {
  try {
    if (ambientMaster) return;
    const context = getAudioContext();
    if (!context) return;

    const master = context.createGain();
    const now = context.currentTime;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.075, now + 2.2);
    master.connect(context.destination);

    const voices: Array<{ frequency: number; gain: number; type: OscillatorType }> = [
      { frequency: 110, gain: 0.2, type: 'sine' },
      { frequency: 164.81, gain: 0.13, type: 'sine' },
      { frequency: 220, gain: 0.09, type: 'triangle' },
      { frequency: 261.63, gain: 0.055, type: 'sine' },
    ];

    const oscillators = voices.map(voice => {
      const oscillator = context.createOscillator();
      const level = context.createGain();
      oscillator.type = voice.type;
      oscillator.frequency.setValueAtTime(voice.frequency, now);
      level.gain.setValueAtTime(voice.gain, now);
      oscillator.connect(level);
      level.connect(master);
      oscillator.start(now);
      return oscillator;
    });

    ambientMaster = master;
    ambientOscillators = oscillators;
  } catch {
    stopAmbientMusic();
  }
}

export function stopAmbientMusic(): void {
  if (!ambientMaster || !audioContext) return;
  const master = ambientMaster;
  const oscillators = ambientOscillators;
  const now = audioContext.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
  for (const oscillator of oscillators) {
    try {
      oscillator.stop(now + 0.5);
    } catch {
      // An oscillator may already have stopped.
    }
  }
  ambientMaster = null;
  ambientOscillators = [];
}
