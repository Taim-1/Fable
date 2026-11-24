export const PARTICLE_TYPES = [
  'star',
  'spark',
  'dust',
  'orb',
  'bubble',
  'leaf',
  'snow',
  'ember',
  'rain',
  'comet',
  'glint',
  'smoke',
] as const;

export type ParticleType = typeof PARTICLE_TYPES[number];
export type ParticlePerformanceMode = 'ultra' | 'high' | 'balanced' | 'battery-saver' | 'automatic';

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  rotation: number;
  rotationSpeed: number;
  type: ParticleType;
}

export interface ParticlePalette {
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
}

export interface ParticleRenderer {
  resize(width: number, height: number, pixelRatio: number): void;
  draw(particles: readonly Particle[], timeSeconds: number, palette: ParticlePalette): void;
  dispose(): void;
}

export type RandomSource = () => number;

const PARTICLE_TYPE_INDEX: Readonly<Record<ParticleType, number>> = Object.freeze(
  Object.fromEntries(PARTICLE_TYPES.map((type, index) => [type, index])) as Record<ParticleType, number>,
);

export function hexColorToNormalizedRgb(value: string): [number, number, number] {
  const candidate = value.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(candidate)) return [0.78, 0.53, 1];
  return [
    Number.parseInt(candidate.slice(0, 2), 16) / 255,
    Number.parseInt(candidate.slice(2, 4), 16) / 255,
    Number.parseInt(candidate.slice(4, 6), 16) / 255,
  ];
}

function safeRandom(random: RandomSource): number {
  const value = random();
  return Number.isFinite(value) ? Math.max(0, Math.min(0.999999, value)) : 0.5;
}

/** Selects a small, device-aware pool. Reduced motion keeps a static scene. */
export function getParticleBudget(
  mode: ParticlePerformanceMode,
  reduceMotion: boolean,
  disabled: boolean,
  deviceMemory = 4,
  hardwareConcurrency = 4,
): number {
  if (disabled) return 0;

  const profileBudget: Record<ParticlePerformanceMode, number> = {
    ultra: 96,
    high: 68,
    balanced: 38,
    'battery-saver': 12,
    automatic: deviceMemory <= 2 || hardwareConcurrency <= 2 ? 16 : deviceMemory <= 4 ? 34 : 60,
  };
  const deviceLimit = deviceMemory <= 2 || hardwareConcurrency <= 2
    ? 18
    : deviceMemory <= 4 || hardwareConcurrency <= 4
      ? 54
      : 96;
  const selected = Math.min(profileBudget[mode], deviceLimit);
  return reduceMotion ? Math.min(selected, 16) : selected;
}

export function createParticlePool(
  count: number,
  random: RandomSource = Math.random,
): Particle[] {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.min(120, Math.floor(count))) : 0;
  return Array.from({ length: safeCount }, () => {
    const pick = (max: number): number => safeRandom(random) * max;
    const typeIndex = Math.floor(pick(PARTICLE_TYPES.length));
    return {
      x: pick(2) - 1,
      y: pick(2) - 1,
      z: 0.25 + pick(0.75),
      vx: (safeRandom(random) - 0.5) * 0.035,
      vy: 0.008 + pick(0.045),
      size: 1.5 + pick(4),
      phase: pick(Math.PI * 2),
      rotation: pick(Math.PI * 2),
      rotationSpeed: (safeRandom(random) - 0.5) * 0.8,
      type: PARTICLE_TYPES[typeIndex] ?? 'star',
    };
  });
}

/** Advances normalized 3D particle coordinates with a capped frame delta. */
export function advanceParticlePool(particles: Particle[], deltaSeconds: number): void {
  const delta = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.05, deltaSeconds)) : 0;
  if (delta === 0) return;

  for (const particle of particles) {
    const depthScale = 0.35 + particle.z * 0.9;
    particle.x += particle.vx * depthScale * delta;
    particle.y -= particle.vy * depthScale * delta;
    particle.rotation += particle.rotationSpeed * delta;

    if (particle.y < -1.08) {
      particle.y = 1.08;
      particle.x = particle.x > 1 ? -1 : particle.x < -1 ? 1 : particle.x;
    }
    if (particle.x > 1.08) particle.x = -1.08;
    if (particle.x < -1.08) particle.x = 1.08;
  }
}

function drawStar(
  context: CanvasRenderingContext2D,
  radius: number,
  points = 4,
): void {
  context.beginPath();
  for (let index = 0; index < points * 2; index += 1) {
    const angle = (index * Math.PI) / points - Math.PI / 2;
    const distance = index % 2 === 0 ? radius : radius * 0.28;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
  context.fill();
}

/** Canvas2D compatibility renderer with individual shapes for all 12 types. */
export function drawCanvasParticles(
  context: CanvasRenderingContext2D,
  particles: readonly Particle[],
  width: number,
  height: number,
  timeSeconds: number,
  palette: ParticlePalette,
): void {
  context.clearRect(0, 0, width, height);
  context.save();
  context.globalCompositeOperation = 'lighter';

  for (const particle of particles) {
    const x = ((particle.x + 1) / 2) * width;
    const y = ((particle.y + 1) / 2) * height;
    const depth = 0.35 + particle.z * 0.85;
    const size = particle.size * depth;
    const pulse = 0.56 + Math.sin(timeSeconds * 0.8 + particle.phase) * 0.22;
    context.save();
    context.translate(x, y);
    context.rotate(particle.rotation);
    context.globalAlpha = pulse * depth;
    context.fillStyle = particle.phase > Math.PI ? palette.accent : palette.primary;
    context.strokeStyle = particle.phase > Math.PI ? palette.secondary : palette.accent;
    context.lineWidth = Math.max(0.6, size * 0.2);
    context.shadowColor = context.fillStyle;
    context.shadowBlur = Math.min(14, size * 2.6);

    switch (particle.type) {
      case 'star':
      case 'glint':
        drawStar(context, size * (particle.type === 'glint' ? 1.25 : 0.95), 4);
        break;
      case 'spark':
        context.fillRect(-size * 0.18, -size, size * 0.36, size * 2);
        context.fillRect(-size, -size * 0.18, size * 2, size * 0.36);
        break;
      case 'dust':
        context.beginPath();
        context.arc(0, 0, size * 0.38, 0, Math.PI * 2);
        context.fill();
        break;
      case 'orb':
        context.beginPath();
        context.arc(0, 0, size, 0, Math.PI * 2);
        context.fill();
        break;
      case 'bubble':
        context.beginPath();
        context.arc(0, 0, size, 0, Math.PI * 2);
        context.stroke();
        context.beginPath();
        context.arc(-size * 0.28, -size * 0.28, size * 0.16, 0, Math.PI * 2);
        context.fill();
        break;
      case 'leaf':
        context.beginPath();
        context.ellipse(0, 0, size * 1.15, size * 0.48, 0, 0, Math.PI * 2);
        context.fill();
        context.beginPath();
        context.moveTo(-size, 0);
        context.lineTo(size, 0);
        context.stroke();
        break;
      case 'snow':
        context.beginPath();
        context.moveTo(-size, 0);
        context.lineTo(size, 0);
        context.moveTo(0, -size);
        context.lineTo(0, size);
        context.moveTo(-size * 0.65, -size * 0.65);
        context.lineTo(size * 0.65, size * 0.65);
        context.moveTo(size * 0.65, -size * 0.65);
        context.lineTo(-size * 0.65, size * 0.65);
        context.stroke();
        break;
      case 'ember':
        context.beginPath();
        context.ellipse(0, 0, size * 0.35, size, 0, 0, Math.PI * 2);
        context.fill();
        break;
      case 'rain':
        context.beginPath();
        context.moveTo(0, -size * 1.8);
        context.lineTo(0, size * 1.8);
        context.stroke();
        break;
      case 'comet':
        context.beginPath();
        context.moveTo(-size * 2.8, 0);
        context.lineTo(size * 0.5, 0);
        context.stroke();
        context.beginPath();
        context.arc(size * 0.65, 0, size * 0.55, 0, Math.PI * 2);
        context.fill();
        break;
      case 'smoke':
        context.globalAlpha = pulse * 0.35;
        context.beginPath();
        context.arc(0, 0, size * 1.6, 0, Math.PI * 2);
        context.fill();
        break;
    }
    context.restore();
  }

  context.restore();
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/** Tries WebGL2 first; callers can switch to Canvas2D if it is unavailable. */
export function createWebGLParticleRenderer(canvas: HTMLCanvasElement): ParticleRenderer | null {
  let gl: WebGL2RenderingContext | null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
    });
  } catch {
    return null;
  }
  if (!gl) return null;

  const vertexSource = `#version 300 es
    in vec2 a_position;
    in float a_size;
    in float a_kind;
    in float a_phase;
    out float v_kind;
    out float v_phase;
    void main() {
      float depth = 0.42 + a_phase * 0.58;
      gl_Position = vec4(a_position, 0.0, 1.0);
      gl_PointSize = clamp(a_size * depth, 1.0, 18.0);
      v_kind = a_kind;
      v_phase = a_phase;
    }
  `;
  const fragmentSource = `#version 300 es
    precision mediump float;
    in float v_kind;
    in float v_phase;
    uniform vec3 u_primary;
    uniform vec3 u_secondary;
    uniform float u_time;
    out vec4 outColor;
    void main() {
      vec2 p = gl_PointCoord * 2.0 - 1.0;
      float radius = length(p);
      float mask = 1.0 - smoothstep(0.58, 1.0, radius);
      if (v_kind < 0.5 || (v_kind > 9.5 && v_kind < 10.5)) {
        float rays = cos(atan(p.y, p.x) * 4.0);
        float starRadius = mix(0.46, 0.96, smoothstep(-0.55, 0.92, rays));
        mask = 1.0 - smoothstep(starRadius, starRadius + 0.08, radius);
      } else if (v_kind > 0.5 && v_kind < 1.5) {
        float crossShape = max(
          1.0 - smoothstep(0.12, 0.35, abs(p.x)),
          1.0 - smoothstep(0.12, 0.35, abs(p.y))
        );
        mask *= crossShape;
      } else if (v_kind > 3.5 && v_kind < 4.5) {
        mask *= smoothstep(0.43, 0.58, radius);
      } else if (v_kind > 4.5 && v_kind < 5.5) {
        float leafShape = 1.0 - smoothstep(0.2, 0.6, abs(p.y) - (1.0 - abs(p.x)) * 0.34);
        mask *= leafShape * step(abs(p.x), 0.95);
      } else if (v_kind > 5.5 && v_kind < 6.5) {
        float spokes = max(
          1.0 - smoothstep(0.1, 0.25, abs(p.x)),
          1.0 - smoothstep(0.1, 0.25, abs(p.y))
        );
        mask *= spokes;
      } else if (v_kind > 7.5 && v_kind < 8.5) {
        mask *= 1.0 - smoothstep(0.04, 0.22, abs(p.x));
      } else if (v_kind > 8.5 && v_kind < 9.5) {
        float tail = 1.0 - smoothstep(0.05, 0.3, abs(p.y));
        mask *= max(tail * (1.0 - smoothstep(0.1, 0.95, p.x)), 1.0 - smoothstep(0.12, 0.38, radius));
      } else if (v_kind > 10.5) {
        mask *= exp(-radius * radius * 2.8);
      }
      float pulse = 0.62 + 0.25 * sin(u_time * 0.8 + v_phase * 6.28318);
      vec3 tint = mix(u_primary, u_secondary, step(0.5, v_phase));
      outColor = vec4(tint, mask * pulse);
    }
  `;

  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertexShader || !fragmentShader) {
    if (vertexShader) gl.deleteShader(vertexShader);
    if (fragmentShader) gl.deleteShader(fragmentShader);
    return null;
  }

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return null;
  }

  const position = gl.getAttribLocation(program, 'a_position');
  const size = gl.getAttribLocation(program, 'a_size');
  const kind = gl.getAttribLocation(program, 'a_kind');
  const phase = gl.getAttribLocation(program, 'a_phase');
  const primary = gl.getUniformLocation(program, 'u_primary');
  const secondary = gl.getUniformLocation(program, 'u_secondary');
  const time = gl.getUniformLocation(program, 'u_time');
  if ([position, size, kind, phase].some(attribute => attribute < 0) || !primary || !secondary || !time) {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const stride = 5 * Float32Array.BYTES_PER_ELEMENT;
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(size);
  gl.vertexAttribPointer(size, 1, gl.FLOAT, false, stride, 2 * Float32Array.BYTES_PER_ELEMENT);
  gl.enableVertexAttribArray(kind);
  gl.vertexAttribPointer(kind, 1, gl.FLOAT, false, stride, 3 * Float32Array.BYTES_PER_ELEMENT);
  gl.enableVertexAttribArray(phase);
  gl.vertexAttribPointer(phase, 1, gl.FLOAT, false, stride, 4 * Float32Array.BYTES_PER_ELEMENT);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  let disposed = false;
  return {
    resize(width, height, pixelRatio) {
      const ratio = Math.max(1, Math.min(1.5, pixelRatio));
      canvas.width = Math.max(1, Math.floor(width * ratio));
      canvas.height = Math.max(1, Math.floor(height * ratio));
      gl?.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(particles, timeSeconds, palette) {
      if (disposed || !gl) return;
      const packed = new Float32Array(particles.length * 5);
      particles.forEach((particle, index) => {
        const offset = index * 5;
        packed[offset] = particle.x;
        packed[offset + 1] = -particle.y;
        packed[offset + 2] = particle.size * (0.7 + particle.z * 0.7);
        packed[offset + 3] = PARTICLE_TYPE_INDEX[particle.type];
        packed[offset + 4] = particle.phase / (Math.PI * 2);
      });
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, packed, gl.DYNAMIC_DRAW);
      gl.uniform3fv(primary, hexColorToNormalizedRgb(palette.primary));
      gl.uniform3fv(secondary, hexColorToNormalizedRgb(palette.accent));
      gl.uniform1f(time, timeSeconds);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, particles.length);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      gl?.deleteBuffer(buffer);
      gl?.deleteProgram(program);
    },
  };
}
