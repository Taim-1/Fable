import { describe, expect, it } from 'vitest';
import { PRIVATE_REVEAL_TIMEOUT_MS } from './private-reveal';

describe('private reveal safety window', () => {
  it('automatically conceals private cards after a short viewing window', () => {
    expect(PRIVATE_REVEAL_TIMEOUT_MS).toBe(8_000);
  });
});
