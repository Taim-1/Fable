import { useEffect, useRef, useState, type JSX } from 'react';
import type { PerformanceMode } from '@/types/settings';
import type * as ThreeTypes from 'three';

interface Fable3DSceneProps {
  readonly theme: string;
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly performanceMode: PerformanceMode;
  readonly reduceMotion: boolean;
  readonly disabled: boolean;
}

type SceneStatus = 'loading' | 'three' | 'fallback' | 'disabled';

function colorFromHex(value: string, fallback: number): number {
  const normalized = value.trim().replace(/^#/, '');
  return /^[0-9a-f]{6}$/i.test(normalized) ? Number.parseInt(normalized, 16) : fallback;
}

/**
 * A real, device-aware WebGL scene. The app hub remains usable if WebGL is unavailable.
 * Geometry and materials are generated locally; the selected theme contributes a bundled
 * high-resolution texture when the offline media pack is present.
 */
export function Fable3DScene({
  theme,
  primary,
  secondary,
  accent,
  performanceMode,
  reduceMotion,
  disabled,
}: Fable3DSceneProps): JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<SceneStatus>(disabled ? 'disabled' : 'loading');

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    if (disabled) {
      setStatus('disabled');
      return;
    }

    let disposed = false;
    let frameId = 0;
    let visible = !document.hidden;
    let width = 1;
    let height = 1;
    let previousFrame = 0;
    let elapsed = 0;
    let targetX = 0;
    let targetY = 0;
    let renderer: ThreeTypes.WebGLRenderer | null = null;
    let texture: ThreeTypes.Texture | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let intersectionObserver: IntersectionObserver | null = null;
    let scene: ThreeTypes.Scene | null = null;
    let camera: ThreeTypes.PerspectiveCamera | null = null;
    let root: ThreeTypes.Group | null = null;
    let orbit: ThreeTypes.Group | null = null;
    const animatedObjects: Array<{ mesh: ThreeTypes.Mesh; phase: number; radius: number; speed: number }> = [];

    const onVisibility = (): void => {
      visible = !document.hidden;
      if (!visible) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      } else if (!reduceMotion && !frameId) {
        previousFrame = 0;
        frameId = requestAnimationFrame(draw);
      }
    };

    const onPointer = (event: PointerEvent): void => {
      const bounds = host.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;
      targetX = Math.max(-1, Math.min(1, ((event.clientX - bounds.left) / bounds.width - 0.5) * 2));
      targetY = Math.max(-1, Math.min(1, ((event.clientY - bounds.top) / bounds.height - 0.5) * 2));
    };

    const resize = (): void => {
      const bounds = host.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      if (!renderer || !camera) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    const disposeScene = (): void => {
      if (scene) {
        scene.traverse((object: ThreeTypes.Object3D) => {
          const mesh = object as ThreeTypes.Mesh;
          if (mesh.geometry && typeof mesh.geometry.dispose === 'function') mesh.geometry.dispose();
          const material = mesh.material;
          if (Array.isArray(material)) material.forEach(item => item.dispose());
          else if (material && 'dispose' in material) material.dispose();
        });
      }
      texture?.dispose();
      renderer?.dispose();
      renderer?.forceContextLoss();
      renderer = null;
      scene = null;
      camera = null;
      root = null;
      orbit = null;
      animatedObjects.length = 0;
    };

    const draw = (timestamp: number): void => {
      if (disposed || !visible || !renderer || !scene || !camera || !root || !orbit) return;
      if (!reduceMotion) {
        const delta = previousFrame === 0 ? 0 : Math.min(0.05, (timestamp - previousFrame) / 1000);
        previousFrame = timestamp;
        elapsed += delta;
        const motion = performanceMode === 'battery-saver' ? 0.35 : performanceMode === 'balanced' ? 0.7 : 1;
        root.rotation.y += (targetX * 0.12 - root.rotation.y) * Math.min(1, delta * 2.8);
        root.rotation.x += (-targetY * 0.07 - root.rotation.x) * Math.min(1, delta * 2.2);
        orbit.rotation.z = elapsed * 0.075 * motion;
        orbit.rotation.x = 0.42 + Math.sin(elapsed * 0.18) * 0.055;
        for (const item of animatedObjects) {
          const angle = elapsed * item.speed * motion + item.phase;
          item.mesh.position.set(
            Math.cos(angle) * item.radius,
            Math.sin(angle * 0.73) * 0.22,
            Math.sin(angle) * item.radius * 0.48,
          );
          item.mesh.rotation.x += delta * 0.22;
          item.mesh.rotation.y += delta * 0.34;
        }
      }
      renderer.render(scene, camera);
      if (!reduceMotion && visible) {
        const fps = performanceMode === 'battery-saver' ? 24 : performanceMode === 'balanced' ? 30 : 60;
        const minimumFrame = 1000 / fps;
        if (timestamp - previousFrame >= minimumFrame || previousFrame === 0) {
          frameId = requestAnimationFrame(draw);
        } else {
          frameId = requestAnimationFrame(draw);
        }
      }
    };

    const initialize = async (): Promise<void> => {
      try {
        const THREE = await import('three');
        if (disposed) return;
        const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
        const hardware = navigator.hardwareConcurrency ?? 4;
        const pixelRatioLimit = deviceMemory <= 2 || hardware <= 4 ? 1.15 : 1.4;
        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: false,
          powerPreference: 'low-power',
          depth: true,
          stencil: false,
          preserveDrawingBuffer: false,
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioLimit));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
        renderer.setClearColor(0x080412, 0);

        scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(0x10071e, 0.045);
        camera = new THREE.PerspectiveCamera(33, 1, 0.1, 60);
        camera.position.set(0, 0.15, 7.6);

        const primaryColor = colorFromHex(primary, 0x9d63e8);
        const secondaryColor = colorFromHex(secondary, 0x311452);
        const accentColor = colorFromHex(accent, 0xf3d6a1);
        const ambient = new THREE.HemisphereLight(0xf3e8ff, secondaryColor, 1.15);
        const keyLight = new THREE.DirectionalLight(0xffe6c3, 2.1);
        keyLight.position.set(3, 4, 5);
        const rimLight = new THREE.PointLight(primaryColor, 17, 12, 2);
        rimLight.position.set(-3, 1.6, 2.4);
        const goldLight = new THREE.PointLight(accentColor, 10, 10, 2);
        goldLight.position.set(2.7, -1.5, 1.8);
        scene.add(ambient, keyLight, rimLight, goldLight);

        root = new THREE.Group();
        orbit = new THREE.Group();
        root.add(orbit);
        scene.add(root);

        const crystalMaterial = new THREE.MeshPhysicalMaterial({
          color: 0xe8d9ff,
          metalness: 0.58,
          roughness: 0.19,
          transmission: 0.24,
          thickness: 0.9,
          ior: 1.42,
          clearcoat: 1,
          clearcoatRoughness: 0.1,
          emissive: primaryColor,
          emissiveIntensity: 0.13,
          flatShading: true,
        });
        const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.88, 1), crystalMaterial);
        crystal.position.set(0, 0.03, 0);
        root.add(crystal);

        const innerCore = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.43, 2),
          new THREE.MeshPhysicalMaterial({
            color: accentColor,
            metalness: 0.72,
            roughness: 0.12,
            emissive: accentColor,
            emissiveIntensity: 0.55,
            clearcoat: 1,
          }),
        );
        innerCore.scale.set(0.76, 1.18, 0.76);
        root.add(innerCore);

        const wireShell = new THREE.Mesh(
          new THREE.IcosahedronGeometry(1.18, 1),
          new THREE.MeshBasicMaterial({ color: primaryColor, wireframe: true, transparent: true, opacity: 0.22 }),
        );
        root.add(wireShell);

        const ringMaterials = [
          new THREE.MeshStandardMaterial({ color: accentColor, metalness: 0.9, roughness: 0.22, emissive: accentColor, emissiveIntensity: 0.16 }),
          new THREE.MeshStandardMaterial({ color: primaryColor, metalness: 0.86, roughness: 0.18, emissive: primaryColor, emissiveIntensity: 0.2 }),
        ];
        const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.43, 0.018, 8, 144), ringMaterials[0]);
        ringA.rotation.set(0.98, 0.18, 0.28);
        orbit.add(ringA);
        const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.008, 6, 144), ringMaterials[1]);
        ringB.rotation.set(0.28, 0.9, -0.44);
        orbit.add(ringB);

        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(1.92, 0.0045, 5, 168),
          new THREE.MeshBasicMaterial({ color: 0xd9c3ff, transparent: true, opacity: 0.48 }),
        );
        halo.rotation.set(1.2, 0.1, 0.3);
        orbit.add(halo);

        const satelliteGeometry = new THREE.DodecahedronGeometry(0.105, 0);
        const satelliteMaterials = [
          new THREE.MeshPhysicalMaterial({ color: accentColor, metalness: 0.78, roughness: 0.17, clearcoat: 1 }),
          new THREE.MeshPhysicalMaterial({ color: primaryColor, metalness: 0.64, roughness: 0.2, clearcoat: 1 }),
        ];
        const satelliteCount = deviceMemory <= 2 || hardware <= 2 ? 5 : 9;
        for (let index = 0; index < satelliteCount; index += 1) {
          const mesh = new THREE.Mesh(satelliteGeometry, satelliteMaterials[index % satelliteMaterials.length]!);
          root.add(mesh);
          animatedObjects.push({
            mesh,
            phase: (Math.PI * 2 * index) / satelliteCount,
            radius: 1.6 + (index % 3) * 0.42,
            speed: index % 2 === 0 ? 0.2 : -0.14,
          });
        }

        const starCount = deviceMemory <= 2 ? 130 : 260;
        const starPositions = new Float32Array(starCount * 3);
        for (let index = 0; index < starCount; index += 1) {
          starPositions[index * 3] = (Math.random() - 0.5) * 8.5;
          starPositions[index * 3 + 1] = (Math.random() - 0.5) * 5.6;
          starPositions[index * 3 + 2] = -1.2 - Math.random() * 4.5;
        }
        const starsGeometry = new THREE.BufferGeometry();
        starsGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
        const stars = new THREE.Points(
          starsGeometry,
          new THREE.PointsMaterial({ color: 0xe6d3ff, size: 0.018, transparent: true, opacity: 0.72, sizeAttenuation: true }),
        );
        scene.add(stars);

        const textureUrl = '/packs/textures/' + theme + '.webp';
        const loader = new THREE.TextureLoader();
        loader.load(textureUrl, loaded => {
          if (disposed) {
            loaded.dispose();
            return;
          }
          texture = loaded;
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = Math.min(4, renderer?.capabilities.getMaxAnisotropy() ?? 1);
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.RepeatWrapping;
          texture.repeat.set(1.4, 1.4);
          crystalMaterial.map = texture;
          crystalMaterial.needsUpdate = true;
        }, undefined, () => undefined);

        resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
        resizeObserver?.observe(host);
        resize();
        intersectionObserver = typeof IntersectionObserver !== 'undefined'
          ? new IntersectionObserver(entries => {
              visible = entries.some(entry => entry.isIntersecting) && !document.hidden;
              if (!visible) {
                cancelAnimationFrame(frameId);
                frameId = 0;
              } else if (!reduceMotion && !frameId) {
                previousFrame = 0;
                frameId = requestAnimationFrame(draw);
              } else if (reduceMotion) {
                renderer?.render(scene!, camera!);
              }
            }, { threshold: 0.05 })
          : null;
        intersectionObserver?.observe(host);
        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('pointermove', onPointer, { passive: true });
        setStatus('three');
        if (reduceMotion) renderer.render(scene, camera);
        else if (visible) frameId = requestAnimationFrame(draw);
      } catch {
        if (!disposed) setStatus('fallback');
        disposeScene();
      }
    };

    void initialize();
    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointer);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      disposeScene();
    };
  }, [theme, primary, secondary, accent, performanceMode, reduceMotion, disabled]);

  return (
    <div ref={hostRef} className="fable-3d-scene" data-renderer={status} aria-hidden="true">
      <canvas ref={canvasRef} className="fable-3d-canvas" />
      {status === 'fallback' && <span className="fable-3d-fallback" />}
    </div>
  );
}
