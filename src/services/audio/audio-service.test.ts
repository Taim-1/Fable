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


describe('Game phase sound cues', () => {
  it('provides distinct, non-empty cues for all game phases', async () => {
    const { getGameCueNotes } = await import('./audio-service');
    const cues = ['start', 'handoff', 'reveal', 'night', 'round', 'vote', 'result'] as const;
    for (const cue of cues) {
      const notes = getGameCueNotes(cue);
      expect(notes.length).toBeGreaterThan(0);
      expect(notes.every(note => note.frequency > 0 && note.duration > 0 && note.volume > 0)).toBe(true);
    }
  });

  it('keeps the reveal and night palettes audibly distinct', async () => {
    const { getGameCueNotes } = await import('./audio-service');
    expect(getGameCueNotes('reveal').map(note => note.frequency))
      .not.toEqual(getGameCueNotes('night').map(note => note.frequency));
  });
});


describe('Offline theme media map', () => {
  it('resolves all theme-specific assets to local bundled files', async () => {
    const { getThemeMediaPaths } = await import('./audio-service');
    const paths = getThemeMediaPaths('royalGold');
    expect(paths.music).toBe('/packs/music/royalGold.wav');
    expect(paths.ambience).toBe('/packs/ambience/royalGold.wav');
    expect(paths.albedo).toBe('/packs/textures/royalGold-albedo.webp');
    expect(paths.normal).toBe('/packs/textures/royalGold-normal.webp');
    expect(paths.roughness).toBe('/packs/textures/royalGold-roughness.webp');
    expect(paths.emissive).toBe('/packs/textures/royalGold-emissive.webp');
  });

  it('falls back to the default theme for unsafe theme identifiers', async () => {
    const { getThemeMediaPaths } = await import('./audio-service');
    expect(getThemeMediaPaths('../remote')).toEqual(getThemeMediaPaths('purpleGalaxy'));
  });
});
