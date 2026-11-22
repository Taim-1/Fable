import { beforeEach, describe, expect, it } from 'vitest';
import { LocalStorageService } from './storage-service';

describe('LocalStorageService', () => {
  let service: LocalStorageService;
  beforeEach(() => { localStorage.clear(); service = new LocalStorageService(localStorage); });

  it('round-trips typed values', async () => {
    await service.set('fb_settings:theme', { theme: 'purpleGalaxy' });
    await expect(service.get<{ theme: string }>('fb_settings:theme')).resolves.toEqual({ theme: 'purpleGalaxy' });
  });

  it('returns null and removes corrupt JSON', async () => {
    localStorage.setItem('fb_settings:broken', '{not-json');
    await expect(service.get('fb_settings:broken')).resolves.toBeNull();
    expect(localStorage.getItem('fb_settings:broken')).toBeNull();
  });

  it('clears only the requested category', async () => {
    await service.set('fb_settings:theme', 'midnight');
    await service.set('fb_statistics:games', 3);
    await service.clearCategory('settings');
    await expect(service.get('fb_settings:theme')).resolves.toBeNull();
    await expect(service.get<number>('fb_statistics:games')).resolves.toBe(3);
  });

  it('uses memory when persistent storage is unavailable', async () => {
    const fallback = new LocalStorageService(null);
    await fallback.set('fb_presets:group', ['A', 'B']);
    await expect(fallback.get<string[]>('fb_presets:group')).resolves.toEqual(['A', 'B']);
  });
});
