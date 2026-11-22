import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useNavigation } from '@/hooks/use-navigation';
import { navigationEngine } from './navigation-store';

describe('useNavigation store bridge', () => {
  it('mirrors screen and modal transitions to React subscribers', async () => {
    const { result } = renderHook(() => useNavigation());

    await act(async () => {
      await result.current.initialize();
      result.current.push('settings');
      result.current.presentModal('confirm');
    });

    expect(result.current.currentScreen?.screenId).toBe('settings');
    expect(result.current.currentModal?.modalId).toBe('confirm');
    expect(result.current.canGoBack()).toBe(true);

    await act(async () => {
      result.current.pop();
      result.current.pop();
    });

    expect(result.current.currentScreen?.screenId).toBe('home');
    expect(result.current.modalStack).toHaveLength(0);

    await act(async () => {
      navigationEngine.reset('home');
    });
  });
});
