import { useEffect, useRef, type JSX } from 'react';
import * as THREE from 'three';
import type { PerformanceMode } from '@/types/settings';

export type CinematicVariant = 'hub' | 'mafia' | 'outside' | 'who' | 'word';

interface CinematicWorldProps {
  readonly variant: CinematicVariant;
  readonly themeId: string;
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly performanceMode: PerformanceMode;
  readonly reduceMotion: boolean;
  readonly disabled: boolean;
  readonly compact?: boolean;
}

function createMaterial(color: string, accent: string, roughness = 0.24): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    metalness: 0.72,
    roughness,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    emissive: new THREE.Color(accent),
    emissiveIntensity: 0.48,
  });
}

function makeMaskGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.9, 0.12);
  shape.bezierCurveTo(-0.52, 0.66, 0.52, 0.66, 0.9, 0.12);
  shape.bezierCurveTo(0.64, -0.25, 0.34, -0.48, 0, -0.55);
  shape.bezierCurveTo(-0.34, -0.48, -0.64, -0.25, -0.9, 0.12);
  const leftEye = new THREE.Path();
  leftEye.absellipse(-0.34, 0.08, 0.17, 0.105, 0, Math.PI * 2, true);
  const rightEye = new THREE.Path();
  rightEye.absellipse(0.34, 0.08, 0.17, 0.105, 0, Math.PI * 2, true);
  shape.holes.push(leftEye, rightEye);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
    curveSegments: 24,
  });
}

function addGameObject(group: THREE.Group, variant: CinematicVariant, primary: string, accent: string): THREE.Object3D {
  const jewelMaterial = createMaterial(primary, accent);
  jewelMaterial.userData.fableThemeSurface = true;
  const goldMaterial = createMaterial('#E9C894', '#BB8D55', 0.2);
  const darkMaterial = createMaterial('#171024', primary, 0.34);
  const objects: THREE.Object3D[] = [];

  if (variant === 'hub') {
    const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.84, 2), jewelMaterial);
    const cage = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.94, 1),
      new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.32 }),
    );
    group.add(crystal, cage);
    objects.push(crystal, cage);
  } else if (variant === 'mafia') {
    const hat = new THREE.Group();
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.11, 64), darkMaterial);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.61, 0.66, 48), darkMaterial);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.565, 0.035, 10, 64), goldMaterial);
    brim.position.y = -0.12;
    crown.position.y = 0.24;
    band.position.y = 0.1;
    band.rotation.x = Math.PI / 2;
    hat.add(brim, crown, band);
    hat.rotation.x = -0.16;
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), jewelMaterial);
    crest.position.set(0.03, 0.66, 0.2);
    hat.add(crest);
    group.add(hat);
    objects.push(hat);
  } else if (variant === 'outside') {
    const book = new THREE.Group();
    const leftCover = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 1.04), goldMaterial);
    const rightCover = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 1.04), jewelMaterial);
    const leftPages = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.13, 0.96), new THREE.MeshPhysicalMaterial({ color: '#F6E8CC', roughness: 0.8, metalness: 0.04 }));
    const rightPages = leftPages.clone();
    leftCover.position.x = -0.38;
    rightCover.position.x = 0.38;
    leftPages.position.set(-0.36, 0.08, 0);
    rightPages.position.set(0.36, 0.08, 0);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 1.08), darkMaterial);
    const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.23, 1), goldMaterial);
    rune.position.set(0, 0.23, -0.02);
    book.add(leftCover, rightCover, leftPages, rightPages, spine, rune);
    book.rotation.x = -0.22;
    book.rotation.z = -0.06;
    group.add(book);
    objects.push(book);
  } else if (variant === 'who') {
    const geometry = makeMaskGeometry();
    const leftMask = new THREE.Mesh(geometry, jewelMaterial);
    const rightMask = new THREE.Mesh(geometry, goldMaterial);
    leftMask.position.x = -0.39;
    leftMask.rotation.z = 0.12;
    rightMask.position.x = 0.39;
    rightMask.rotation.z = -0.12;
    rightMask.scale.set(-1, 1, 1);
    leftMask.scale.setScalar(0.78);
    rightMask.scale.setScalar(0.78);
    leftMask.position.z = 0.04;
    rightMask.position.z = 0.12;
    group.add(leftMask, rightMask);
    objects.push(leftMask, rightMask);
  } else {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 2), jewelMaterial);
    const inner = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.46, 1),
      new THREE.MeshPhysicalMaterial({ color: '#F2D6FF', emissive: new THREE.Color(accent), emissiveIntensity: 1.3, transparent: true, opacity: 0.58, roughness: 0.1, metalness: 0.15 }),
    );
    const questionCanvas = document.createElement('canvas');
    questionCanvas.width = 256;
    questionCanvas.height = 256;
    const context = questionCanvas.getContext('2d');
    if (context) {
      context.clearRect(0, 0, 256, 256);
      context.font = 'bold 190px Georgia, serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.shadowColor = accent;
      context.shadowBlur = 26;
      context.fillStyle = '#FFF0D2';
      context.fillText('?', 128, 132);
    }
    const texture = new THREE.CanvasTexture(questionCanvas);
    const question = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    question.scale.set(0.66, 0.84, 1);
    question.position.z = 0.72;
    group.add(crystal, inner, question);
    objects.push(crystal, inner, question);
  }

  const orbit = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.012, 8, 120),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.72 }),
  );
  orbit.rotation.x = Math.PI * 0.32;
  orbit.rotation.y = Math.PI * 0.12;
  group.add(orbit);
  objects.push(orbit);
  return objects[0] ?? group;
}

export function CinematicWorld({
  variant,
  themeId,
  primary,
  secondary,
  accent,
  performanceMode,
  reduceMotion,
  disabled,
  compact = false,
}: CinematicWorldProps): JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.dataset.variant = variant;
    host.dataset.renderer = 'fallback';
    host.dataset.ready = 'true';
    if (disabled) {
      host.dataset.renderer = 'disabled';
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: performanceMode === 'ultra',
        depth: true,
        stencil: false,
        powerPreference: 'low-power',
        premultipliedAlpha: true,
      });
    } catch {
      return;
    }

    const pixelRatio = performanceMode === 'ultra' ? 1.5 : performanceMode === 'high' ? 1.25 : 1;
    renderer.setPixelRatio(Math.min(pixelRatio, window.devicePixelRatio || 1));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.className = 'cinematic-world-canvas';
    host.appendChild(renderer.domElement);
    host.dataset.renderer = 'threejs';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0, 0, compact ? 5.4 : 6.2);

    scene.add(new THREE.HemisphereLight(0xeadbff, 0x170a28, 1.45));
    const keyLight = new THREE.PointLight(new THREE.Color(primary), 48, 15);
    keyLight.position.set(-2.4, 2.8, 3.5);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(new THREE.Color(accent), 36, 13);
    rimLight.position.set(2.7, -1.4, -1.8);
    scene.add(rimLight);
    const warmLight = new THREE.PointLight(0xEBC997, 18, 10);
    warmLight.position.set(0.2, 2, 1.4);
    scene.add(warmLight);

    const root = new THREE.Group();
    scene.add(root);
    const art = new THREE.Group();
    root.add(art);
    const activeObjects = addGameObject(art, variant, primary, accent);

    // Load the current theme's complete locally bundled PBR material set.
    // The scene remains fully usable when a development build has no offline pack.
    const textureLoader = new THREE.TextureLoader();
    const texturePaths = {
      albedo: '/packs/textures/' + themeId + '-albedo.webp',
      normal: '/packs/textures/' + themeId + '-normal.webp',
      roughness: '/packs/textures/' + themeId + '-roughness.webp',
      emissive: '/packs/textures/' + themeId + '-emissive.webp',
    };
    const loadTexture = (path: string): Promise<THREE.Texture | null> =>
      textureLoader.loadAsync(path).catch(() => null);
    void Promise.all([
      loadTexture(texturePaths.albedo),
      loadTexture(texturePaths.normal),
      loadTexture(texturePaths.roughness),
      loadTexture(texturePaths.emissive),
    ]).then(([albedo, normal, roughness, emissive]) => {
      const textures = [albedo, normal, roughness, emissive].filter((item): item is THREE.Texture => item !== null);
      if (disposed) {
        textures.forEach(texture => texture.dispose());
        return;
      }
      for (const texture of textures) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(1.25, 1.25);
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      }
      if (albedo) albedo.colorSpace = THREE.SRGBColorSpace;
      if (emissive) emissive.colorSpace = THREE.SRGBColorSpace;
      scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (!(material instanceof THREE.MeshPhysicalMaterial) || material.userData.fableThemeSurface !== true) continue;
          if (albedo) material.map = albedo;
          if (normal) material.normalMap = normal;
          if (roughness) material.roughnessMap = roughness;
          if (emissive) material.emissiveMap = emissive;
          material.normalScale.set(0.42, 0.42);
          material.roughness = 0.34;
          material.emissiveIntensity = 0.72;
          material.needsUpdate = true;
        }
      });
      host.dataset.materials = textures.length === 4 ? 'pbr' : 'partial';
    });

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.72, 0.006, 6, 160),
      new THREE.MeshBasicMaterial({ color: secondary, transparent: true, opacity: 0.35 }),
    );
    halo.rotation.x = Math.PI * 0.5;
    halo.rotation.y = 0.26;
    root.add(halo);

    const starCount = performanceMode === 'ultra' ? 180 : performanceMode === 'high' ? 120 : 72;
    const starPositions = new Float32Array(starCount * 3);
    for (let index = 0; index < starCount; index += 1) {
      const angle = index * 2.399963229728653;
      const radius = 1.7 + ((index * 37) % 100) / 27;
      starPositions[index * 3] = Math.cos(angle) * radius;
      starPositions[index * 3 + 1] = Math.sin(angle * 1.13) * radius * 0.65;
      starPositions[index * 3 + 2] = -1.8 - ((index * 19) % 100) / 28;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({ color: new THREE.Color(accent), size: 0.025, transparent: true, opacity: 0.82, depthWrite: false }),
    );
    scene.add(stars);

    const resize = (): void => {
      const bounds = host.getBoundingClientRect();
      const width = Math.max(1, Math.round(bounds.width));
      const height = Math.max(1, Math.round(bounds.height));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const handlePointerMove = (event: PointerEvent): void => {
      const bounds = host.getBoundingClientRect();
      const inside = event.clientX >= bounds.left && event.clientX <= bounds.right &&
        event.clientY >= bounds.top && event.clientY <= bounds.bottom;
      pointer.targetX = inside ? ((event.clientX - bounds.left) / Math.max(1, bounds.width) - 0.5) * 2 : 0;
      pointer.targetY = inside ? ((event.clientY - bounds.top) / Math.max(1, bounds.height) - 0.5) * 2 : 0;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    let disposed = false;
    let visible = !document.hidden;
    let frameId = 0;
    let previousFrame = 0;
    const frameInterval = performanceMode === 'ultra' ? 16 : performanceMode === 'high' ? 22 : performanceMode === 'balanced' ? 30 : 42;
    const startTime = performance.now();
    const renderFrame = (time: number): void => {
      if (disposed || !visible) return;
      frameId = window.requestAnimationFrame(renderFrame);
      if (time - previousFrame < frameInterval) return;
      previousFrame = time;
      const elapsed = (time - startTime) / 1000;
      if (!reduceMotion) {
        pointer.x += (pointer.targetX - pointer.x) * 0.045;
        pointer.y += (pointer.targetY - pointer.y) * 0.045;
        root.rotation.y = elapsed * 0.2 + pointer.x * 0.24;
        root.rotation.x = Math.sin(elapsed * 0.34) * 0.06 + pointer.y * 0.16;
        art.rotation.z = Math.sin(elapsed * 0.28) * 0.045;
        halo.rotation.z = elapsed * 0.075;
        stars.rotation.z = elapsed * 0.008;
        activeObjects.rotation.y = elapsed * 0.12;
        activeObjects.position.y = Math.sin(elapsed * 0.72) * 0.045;
        camera.position.x += (pointer.x * 0.18 - camera.position.x) * 0.025;
        camera.position.y += (-pointer.y * 0.12 - camera.position.y) * 0.025;
      }
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      if (reduceMotion) {
        window.cancelAnimationFrame(frameId);
      }
    };

    const handleVisibility = (): void => {
      visible = !document.hidden;
      if (!visible) window.cancelAnimationFrame(frameId);
      else frameId = window.requestAnimationFrame(renderFrame);
    };
    const observer = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(entries => {
          const entry = entries[0];
          if (!entry) return;
          visible = entry.isIntersecting && !document.hidden;
          if (visible && frameId === 0) frameId = window.requestAnimationFrame(renderFrame);
          if (!visible) {
            window.cancelAnimationFrame(frameId);
            frameId = 0;
          }
        }, { threshold: 0.01 })
      : null;
    observer?.observe(host);
    host.dataset.observer = observer ? 'active' : 'unavailable';
    document.addEventListener('visibilitychange', handleVisibility);
    frameId = window.requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      observer?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pointermove', handlePointerMove);
      resizeObserver.disconnect();
      window.cancelAnimationFrame(frameId);
      scene.traverse((object: THREE.Object3D) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const material of materials) {
          const textured = material as THREE.Material & {
            map?: THREE.Texture | null;
            normalMap?: THREE.Texture | null;
            roughnessMap?: THREE.Texture | null;
            emissiveMap?: THREE.Texture | null;
          };
          new Set([textured.map, textured.normalMap, textured.roughnessMap, textured.emissiveMap])
            .forEach(texture => texture?.dispose());
          material.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [accent, compact, disabled, performanceMode, primary, reduceMotion, secondary, themeId, variant]);

  return (
    <div
      ref={hostRef}
      className={'cinematic-world' + (compact ? ' cinematic-world--compact' : '')}
      aria-hidden="true"
      data-variant={variant}
      data-ready="false"
    />
  );
}
