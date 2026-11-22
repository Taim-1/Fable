import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useLocalization } from '@/hooks/use-localization';

describe('useLocalization store bridge', () => {
  it('mirrors language changes and exposes localized text', async () => {
    const { result } = renderHook(() => useLocalization());

    await act(async () => {
      await result.current.initialize();
      await result.current.setLanguage('ar');
    });

    expect(result.current.language).toBe('ar');
    expect(result.current.direction).toBe('rtl');
    expect(result.current.t('home.kicker')).toBe('الطاولة إلكم');
  });
});
