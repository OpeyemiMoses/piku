import * as THREE from 'three';
import { loadCachedGltf } from '../../features/stage/gltf-cache.ts';
import { applyPixarCharacterLook, attachPixarStudioEnvironment } from '../../features/stage/character-look.ts';
import type { CompanionPhotoRecord } from './photo-renderer.ts';

interface BiomeBackdropPalette {
  skyTop: string;
  skyBottom: string;
  fog: string;
  ground: string;
  accent: string;
  sun: string;
  propStyle: 'forest' | 'park' | 'beach' | 'market' | 'observatory' | 'arcade' | 'cafe' | 'city' | 'home';
}

const BIOME_PALETTES: Record<string, BiomeBackdropPalette> = {
  forest: {
    skyTop: '#6BA796',
    skyBottom: '#D6ECDC',
    fog: '#C6E2D0',
    ground: '#4A7C59',
    accent: '#E27D60',
    sun: '#FFF2CC',
    propStyle: 'forest',
  },
  park: {
    skyTop: '#7EC8F8',
    skyBottom: '#EBF8FF',
    fog: '#DCEFF7',
    ground: '#6EB368',
    accent: '#F7B7C5',
    sun: '#FFF8DB',
    propStyle: 'park',
  },
  beach: {
    skyTop: '#56BDF5',
    skyBottom: '#DDF6FF',
    fog: '#D3F1FA',
    ground: '#EED39C',
    accent: '#3AB6D8',
    sun: '#FFF5CC',
    propStyle: 'beach',
  },
  marketplace: {
    skyTop: '#8BC3EC',
    skyBottom: '#FCE8C8',
    fog: '#F5DFC2',
    ground: '#C9A882',
    accent: '#D95D4B',
    sun: '#FFE8B8',
    propStyle: 'market',
  },
  observatory: {
    skyTop: '#1B224B',
    skyBottom: '#4A498E',
    fog: '#353870',
    ground: '#343A5E',
    accent: '#F8D672',
    sun: '#DCE4FF',
    propStyle: 'observatory',
  },
  arcade: {
    skyTop: '#261B59',
    skyBottom: '#7143A6',
    fog: '#4F3280',
    ground: '#2D2750',
    accent: '#57E0F6',
    sun: '#F2C6FF',
    propStyle: 'arcade',
  },
  cafe: {
    skyTop: '#F0B67D',
    skyBottom: '#FCE8CE',
    fog: '#F6E0C5',
    ground: '#B98D63',
    accent: '#7D4F32',
    sun: '#FFF0CE',
    propStyle: 'cafe',
  },
  city: {
    skyTop: '#6A69B0',
    skyBottom: '#F1BA9E',
    fog: '#DCAFA2',
    ground: '#7C808F',
    accent: '#FFD166',
    sun: '#FFE4B8',
    propStyle: 'city',
  },
  home: {
    skyTop: '#F2DEC0',
    skyBottom: '#FAF1E2',
    fog: '#F4E8D4',
    ground: '#B8895A',
    accent: '#D8A25E',
    sun: '#FFF5DC',
    propStyle: 'home',
  },
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function createSkyTexture(topHex: string, bottomHex: string, starry: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, topHex);
  g.addColorStop(0.7, bottomHex);
  g.addColorStop(1, bottomHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  if (starry) {
    ctx.fillStyle = 'rgba(255, 250, 220, 0.85)';
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 53) % 244) + 6;
      const sy = ((i * 31) % 150) + 6;
      const sr = i % 5 === 0 ? 1.8 : 1.0;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(68, 70, 38, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(190, 56, 32, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMiniatureBiomeProps(scene: THREE.Scene, palette: BiomeBackdropPalette): void {
  const group = new THREE.Group();

  // Soft ground plane with subtle distance fade
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(14, 36),
    new THREE.MeshStandardMaterial({ color: palette.ground, roughness: 0.92, metalness: 0.02 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle decorative path stone / rug under the pet
  const pathMat = new THREE.MeshStandardMaterial({
    color: palette.propStyle === 'beach' ? '#F6E2B3' : palette.propStyle === 'observatory' ? '#464E7A' : '#DFC7A5',
    roughness: 0.88,
  });
  const patch = new THREE.Mesh(new THREE.CircleGeometry(1.45, 24), pathMat);
  patch.rotation.x = -Math.PI / 2;
  patch.position.y = 0.008;
  patch.receiveShadow = true;
  group.add(patch);

  if (palette.propStyle === 'forest' || palette.propStyle === 'park') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#704B30', roughness: 0.88 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: palette.propStyle === 'forest' ? '#2F6847' : '#58A352',
      roughness: 0.8,
    });
    const positions: Array<[number, number, number]> = [
      [-2.4, 0, -2.5],
      [2.5, 0, -2.2],
      [-0.8, 0, -3.6],
      [1.3, 0, -3.8],
    ];
    for (const [x, y, z] of positions) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.15, 10), trunkMat);
      trunk.position.y = 0.56;
      trunk.castShadow = true;
      tree.add(trunk);
      const canopy = new THREE.Mesh(
        palette.propStyle === 'forest' ? new THREE.ConeGeometry(0.82, 1.85, 10) : new THREE.DodecahedronGeometry(0.75, 1),
        leafMat,
      );
      canopy.position.y = palette.propStyle === 'forest' ? 1.72 : 1.48;
      canopy.castShadow = true;
      tree.add(canopy);
      tree.position.set(x, y, z);
      group.add(tree);
    }
    // Cute toadstools / blossoms
    const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.55 });
    for (const [bx, bz] of [
      [-1.35, -0.75],
      [1.45, -0.95],
      [-0.95, 0.85],
    ]) {
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), accentMat);
      bloom.position.set(bx, 0.12, bz);
      group.add(bloom);
    }
  } else if (palette.propStyle === 'beach') {
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 10),
      new THREE.MeshStandardMaterial({ color: '#39B6DC', roughness: 0.25, metalness: 0.12 }),
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, 0.02, -5.8);
    group.add(sea);

    const trunkMat = new THREE.MeshStandardMaterial({ color: '#8A5B37', roughness: 0.86 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#4E9E47', roughness: 0.72 });
    const palm = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.5, 10), trunkMat);
    trunk.position.y = 1.2;
    trunk.rotation.z = -0.14;
    palm.add(trunk);
    for (let i = 0; i < 5; i++) {
      const frond = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.28), leafMat);
      frond.position.set(0.2, 2.4, 0);
      frond.rotation.y = (i * Math.PI * 2) / 5;
      frond.rotation.z = -0.25;
      palm.add(frond);
    }
    palm.position.set(-2.1, 0, -2.2);
    group.add(palm);
  } else {
    // Cozy glowing lantern posts / pillars for market, observatory, arcade, cafe, city, home
    const postMat = new THREE.MeshStandardMaterial({ color: '#4A3F3A', roughness: 0.55, metalness: 0.35 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: palette.accent,
      emissive: palette.accent,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    });
    for (const [lx, lz] of [
      [-2.1, -2.1],
      [2.1, -2.1],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.0, 10), postMat);
      post.position.set(lx, 1.0, lz);
      group.add(post);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), glowMat);
      orb.position.set(lx, 2.08, lz);
      group.add(orb);
    }
  }

  scene.add(group);
}

function loadGltfAsync(url: string): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    loadCachedGltf(
      url,
      (gltf) => resolve(gltf.scene),
      (err) => reject(err),
    );
  });
}

function normalizeCharacter(root: THREE.Object3D, targetHeight = 1.15): void {
  applyPixarCharacterLook(root);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(0.001, size.y);
  const scale = targetHeight / maxDim;
  root.scale.multiplyScalar(scale);
  const scaledBox = new THREE.Box3().setFromObject(root);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  root.position.x -= scaledCenter.x;
  root.position.z -= scaledCenter.z;
  root.position.y -= scaledBox.min.y;
}

/**
 * Captures a REAL 3D WebGL photograph of the user's actual 3D companion (in its real outfit!)
 * posed inside a sunlit miniature 3D scene matching the autonomous outing destination.
 * If the pet met a friend during the outing, poses the friend's real 3D model right beside it!
 */
export async function captureAutonomousPetSnapshot(params: {
  photo: CompanionPhotoRecord;
  petModelUrl: string;
  friendModelUrl?: string | null;
}): Promise<string | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;

  const { photo, petModelUrl, friendModelUrl } = params;
  const palette = BIOME_PALETTES[photo.destination_id] ?? BIOME_PALETTES.park;
  const seed = hashSeed(`${photo.id}:${photo.destination_id}:${photo.caption}`);

  const width = 560;
  const height = 420;

  let renderer: THREE.WebGLRenderer | null = null;
  let disposeEnv: (() => void) | null = null;
  let skyTex: THREE.CanvasTexture | null = null;

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const isNight = palette.propStyle === 'observatory' || palette.propStyle === 'arcade';
    skyTex = createSkyTexture(palette.skyTop, palette.skyBottom, isNight);
    scene.background = skyTex;
    scene.fog = new THREE.Fog(palette.fog, 7.5, 16.5);
    disposeEnv = attachPixarStudioEnvironment(renderer, scene);

    const hemi = new THREE.HemisphereLight('#FFFFFF', palette.ground, isNight ? 0.72 : 0.92);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(palette.sun, isNight ? 1.05 : 1.45);
    sun.position.set(3.4, 5.2, 4.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 16;
    sun.shadow.camera.left = -4;
    sun.shadow.camera.right = 4;
    sun.shadow.camera.top = 4;
    sun.shadow.camera.bottom = -4;
    scene.add(sun);

    const rim = new THREE.DirectionalLight('#DCEBFF', 0.42);
    rim.position.set(-3.2, 2.8, -3.0);
    scene.add(rim);

    buildMiniatureBiomeProps(scene, palette);

    const petGroup = await loadGltfAsync(petModelUrl);
    normalizeCharacter(petGroup, 1.18);

    const yawVariants = [-0.32, -0.14, 0.16, 0.34, 0.0];
    const petYaw = yawVariants[seed % yawVariants.length];

    if (friendModelUrl) {
      try {
        const friendGroup = await loadGltfAsync(friendModelUrl);
        normalizeCharacter(friendGroup, 1.12);
        petGroup.position.x -= 0.46;
        petGroup.rotation.y = 0.24;
        friendGroup.position.x += 0.48;
        friendGroup.position.z -= 0.06;
        friendGroup.rotation.y = -0.26;
        scene.add(friendGroup);
      } catch {
        petGroup.rotation.y = petYaw;
      }
    } else {
      petGroup.rotation.y = petYaw;
    }
    scene.add(petGroup);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    const camAngles = [
      { x: 0.42, y: 1.08, z: 2.85 },
      { x: -0.45, y: 1.14, z: 2.95 },
      { x: 0.15, y: 0.98, z: 2.68 },
      { x: -0.24, y: 1.22, z: 3.05 },
    ];
    const camPos = camAngles[(seed >> 3) % camAngles.length];
    camera.position.set(camPos.x, camPos.y, friendModelUrl ? camPos.z + 0.38 : camPos.z);
    camera.lookAt(0, 0.62, 0);

    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/jpeg', 0.88);
    return dataUrl.startsWith('data:image/') ? dataUrl : null;
  } catch {
    return null;
  } finally {
    skyTex?.dispose();
    disposeEnv?.();
    if (renderer) {
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        // ignore
      }
    }
  }
}
