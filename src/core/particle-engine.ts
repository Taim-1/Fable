import type { PerformanceProfile } from '@/core/device-profile';

interface Particle {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly depth: number;
  readonly phase: number;
}

interface IParticleRenderer {
  readonly kind: 'webgl' | 'canvas2d';
  resize(width: number, height: number, dpr: number): void;
  render(timeSeconds: number): void;
  destroy(): void;
}

function makeParticles(count: number): readonly Particle[] {
  return Array.from({ length: count }, () => ({
    x: Math.random() * 2 - 1,
    y: Math.random() * 2 - 1,
    size: 1.4 + Math.random() * 3.8,
    depth: Math.random(),
    phase: Math.random() * Math.PI * 2,
  }));
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to allocate a particle shader.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const reason = gl.getShaderInfoLog(shader) || 'Unknown shader compilation error.';
    gl.deleteShader(shader);
    throw new Error(reason);
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext, vertexSource: string, fragmentSource: string): WebGLProgram {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!program) throw new Error('Unable to allocate the particle program.');
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const reason = gl.getProgramInfoLog(program) || 'Unknown shader link error.';
    gl.deleteProgram(program);
    throw new Error(reason);
  }
  return program;
}

class WebGLParticleRenderer implements IParticleRenderer {
  readonly kind = 'webgl' as const;
  private readonly gl: WebGLRenderingContext;
  private readonly program: WebGLProgram;
  private readonly buffer: WebGLBuffer;
  private readonly particles: readonly Particle[];
  private readonly locations: {
    position: number;
    size: number;
    depth: number;
    phase: number;
    time: WebGLUniformLocation;
    resolution: WebGLUniformLocation;
    color: WebGLUniformLocation;
  };

  constructor(private readonly canvas: HTMLCanvasElement, count: number, private readonly color: readonly [number, number, number]) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL is not available.');
    this.gl = gl;
    const vertexSource = [
      'attribute vec2 a_position;',
      'attribute float a_size;',
      'attribute float a_depth;',
      'attribute float a_phase;',
      'uniform float u_time;',
      'uniform vec2 u_resolution;',
      'varying float v_alpha;',
      'void main(){',
      '  float perspective = 1.0 / (0.78 + a_depth * 0.85);',
      '  float drift = sin(u_time * (0.10 + a_depth * 0.18) + a_phase) * 0.018;',
      '  float rise = mod(u_time * (0.012 + a_depth * 0.022) + a_phase * 0.05, 0.12);',
      '  vec2 p = a_position + vec2(drift, rise);',
      '  gl_Position = vec4(p.x, mod(p.y + 1.0, 2.0) - 1.0, a_depth * 0.6 - 0.3, 1.0);',
      '  gl_PointSize = a_size * perspective * (u_resolution.y / 720.0);',
      '  v_alpha = (0.18 + 0.32 * (0.5 + 0.5 * sin(u_time * 0.3 + a_phase))) * (1.0 - a_depth * 0.24);',
      '}',
    ].join('\n');
    const fragmentSource = [
      'precision mediump float;',
      'uniform vec3 u_color;',
      'varying float v_alpha;',
      'void main(){',
      '  vec2 uv = gl_PointCoord - vec2(0.5);',
      '  float distanceToCenter = length(uv);',
      '  float alpha = (1.0 - smoothstep(0.06, 0.5, distanceToCenter)) * v_alpha;',
      '  gl_FragColor = vec4(u_color, alpha);',
      '}',
    ].join('\n');
    this.program = createProgram(gl, vertexSource, fragmentSource);
    const buffer = gl.createBuffer();
    if (!buffer) throw new Error('Unable to allocate the particle buffer.');
    this.buffer = buffer;
    this.particles = makeParticles(count);

    const position = gl.getAttribLocation(this.program, 'a_position');
    const size = gl.getAttribLocation(this.program, 'a_size');
    const depth = gl.getAttribLocation(this.program, 'a_depth');
    const phase = gl.getAttribLocation(this.program, 'a_phase');
    const time = gl.getUniformLocation(this.program, 'u_time');
    const resolution = gl.getUniformLocation(this.program, 'u_resolution');
    const colorLocation = gl.getUniformLocation(this.program, 'u_color');
    if (position < 0 || size < 0 || depth < 0 || phase < 0 || !time || !resolution || !colorLocation) {
      throw new Error('The particle shader is missing a required variable.');
    }
    this.locations = { position, size, depth, phase, time, resolution, color: colorLocation };

    const vertices = new Float32Array(this.particles.length * 5);
    this.particles.forEach((particle, index) => {
      const offset = index * 5;
      vertices[offset] = particle.x;
      vertices[offset + 1] = particle.y;
      vertices[offset + 2] = particle.size;
      vertices[offset + 3] = particle.depth;
      vertices[offset + 4] = particle.phase;
    });

    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.useProgram(this.program);
    const stride = 5 * Float32Array.BYTES_PER_ELEMENT;
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(size);
    gl.vertexAttribPointer(size, 1, gl.FLOAT, false, stride, 2 * Float32Array.BYTES_PER_ELEMENT);
    gl.enableVertexAttribArray(depth);
    gl.vertexAttribPointer(depth, 1, gl.FLOAT, false, stride, 3 * Float32Array.BYTES_PER_ELEMENT);
    gl.enableVertexAttribArray(phase);
    gl.vertexAttribPointer(phase, 1, gl.FLOAT, false, stride, 4 * Float32Array.BYTES_PER_ELEMENT);
    gl.uniform3f(colorLocation, color[0], color[1], color[2]);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.clearColor(0, 0, 0, 0);
  }

  resize(width: number, height: number, dpr: number): void {
    const gl = this.gl;
    const pixelRatio = Math.max(1, dpr);
    this.canvas.width = Math.max(1, Math.round(width * pixelRatio));
    this.canvas.height = Math.max(1, Math.round(height * pixelRatio));
    this.canvas.style.width = width + 'px';
    this.canvas.style.height = height + 'px';
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);
    gl.uniform2f(this.locations.resolution, this.canvas.width, this.canvas.height);
  }

  render(timeSeconds: number): void {
    const gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.uniform1f(this.locations.time, timeSeconds);
    gl.drawArrays(gl.POINTS, 0, this.particles.length);
  }

  destroy(): void {
    this.gl.deleteBuffer(this.buffer);
    this.gl.deleteProgram(this.program);
  }
}

class Canvas2DParticleRenderer implements IParticleRenderer {
  readonly kind = 'canvas2d' as const;
  private readonly context: CanvasRenderingContext2D;
  private readonly particles: readonly Particle[];

  constructor(private readonly canvas: HTMLCanvasElement, count: number, private readonly color: string) {
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) throw new Error('Canvas2D is not available.');
    this.context = context;
    this.particles = makeParticles(count);
  }

  resize(width: number, height: number, dpr: number): void {
    const ratio = Math.max(1, dpr);
    this.canvas.width = Math.max(1, Math.round(width * ratio));
    this.canvas.height = Math.max(1, Math.round(height * ratio));
    this.canvas.style.width = width + 'px';
    this.canvas.style.height = height + 'px';
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  render(timeSeconds: number): void {
    const context = this.context;
    const width = this.canvas.clientWidth || 1;
    const height = this.canvas.clientHeight || 1;
    context.clearRect(0, 0, width, height);
    this.particles.forEach(particle => {
      const drift = Math.sin(timeSeconds * (0.1 + particle.depth * 0.18) + particle.phase) * 9;
      const rise = (timeSeconds * (2 + particle.depth * 4) + particle.phase * 9) % 46;
      const x = ((particle.x + 1) * 0.5) * width + drift;
      const y = ((particle.y + 1) * 0.5) * height - rise;
      context.globalAlpha = 0.16 + 0.22 * (0.5 + 0.5 * Math.sin(timeSeconds * .3 + particle.phase));
      context.fillStyle = this.color;
      context.beginPath();
      context.arc(x, (y + height) % height, particle.size * (1.2 - particle.depth * .35), 0, Math.PI * 2);
      context.fill();
    });
    context.globalAlpha = 1;
  }

  destroy(): void {
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}

export interface ParticleEngineOptions {
  readonly profile: PerformanceProfile;
  readonly reducedMotion: boolean;
  readonly color: string;
}

function parseHexColor(value: string): readonly [number, number, number] {
  const normalized = value.trim().replace('#', '');
  const hex = normalized.length === 3
    ? normalized.split('').map(part => part + part).join('')
    : normalized;
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return [0.65, 0.72, 1];
  return [
    Number.parseInt(hex.slice(0, 2), 16) / 255,
    Number.parseInt(hex.slice(2, 4), 16) / 255,
    Number.parseInt(hex.slice(4, 6), 16) / 255,
  ];
}

export class ParticleEngine {
  private renderer: IParticleRenderer;
  private canvas: HTMLCanvasElement;
  private frameId: number | null = null;
  private lastFrame = 0;
  private startTime = 0;
  private disposed = false;
  private readonly onResize = (): void => this.resize();

  constructor(canvas: HTMLCanvasElement, private readonly options: ParticleEngineOptions) {
    this.canvas = canvas;
    if (options.profile.renderer === 'webgl') {
      try {
        this.renderer = new WebGLParticleRenderer(canvas, options.profile.particleCount, parseHexColor(options.color));
      } catch {
        // A failed shader or lost context falls back to the same particle model in Canvas2D.
        const fallbackCanvas = document.createElement('canvas');
        fallbackCanvas.className = canvas.className;
        fallbackCanvas.setAttribute('aria-hidden', 'true');
        canvas.replaceWith(fallbackCanvas);
        this.canvas = fallbackCanvas;
        this.renderer = new Canvas2DParticleRenderer(fallbackCanvas, Math.min(42, options.profile.particleCount), options.color);
      }
    } else {
      this.renderer = new Canvas2DParticleRenderer(canvas, options.profile.particleCount, options.color);
    }
  }

  start(): void {
    this.resize();
    window.addEventListener('resize', this.onResize, { passive: true });
    if (this.options.reducedMotion || this.options.profile.frameRate <= 0) {
      this.renderer.render(0);
      return;
    }
    this.startTime = performance.now();
    const frame = (timestamp: number): void => {
      if (this.disposed) return;
      const interval = 1000 / this.options.profile.frameRate;
      if (timestamp - this.lastFrame >= interval) {
        this.lastFrame = timestamp;
        this.renderer.render((timestamp - this.startTime) / 1000);
      }
      this.frameId = window.requestAnimationFrame(frame);
    };
    this.frameId = window.requestAnimationFrame(frame);
  }

  private resize(): void {
    const bounds = this.canvas.parentElement?.getBoundingClientRect();
    const width = Math.max(1, bounds?.width ?? window.innerWidth);
    const height = Math.max(1, bounds?.height ?? window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.options.profile.maxDpr);
    this.renderer.resize(width, height, dpr);
    if (this.options.reducedMotion) this.renderer.render(0);
  }

  dispose(): void {
    this.disposed = true;
    if (this.frameId !== null) window.cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.destroy();
  }
}
