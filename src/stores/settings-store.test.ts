import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSettings } from '@/hooks/use-settings';
import { settingsEngine } from './settings-store';

describe('useSettings store bridge', () => {
  it('mirrors engine settings and exposes settings actions', async () => {
    const { result } = renderHook(() => useSettings());

    await act(async () => {
      await result.current.initialize();
      await result.current.setVolume('sfx', 0.31);
      await result.current.updateAccessibility({ highContrast: true });
      await result.current.setMasterMuted(true);
      await result.current.setMasterMuted(false);
    });

    expect(result.current.settings.sound.sfxVolume).toBe(0.31);
    expect(result.current.settings.accessibility.highContrast).toBe(true);
    expect(result.current.initialized).toBe(true);
    expect(settingsEngine.getSnapshot().settings.sound.masterMuted).toBe(false);
  });
});
