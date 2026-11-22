import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useTheme } from '@/hooks/use-theme';
import { themeEngine } from './theme-store';

describe('useTheme store bridge', () => {
  afterEach(async () => {
    await themeEngine.setTheme('purpleGalaxy');
  });

  it('exposes the selected theme tokens and mirrors engine updates', async () => {
    const { result } = renderHook(() => useTheme());

    await act(async () => {
      await result.current.initialize();
      await result.current.setTheme('iceCrystal');
    });

    expect(result.current.themeId).toBe('iceCrystal');
    expect(result.current.theme.colors.primary).toBe('#48CAE4');
    expect(result.current.initialized).toBe(true);
  });
});
