let audioContext: AudioContext | null = null;

export function playUiSound(enabled = true): void {
  if (!enabled || typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return;

  try {
    audioContext ??= new window.AudioContext();
    const context = audioContext;
    if (context.state === 'suspended') void context.resume().catch(() => undefined);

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
