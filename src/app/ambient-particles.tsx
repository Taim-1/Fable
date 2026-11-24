import { useEffect, useRef, useState, type JSX } from 'react';
import {
  advanceParticlePool,
  createParticlePool,
  createWebGLParticleRenderer,
  drawCanvasParticles,
  getParticleBudget,
  type ParticlePalette,
  type ParticlePerformanceMode,
} from '@/engine/particle/particle-engine';

interface AmbientParticlesProps {
  readonly palette: ParticlePalette;
  readonly performanceMode: ParticlePerformanceMode;
  readonly reduceMotion: boolean;
  readonly disabled: boolean;
}

interface NavigatorCapabilities extends Navigator {
  readonly deviceMemory?: number;
}

export function AmbientParticles({
  palette,
  performanceMode,
  reduceMotion,
  disabled,
}: AmbientParticlesProps): JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement>(null);
  const [rendererName, setRendererName] = useState<'webgl2' | 'canvas2d' | 'none'>('none');

  useEffect(() => {
    const host = hostRef.current;
    const webglCanvas = webglCanvasRef.current;
    const fallbackCanvas = fallbackCanvasRef.current;
    if (!host || !webglCanvas || !fallbackCanvas) return;

    const capabilities = navigator as NavigatorCapabilities;
    const count = getParticleBudget(
      performanceMode,
      reduceMotion,
      disabled,
      capabilities.deviceMemory ?? 4,
      capabilities.hardwareConcurrency ?? 4,
    );
    if (count === 0) {
      setRendererName('none');
      return;
    }

    const context = fallbackCanvas.getContext('2d', { alpha: true });
    const webglRenderer = createWebGLParticleRenderer(webglCanvas);
    let activeRenderer = webglRenderer;
    setRendererName(webglRenderer ? 'webgl2' : context ? 'canvas2d' : 'none');

    const particlePalette: ParticlePalette = {
      primary: palette.primary,
      secondary: palette.secondary,
      accent: palette.accent,
    };
    const particles = createParticlePool(count);
    let width = 1;
    let height = 1;
    let previousTime = 0;
    let animationFrame = 0;
    let visible = !document.hidden;
    let disposed = false;
    const pixelRatio = Math.max(1, Math.min(1.5, window.devicePixelRatio || 1));

    const resize = (): void => {
      const bounds = host.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      const ratio = Math.max(1, Math.min(1.5, window.devicePixelRatio || 1));
      fallbackCanvas.width = Math.max(1, Math.floor(width * ratio));
      fallbackCanvas.height = Math.max(1, Math.floor(height * ratio));
      if (context) context.setTransform(ratio, 0, 0, ratio, 0, 0);
      activeRenderer?.resize(width, height, pixelRatio);
    };

    const draw = (time: number): void => {
      if (disposed || !visible) return;
      const seconds = time / 1000;
      if (!reduceMotion && previousTime > 0) {
        advanceParticlePool(particles, (time - previousTime) / 1000);
      }
      previousTime = time;
      if (activeRenderer) activeRenderer.draw(particles, seconds, particlePalette);
      else if (context) drawCanvasParticles(context, particles, width, height, seconds, particlePalette);
    };

    const animate = (time: number): void => {
      draw(time);
      if (!reduceMotion && visible && !disposed) animationFrame = window.requestAnimationFrame(animate);
    };

    const start = (): void => {
      if (disposed || !visible || animationFrame || count === 0) return;
      if (reduceMotion) {
        draw(0);
        return;
      }
      previousTime = 0;
      animationFrame = window.requestAnimationFrame(animate);
    };

    const stop = (): void => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    };

    const onVisibilityChange = (): void => {
      visible = !document.hidden;
      if (visible) start();
      else stop();
    };

    const onWebglLost = (event: Event): void => {
      event.preventDefault();
      activeRenderer?.dispose();
      activeRenderer = null;
      setRendererName(context ? 'canvas2d' : 'none');
      resize();
      draw(0);
    };

    resize();
    webglCanvas.addEventListener('webglcontextlost', onWebglLost, false);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(resize)
      : null;
    observer?.observe(host);
    if (!observer) window.addEventListener('resize', resize);
    start();

    return () => {
      disposed = true;
      stop();
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      webglCanvas.removeEventListener('webglcontextlost', onWebglLost);
      webglRenderer?.dispose();
      context?.clearRect(0, 0, width, height);
    };
  }, [disabled, palette.accent, palette.primary, palette.secondary, performanceMode, reduceMotion]);

  return (
    <div
      ref={hostRef}
      className="ambient-particles"
      data-testid="ambient-particles"
      data-renderer={rendererName}
      data-active={!disabled}
      aria-hidden="true"
    >
      <canvas ref={fallbackCanvasRef} className="ambient-particles__fallback"/>
      <canvas ref={webglCanvasRef} className="ambient-particles__webgl"/>
    </div>
  );
}
