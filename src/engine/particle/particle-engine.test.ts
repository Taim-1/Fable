import { describe, expect, it } from 'vitest';
import {
  PARTICLE_TYPES,
  advanceParticlePool,
  createParticlePool,
  getParticleBudget,
  hexColorToNormalizedRgb,
} from './particle-engine';

describe('Particle engine', () => {
  it('supports all twelve theme particle personalities', () => {
    expect(PARTICLE_TYPES).toHaveLength(12);
    expect(new Set(PARTICLE_TYPES).size).toBe(12);
  });

  it('selects a bounded pool for each performance profile', () => {
    expect(getParticleBudget('ultra', false, false, 8, 8)).toBe(96);
    expect(getParticleBudget('high', false, false, 8, 8)).toBe(68);
    expect(getParticleBudget('balanced', false, false, 8, 8)).toBe(38);
    expect(getParticleBudget('battery-saver', false, false, 8, 8)).toBe(12);
    expect(getParticleBudget('automatic', false, false, 2, 2)).toBe(16);
    expect(getParticleBudget('ultra', false, false, 2, 2)).toBe(18);
  });

  it('disables motion effects for reduced-motion and explicit safe mode', () => {
    expect(getParticleBudget('ultra', true, false, 8, 8)).toBe(16);
    expect(getParticleBudget('high', false, true, 8, 8)).toBe(0);
  });

  it('converts per-theme hex colors for the WebGL renderer', () => {
    expect(hexColorToNormalizedRgb('#FF8000')).toEqual([1, 128 / 255, 0]);
    expect(hexColorToNormalizedRgb('invalid')).toEqual([0.78, 0.53, 1]);
  });

  it('creates deterministic, bounded particles from an injected random source', () => {
    const pool = createParticlePool(24, () => 0.25);
    expect(pool).toHaveLength(24);
    expect(pool.every(particle =>
      particle.x >= -1 && particle.x <= 1
      && particle.y >= -1 && particle.y <= 1
      && particle.z >= 0.25 && particle.z <= 1
      && PARTICLE_TYPES.includes(particle.type),
    )).toBe(true);
  });

  it('updates particle depth and wraps particles that leave the scene', () => {
    const pool = createParticlePool(1, () => 0.5);
    const particle = pool[0];
    expect(particle).toBeDefined();
    if (!particle) return;
    particle.y = -1.0795;
    particle.rotationSpeed = 0.5;
    const previousRotation = particle.rotation;
    advanceParticlePool(pool, 0.03);
    expect(particle.y).toBeGreaterThan(1);
    expect(particle.rotation).not.toBe(previousRotation);
  });

  it('caps long frame deltas so a resumed tab cannot teleport particles', () => {
    const normal = createParticlePool(1, () => 0.4);
    const delayed = createParticlePool(1, () => 0.4);
    advanceParticlePool(normal, 0.05);
    advanceParticlePool(delayed, 10);
    expect(delayed[0]?.x).toBeCloseTo(normal[0]?.x ?? 0);
    expect(delayed[0]?.y).toBeCloseTo(normal[0]?.y ?? 0);
  });
});
