let audioContext: AudioContext | null = null;

export function playUiSound(enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;

  try {
    const Constructor = window.AudioContext;
    if (!Constructor) return;
    audioContext ??= new Constructor();
    if (audioContext.state === 'suspended') void audioContext.resume();

    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(620, now);
    oscillator.frequency.exponentialRampToValueAtTime(880, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.022, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.1);
  } catch {
    // Audio is optional; gameplay must never depend on it.
  }
}
