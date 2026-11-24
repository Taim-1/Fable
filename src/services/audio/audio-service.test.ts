import { describe, expect, it } from 'vitest';
import { DEFAULT_AUDIO_MIX, normalizeAudioMix } from './audio-service';

describe('Audio mix', () => {
  it('uses the documented default channel levels', () => {
    expect(normalizeAudioMix({})).toEqual(DEFAULT_AUDIO_MIX);
  });

  it('clamps every independent channel to a safe 0–1 range', () => {
    expect(normalizeAudioMix({
      master: 1.7,
      music: -0.2,
      sfx: 0.42,
      ambient: Number.NaN,
    })).toEqual({
      master: 1,
      music: 0,
      sfx: 0.42,
      ambient: DEFAULT_AUDIO_MIX.ambient,
    });
  });
});
