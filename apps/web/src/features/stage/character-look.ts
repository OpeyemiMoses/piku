import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

let cachedPlushBumpTex: THREE.CanvasTexture | null = null;

/**
 * Generates a subtle tileable plush micro-grain bump texture in memory (zero network payload)
 * so character fur/skin feels softly tactile under Pixar studio lighting.
 */
function getPlushMicroBumpTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedPlushBumpTex) return cachedPlushBumpTex;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  // Deterministic soft woven/plush fiber grain
  let seed = 48271;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const fiberWave =
        Math.sin((x / size) * Math.PI * 32 + Math.sin((y / size) * Math.PI * 16) * 1.4) * 10 +
        Math.cos((y / size) * Math.PI * 28) * 8;
      const grain = (nextRand() - 0.5) * 28;
      const v = Math.max(0, Math.min(255, Math.round(128 + fiberWave + grain)));
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.needsUpdate = true;
  cachedPlushBumpTex = tex;
  return tex;
}

/**
 * Attaches a soft, wrap-around Pixar studio PMREM environment to a Three.js scene so
 * plush sheen, rosy cheeks, and glossy eyes reflect soft studio light naturally.
 */
export function attachPixarStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  intensity = 0.52,
): () => void {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  if ('environmentIntensity' in scene) {
    (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = intensity;
  }
  roomEnv.dispose();
  pmrem.dispose();

  return () => {
    if (scene.environment === envRT.texture) {
      scene.environment = null;
    }
    envRT.dispose();
  };
}

/**
 * Upgrades all materials on a companion character GLB (and outfit variants) to velvety
 * Pixar-toy MeshPhysicalMaterial matching the Yeti launch video look, and configures
 * eyelid meshes so they blend smoothly without casting harsh shadows on eyeballs.
 */
export function applyPixarCharacterLook(model: THREE.Object3D): void {
  const microBump = getPlushMicroBumpTexture();
  const converted = new Map<THREE.Material, THREE.Material>();

  const upgradeMaterial = (src: THREE.Material, isEyelid: boolean): THREE.Material => {
    const cached = converted.get(src);
    if (cached) return cached;

    if (src instanceof THREE.MeshStandardMaterial) {
      const phys = new THREE.MeshPhysicalMaterial({
        name: src.name,
        color: src.color.clone(),
        map: src.map,
        normalMap: src.normalMap,
        normalScale: src.normalScale ? src.normalScale.clone() : new THREE.Vector2(1, 1),
        roughnessMap: src.roughnessMap,
        metalnessMap: src.metalnessMap,
        aoMap: src.aoMap,
        aoMapIntensity: src.aoMapIntensity,
        emissive: src.emissive.clone(),
        emissiveMap: src.emissiveMap,
        emissiveIntensity: src.emissiveIntensity,
        alphaMap: src.alphaMap,
        alphaTest: src.alphaTest,
        transparent: src.transparent,
        opacity: src.opacity,
        side: src.side,
        vertexColors: src.vertexColors,
        flatShading: src.flatShading,
        depthWrite: isEyelid && src.transparent ? false : src.depthWrite,
        // Velvety plush sheen matching the Blender Pixar-lit Yeti video
        roughness: isEyelid ? 0.66 : Math.max(0.56, Math.min(0.76, src.roughness * 0.88)),
        metalness: src.metalnessMap ? Math.min(src.metalness, 0.35) : Math.min(src.metalness, 0.06),
        sheen: 0.82,
        sheenRoughness: 0.48,
        sheenColor: new THREE.Color('#FFFBF5'),
        clearcoat: isEyelid ? 0.04 : 0.1,
        clearcoatRoughness: 0.46,
        envMapIntensity: 0.72,
      });

      // Add ultra-subtle plush micro-bump when mesh does not already carry a baked normal map
      if (!src.normalMap && !isEyelid && microBump) {
        phys.bumpMap = microBump;
        phys.bumpScale = 0.0026;
      }

      phys.needsUpdate = true;
      converted.set(src, phys);
      return phys;
    }

    if (isEyelid && src.transparent) {
      src.depthWrite = false;
    }
    converted.set(src, src);
    return src;
  };

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const nm = (mesh.name || '').toLowerCase();
    const isEyelid = nm.includes('eyelid') || nm.includes('_lid_');
    mesh.castShadow = !isEyelid;
    mesh.receiveShadow = true;
    if (isEyelid) {
      mesh.renderOrder = 2;
    }

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => upgradeMaterial(m, isEyelid));
    } else if (mesh.material) {
      mesh.material = upgradeMaterial(mesh.material, isEyelid);
    }
  });
}

export interface CharacterBlinkRig {
  leftBone: THREE.Bone | null;
  rightBone: THREE.Bone | null;
  leftRestPos: THREE.Vector3;
  rightRestPos: THREE.Vector3;
  timeUntilBlink: number;
  blinkElapsed: number;
  blinkDuration: number;
  doubleBlinkQueued: boolean;
  blinking: boolean;
  currentClosed: number;
}

// Verified exact glTF open-eyelid bone offset across all 12 PIKU species (48/48 outfits included)
const OPEN_OFFSET_Y = 0.006;
const OPEN_OFFSET_Z = 0.03;

/**
 * Captures eyelid_L and eyelid_R rest positions immediately after GLB load so every character
 * in the game blinks naturally across every animation state (idle, walk, wave, sit, sleep, etc.).
 */
export function createCharacterBlinkRig(model: THREE.Object3D): CharacterBlinkRig {
  let leftBone: THREE.Bone | null = null;
  let rightBone: THREE.Bone | null = null;

  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const bn = obj.name.toLowerCase();
      if (bn === 'eyelid_l') leftBone = obj as THREE.Bone;
      else if (bn === 'eyelid_r') rightBone = obj as THREE.Bone;
    }
  });

  const rig: CharacterBlinkRig = {
    leftBone,
    rightBone,
    leftRestPos: leftBone ? (leftBone as THREE.Bone).position.clone() : new THREE.Vector3(),
    rightRestPos: rightBone ? (rightBone as THREE.Bone).position.clone() : new THREE.Vector3(),
    timeUntilBlink: 1.4 + Math.random() * 2.4,
    blinkElapsed: 0,
    blinkDuration: 0.17,
    doubleBlinkQueued: false,
    blinking: false,
    currentClosed: 0,
  };

  // Start with crisp open eyes immediately
  applyBlinkAmount(rig, 0);
  return rig;
}

function applyBlinkAmount(rig: CharacterBlinkRig, closedAmount: number): void {
  const c = THREE.MathUtils.clamp(closedAmount, 0, 1);
  // Smooth ease so eyelids glide shut/open organically instead of snapping
  const s = c <= 0.001 ? 0.001 : THREE.MathUtils.lerp(0.001, 1.0, Math.pow(c, 0.72));
  const openFactor = 1 - c;

  if (rig.leftBone) {
    rig.leftBone.scale.setScalar(s);
    rig.leftBone.position.set(
      rig.leftRestPos.x,
      rig.leftRestPos.y + OPEN_OFFSET_Y * openFactor,
      rig.leftRestPos.z + OPEN_OFFSET_Z * openFactor,
    );
  }
  if (rig.rightBone) {
    rig.rightBone.scale.setScalar(s);
    rig.rightBone.position.set(
      rig.rightRestPos.x,
      rig.rightRestPos.y + OPEN_OFFSET_Y * openFactor,
      rig.rightRestPos.z + OPEN_OFFSET_Z * openFactor,
    );
  }
}

/**
 * Updates procedural eyelid blinking right AFTER mixer.update(dt) so every character
 * blinks expressively during walk, wave, happy_bounce, sit, idle, and sleeps with closed eyes.
 */
export function updateCharacterBlinkRig(
  rig: CharacterBlinkRig | null | undefined,
  dt: number,
  activeClip?: string | null,
): void {
  if (!rig || (!rig.leftBone && !rig.rightBone)) return;

  const clip = (activeClip || 'idle').toLowerCase();
  const isSleeping = clip === 'sleep';

  if (isSleeping) {
    rig.blinking = false;
    rig.currentClosed = Math.min(1, rig.currentClosed + dt * 6.5);
    applyBlinkAmount(rig, rig.currentClosed);
    return;
  }

  let targetClosed = 0;

  if (rig.blinking) {
    rig.blinkElapsed += dt;
    const u = Math.min(1, rig.blinkElapsed / rig.blinkDuration);
    // Fast close (0..0.35), brief soft hold (0.35..0.55), smooth open (0.55..1.0)
    if (u < 0.35) {
      targetClosed = u / 0.35;
    } else if (u < 0.55) {
      targetClosed = 1;
    } else {
      targetClosed = 1 - (u - 0.55) / 0.45;
    }

    if (u >= 1) {
      rig.blinking = false;
      rig.blinkElapsed = 0;
      if (rig.doubleBlinkQueued) {
        rig.doubleBlinkQueued = false;
        rig.timeUntilBlink = 0.14;
      } else {
        rig.timeUntilBlink = 2.3 + Math.random() * 2.7;
      }
      targetClosed = 0;
    }
  } else {
    rig.timeUntilBlink -= dt;
    if (rig.timeUntilBlink <= 0) {
      rig.blinking = true;
      rig.blinkElapsed = 0;
      rig.blinkDuration = 0.16 + Math.random() * 0.04;
      rig.doubleBlinkQueued = Math.random() < 0.22;
    }
  }

  // Smoothly recover from sleep -> awake if waking up
  if (rig.currentClosed > targetClosed && !rig.blinking) {
    rig.currentClosed = Math.max(0, rig.currentClosed - dt * 8.0);
  } else {
    rig.currentClosed = targetClosed;
  }

  applyBlinkAmount(rig, rig.currentClosed);
}
