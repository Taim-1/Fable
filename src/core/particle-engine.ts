import type { PerformanceProfile } from '@/core/device-profile';

interface Particle {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly size: number;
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
    x: (Math.random() * 2 - 1) * 3.6,
    y: (Math.random() * 2 - 1) * 2.4,
    z: -1.2 - Math.random() * 5.2,
    size: 1.0 + Math.random() * 2.8,
    phase: Math.random() * Math.PI * 2,
  }));
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to allocate a 3D world shader.');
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
  if (!program) throw new Error('Unable to allocate the 3D world program.');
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

const WORLD_VERTEX_SHADER = [
  'attribute vec2 a_position;',
  'varying vec2 v_uv;',
  'void main(){',
  '  v_uv = a_position * 0.5 + 0.5;',
  '  gl_Position = vec4(a_position, 0.0, 1.0);',
  '}',
].join('\n');

/**
 * Ray/sphere and ray/ring intersections create actual perspective 3D geometry in
 * the fragment shader. The planet is lit in view space and the ring is shaded
 * using its surface normal, rather than faking depth with a flat gradient.
 */
const WORLD_FRAGMENT_SHADER = [
  'precision mediump float;',
  'uniform vec2 u_resolution;',
  'uniform float u_time;',
  'uniform vec3 u_accent;',
  'varying vec2 v_uv;',
  'float hash31(vec3 p){',
  '  p = fract(p * 0.1031);',
  '  p += dot(p, p.yzx + 33.33);',
  '  return fract((p.x + p.y) * p.z);',
  '}',
  'vec3 rotateY(vec3 p, float a){',
  '  float c = cos(a); float s = sin(a);',
  '  return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);',
  '}',
  'void main(){',
  '  vec2 screen = v_uv * 2.0 - 1.0;',
  '  float aspect = u_resolution.x / max(1.0, u_resolution.y);',
  '  screen.x *= aspect;',
  '  vec3 ro = vec3(0.0,0.0,0.0);',
  '  vec3 rd = normalize(vec3(screen * 0.78, -1.48));',
  '  vec3 color = mix(vec3(0.025,0.035,0.085),vec3(0.13,0.075,0.20),smoothstep(-0.9,1.0,screen.y));',
  '  float haze = exp(-abs(screen.y + 0.24) * 5.0) * (0.10 + 0.04*sin(u_time*0.12));',
  '  color += vec3(0.17,0.13,0.31) * haze;',
  '  float alpha = 0.12 + haze * 0.28;',
  '  vec3 center = vec3(0.58,0.12,-3.18);',
  '  vec3 ringNormal = normalize(vec3(-0.20,0.76,0.62));',
  '  float denominator = dot(rd,ringNormal);',
  '  float ringT = 100.0;',
  '  if(abs(denominator)>0.0001){',
  '    ringT = dot(center-ro,ringNormal)/denominator;',
  '    vec3 ringPoint = ro + rd*ringT;',
  '    vec3 ringDelta = ringPoint-center;',
  '    float radial = length(ringDelta-ringNormal*dot(ringDelta,ringNormal));',
  '    if(ringT>0.0 && radial>0.76 && radial<1.38){',
  '      float band = 0.5 + 0.5*sin(radial*78.0 + sin(radial*13.0)*2.0);',
  '      float edge = smoothstep(0.76,0.84,radial)*(1.0-smoothstep(1.28,1.38,radial));',
  '      vec3 ringColor = mix(vec3(0.34,0.28,0.57),u_accent,0.30+0.24*band);',
  '      color = mix(color,ringColor,edge*0.62);',
  '      alpha = max(alpha,edge*0.5);',
  '    }',
  '  }',
  '  vec3 sphereCenter = rotateY(center,u_time*0.018);',
  '  vec3 oc = ro-sphereCenter;',
  '  float b = dot(oc,rd);',
  '  float c = dot(oc,oc)-0.58*0.58;',
  '  float discriminant = b*b-c;',
  '  if(discriminant>0.0){',
  '    float t = -b-sqrt(discriminant);',
  '    if(t>0.0 && t<ringT){',
  '      vec3 p = ro + rd*t;',
  '      vec3 normal = normalize(p-sphereCenter);',
  '      vec3 lightDirection = normalize(vec3(-0.55,0.68,0.74));',
  '      float diffuse = max(dot(normal,lightDirection),0.0);',
  '      float rim = pow(1.0-max(dot(-rd,normal),0.0),2.6);',
  '      float continents = sin(normal.x*17.0 + sin(normal.y*12.0))*sin(normal.z*18.0 + u_time*0.025);',
  '      float clouds = smoothstep(-0.24,0.72,continents);',
  '      vec3 base = mix(vec3(0.085,0.12,0.26),u_accent,0.32+0.20*clouds);',
  '      base += vec3(0.10,0.13,0.24)*clouds;',
  '      vec3 lit = base*(0.24+0.82*diffuse)+u_accent*rim*0.50;',
  '      float terminator = smoothstep(-0.52,0.32,dot(normal,lightDirection));',
  '      color = mix(color,lit,0.92);',
  '      color += u_accent*rim*0.18;',
  '      alpha = max(alpha,0.84*terminator+0.26);',
  '    }',
  '  }',
  '  vec3 moonCenter = vec3(-0.78,0.47,-2.45);',
  '  vec3 moonOc = ro-moonCenter;',
  '  float moonB = dot(moonOc,rd);',
  '  float moonC = dot(moonOc,moonOc)-0.105*0.105;',
  '  float moonD = moonB*moonB-moonC;',
  '  if(moonD>0.0){',
  '    float moonT = -moonB-sqrt(moonD);',
  '    if(moonT>0.0){',
  '      vec3 moonNormal = normalize(ro+rd*moonT-moonCenter);',
  '      float moonLight = max(dot(moonNormal,normalize(vec3(-0.3,0.8,0.7))),0.0);',
  '      color = mix(color,vec3(0.55,0.61,0.88)*(0.25+moonLight*0.85),0.82);',
  '      alpha = max(alpha,0.48);',
  '    }',
  '  }',
  '  float starHash = hash31(vec3(floor(screen*vec2(210.0,140.0)),floor(u_time*0.1)));',
  '  float stars = smoothstep(0.996,1.0,starHash);',
  '  color += vec3(0.70,0.73,1.0)*stars*0.60;',
  '  alpha = clamp(alpha,0.0,0.92);',
  '  gl_FragColor = vec4(color,alpha);',
  '}',
].join('\n');

const STAR_VERTEX_SHADER = [
  'attribute vec3 a_position;',
  'attribute float a_size;',
  'attribute float a_phase;',
  'uniform float u_time;',
  'uniform vec2 u_resolution;',
  'varying float v_alpha;',
  'void main(){',
  '  float angle = u_time*0.018 + a_phase*0.025;',
  '  float c = cos(angle); float s = sin(angle);',
  '  vec3 p = vec3(a_position.x*c-a_position.z*s,a_position.y,a_position.x*s+a_position.z*c);',
  '  float tilt = sin(u_time*0.012)*0.08;',
  '  float py = p.y*cos(tilt)-p.z*sin(tilt);',
  '  float pz = p.y*sin(tilt)+p.z*cos(tilt);',
  '  float depth = max(0.70,5.5-pz);',
  '  float aspect = u_resolution.x/max(1.0,u_resolution.y);',
  '  vec2 projected = vec2(p.x,py)*1.48/depth;',
  '  gl_Position = vec4(projected.x/aspect,projected.y,0.0,1.0);',
  '  gl_PointSize = clamp(a_size*(u_resolution.y/720.0)*2.1/depth,1.0,6.0);',
  '  v_alpha = (0.22+0.55*(0.5+0.5*sin(u_time*0.65+a_phase)))*(1.0-clamp(pz/5.5,0.0,0.5));',
  '}',
].join('\n');

const STAR_FRAGMENT_SHADER = [
  'precision mediump float;',
  'uniform vec3 u_color;',
  'varying float v_alpha;',
  'void main(){',
  '  vec2 uv=gl_PointCoord-vec2(0.5);',
  '  float d=length(uv);',
  '  float glow=1.0-smoothstep(0.04,0.5,d);',
  '  gl_FragColor=vec4(u_color,glow*v_alpha);',
  '}',
].join('\n');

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

class WebGLWorldRenderer implements IParticleRenderer {
  readonly kind = 'webgl' as const;
  private readonly gl: WebGLRenderingContext;
  private readonly worldProgram: WebGLProgram;
  private readonly starProgram: WebGLProgram;
  private readonly worldBuffer: WebGLBuffer;
  private readonly starBuffer: WebGLBuffer;
  private readonly particles: readonly Particle[];
  private readonly accent: readonly [number, number, number];
  private readonly worldLocations: {
    position: number;
    time: WebGLUniformLocation;
    resolution: WebGLUniformLocation;
    accent: WebGLUniformLocation;
  };
  private readonly starLocations: {
    position: number;
    size: number;
    phase: number;
    time: WebGLUniformLocation;
    resolution: WebGLUniformLocation;
    color: WebGLUniformLocation;
  };

  constructor(private readonly canvas: HTMLCanvasElement, count: number, color: string) {
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
      premultipliedAlpha: true,
    });
    if (!gl) throw new Error('WebGL is not available.');
    this.gl = gl;
    this.accent = parseHexColor(color);
    this.worldProgram = createProgram(gl, WORLD_VERTEX_SHADER, WORLD_FRAGMENT_SHADER);
    this.starProgram = createProgram(gl, STAR_VERTEX_SHADER, STAR_FRAGMENT_SHADER);

    const worldBuffer = gl.createBuffer();
    const starBuffer = gl.createBuffer();
    if (!worldBuffer || !starBuffer) throw new Error('Unable to allocate the 3D scene buffers.');
    this.worldBuffer = worldBuffer;
    this.starBuffer = starBuffer;
    this.particles = makeParticles(count);

    const worldPosition = gl.getAttribLocation(this.worldProgram, 'a_position');
    const worldTime = gl.getUniformLocation(this.worldProgram, 'u_time');
    const worldResolution = gl.getUniformLocation(this.worldProgram, 'u_resolution');
    const worldAccent = gl.getUniformLocation(this.worldProgram, 'u_accent');
    const starPosition = gl.getAttribLocation(this.starProgram, 'a_position');
    const starSize = gl.getAttribLocation(this.starProgram, 'a_size');
    const starPhase = gl.getAttribLocation(this.starProgram, 'a_phase');
    const starTime = gl.getUniformLocation(this.starProgram, 'u_time');
    const starResolution = gl.getUniformLocation(this.starProgram, 'u_resolution');
    const starColor = gl.getUniformLocation(this.starProgram, 'u_color');

    if (
      worldPosition < 0 || !worldTime || !worldResolution || !worldAccent
      || starPosition < 0 || starSize < 0 || starPhase < 0
      || !starTime || !starResolution || !starColor
    ) {
      throw new Error('The 3D scene shader is missing a required variable.');
    }

    this.worldLocations = { position: worldPosition, time: worldTime, resolution: worldResolution, accent: worldAccent };
    this.starLocations = {
      position: starPosition,
      size: starSize,
      phase: starPhase,
      time: starTime,
      resolution: starResolution,
      color: starColor,
    };

    gl.bindBuffer(gl.ARRAY_BUFFER, this.worldBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const vertices = new Float32Array(this.particles.length * 5);
    this.particles.forEach((particle, index) => {
      const offset = index * 5;
      vertices[offset] = particle.x;
      vertices[offset + 1] = particle.y;
      vertices[offset + 2] = particle.z;
      vertices[offset + 3] = particle.size;
      vertices[offset + 4] = particle.phase;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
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
  }

  render(timeSeconds: number): void {
    const gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.worldProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.worldBuffer);
    gl.enableVertexAttribArray(this.worldLocations.position);
    gl.vertexAttribPointer(this.worldLocations.position, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(this.worldLocations.time, timeSeconds);
    gl.uniform2f(this.worldLocations.resolution, this.canvas.width, this.canvas.height);
    gl.uniform3f(this.worldLocations.accent, this.accent[0], this.accent[1], this.accent[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(this.starProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starBuffer);
    const stride = 5 * Float32Array.BYTES_PER_ELEMENT;
    gl.enableVertexAttribArray(this.starLocations.position);
    gl.vertexAttribPointer(this.starLocations.position, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.starLocations.size);
    gl.vertexAttribPointer(this.starLocations.size, 1, gl.FLOAT, false, stride, 3 * Float32Array.BYTES_PER_ELEMENT);
    gl.enableVertexAttribArray(this.starLocations.phase);
    gl.vertexAttribPointer(this.starLocations.phase, 1, gl.FLOAT, false, stride, 4 * Float32Array.BYTES_PER_ELEMENT);
    gl.uniform1f(this.starLocations.time, timeSeconds);
    gl.uniform2f(this.starLocations.resolution, this.canvas.width, this.canvas.height);
    gl.uniform3f(this.starLocations.color, this.accent[0], this.accent[1], this.accent[2]);
    gl.drawArrays(gl.POINTS, 0, this.particles.length);
  }

  destroy(): void {
    this.gl.deleteBuffer(this.worldBuffer);
    this.gl.deleteBuffer(this.starBuffer);
    this.gl.deleteProgram(this.worldProgram);
    this.gl.deleteProgram(this.starProgram);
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
      const depth = Math.max(.7, 5.5 - particle.z);
      const drift = Math.sin(timeSeconds * .12 + particle.phase) * 8 / depth;
      const rise = (timeSeconds * (2 + particle.size) + particle.phase * 9) % 46;
      const x = width * .5 + particle.x / depth * width * .28 + drift;
      const y = height * .5 + particle.y / depth * height * .3 - rise;
      context.globalAlpha = .12 + .2 * (.5 + .5 * Math.sin(timeSeconds * .3 + particle.phase));
      context.fillStyle = this.color;
      context.beginPath();
      context.arc(x, (y + height) % height, particle.size * (1.2 / depth), 0, Math.PI * 2);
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

export class ParticleEngine {
  private renderer: IParticleRenderer;
  private canvas: HTMLCanvasElement;
  private readonly originalCanvas: HTMLCanvasElement;
  private frameId: number | null = null;
  private lastFrame = 0;
  private startTime = 0;
  private disposed = false;
  private started = false;
  private readonly onResize = (): void => this.resize();
  private readonly onVisibility = (): void => this.syncVisibility();
  private readonly onWebGLContextLost = (event: Event): void => {
    event.preventDefault();
    if (this.disposed || this.renderer.kind !== 'webgl') return;

    // A lost WebGL context cannot recover this renderer reliably. Switch to a
    // sibling Canvas2D canvas so the original React-owned canvas can stay mounted.
    this.renderer.destroy();
    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.className = this.originalCanvas.className;
    fallbackCanvas.setAttribute('aria-hidden', 'true');
    fallbackCanvas.dataset.renderer = 'canvas2d';
    fallbackCanvas.dataset.quality = this.originalCanvas.dataset.quality ?? '';
    this.originalCanvas.after(fallbackCanvas);
    this.originalCanvas.style.display = 'none';
    this.canvas = fallbackCanvas;
    this.renderer = new Canvas2DParticleRenderer(
      fallbackCanvas,
      Math.min(42, this.options.profile.particleCount),
      this.options.color,
    );
    this.resize();
    if (this.options.reducedMotion) this.renderer.render(0);
  };

  constructor(canvas: HTMLCanvasElement, private readonly options: ParticleEngineOptions) {
    this.canvas = canvas;
    this.originalCanvas = canvas;
    if (options.profile.renderer === 'webgl') {
      try {
        this.renderer = new WebGLWorldRenderer(canvas, options.profile.particleCount, options.color);
        this.originalCanvas.addEventListener('webglcontextlost', this.onWebGLContextLost);
      } catch {
        // Keep React's original canvas mounted; draw the compatible 2D fallback beside it.
        const fallbackCanvas = document.createElement('canvas');
        fallbackCanvas.className = canvas.className;
        fallbackCanvas.setAttribute('aria-hidden', 'true');
        canvas.after(fallbackCanvas);
        canvas.style.display = 'none';
        this.canvas = fallbackCanvas;
        this.renderer = new Canvas2DParticleRenderer(fallbackCanvas, Math.min(42, options.profile.particleCount), options.color);
      }
    } else {
      this.renderer = new Canvas2DParticleRenderer(canvas, options.profile.particleCount, options.color);
    }
  }

  start(): void {
    if (this.started || this.disposed) return;
    this.started = true;
    this.resize();
    window.addEventListener('resize', this.onResize, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibility);
    if (this.options.reducedMotion || this.options.profile.frameRate <= 0) {
      this.renderer.render(0);
      return;
    }
    this.startTime = performance.now();
    this.syncVisibility();
  }

  private syncVisibility(): void {
    if (!this.started || this.disposed || this.options.reducedMotion) return;
    if (document.visibilityState === 'hidden') {
      if (this.frameId !== null) window.cancelAnimationFrame(this.frameId);
      this.frameId = null;
      return;
    }
    if (this.frameId !== null) return;
    const frame = (timestamp: number): void => {
      if (this.disposed || document.visibilityState === 'hidden') {
        this.frameId = null;
        return;
      }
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
    // This canvas is fixed to the viewport; app content may be much taller than one screen.
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.options.profile.maxDpr);
    this.renderer.resize(width, height, dpr);
    if (this.options.reducedMotion) this.renderer.render(0);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.frameId !== null) window.cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.originalCanvas.removeEventListener('webglcontextlost', this.onWebGLContextLost);
    this.renderer.destroy();
    if (this.canvas !== this.originalCanvas) {
      this.canvas.remove();
      this.originalCanvas.style.removeProperty('display');
    }
  }
}
