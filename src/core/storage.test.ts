import { afterEach, describe, expect, it, vi } from 'vitest';
import { readStorage, removeStorage, writeStorage } from './storage';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('safe local storage boundary', () => {
  it('returns the supplied fallback when a key is missing', () => {
    expect(readStorage('missing', { enabled: true })).toEqual({ enabled: true });
  });

  it('returns the fallback instead of exposing malformed JSON', () => {
    localStorage.setItem('fable.v1.preferences', '{broken');
    expect(readStorage('preferences', 'defaults')).toBe('defaults');
  });

  it('round-trips valid structured values under the FABLE namespace', () => {
    const value = { language: 'ar', flags: ['sound', 'motion'] };
    writeStorage('preferences', value);
    expect(localStorage.getItem('fable.v1.preferences')).toBe(JSON.stringify(value));
    expect(readStorage('preferences', null)).toEqual(value);
  });

  it('keeps the app usable when storage reads are blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('Storage access denied'); },
      setItem: () => { throw new Error('Storage access denied'); },
      removeItem: () => { throw new Error('Storage access denied'); },
    });

    expect(readStorage('preferences', 'fallback')).toBe('fallback');
    expect(() => writeStorage('preferences', { language: 'en' })).not.toThrow();
    expect(() => removeStorage('preferences')).not.toThrow();
  });

  it('does not crash when a write exceeds quota or the value cannot be serialized', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); },
      removeItem: () => undefined,
    });
    const circular: { self?: unknown } = {};
    circular.self = circular;

    expect(() => writeStorage('large', 'x'.repeat(10_000))).not.toThrow();
    expect(() => writeStorage('circular', circular)).not.toThrow();
  });

  it('does not crash if a stored key cannot be removed', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => { throw new Error('Storage access denied'); },
    });
    expect(() => removeStorage('legacy')).not.toThrow();
  });
});
