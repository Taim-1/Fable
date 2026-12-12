import { useEffect, useRef } from 'react';
import type { PerformanceMode } from '@/domain/types';
import { detectDeviceProfile, resolvePerformanceProfile } from '@/core/device-profile';
import { ParticleEngine } from '@/core/particle-engine';

interface Props {
  readonly color: string;
  readonly mode: PerformanceMode;
  readonly reducedMotion: boolean;
  readonly className?: string;
}

export function ParticleField({ color, mode, reducedMotion, className = '' }: Props): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const device = detectDeviceProfile();
    const profile = resolvePerformanceProfile(mode, device);
    const engine = new ParticleEngine(canvas, {
      profile,
      reducedMotion: reducedMotion || device.reducedMotion,
      color,
    });
    engine.start();
    canvas.dataset.renderer = profile.renderer;
    canvas.dataset.quality = mode;
    return () => engine.dispose();
  }, [color, mode, reducedMotion]);

  return <canvas ref={canvasRef} className={['particle-field', className].filter(Boolean).join(' ')} aria-hidden="true" />;
}
