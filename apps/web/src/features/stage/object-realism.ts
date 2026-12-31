import * as THREE from 'three';

type SurfaceKind = 'glass' | 'food' | 'fabric' | 'metal' | 'wood' | 'ceramic' | 'foliage' | 'stone';
type TexturePackKind = 'wood' | 'fabric' | 'metal' | 'stone' | 'organic' | 'foliage';

interface ProceduralPbrPack {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const pbrPackCache: Partial<Record<TexturePackKind, ProceduralPbrPack>> = {};
let cachedContactShadowTex: THREE.CanvasTexture | null = null;

/**
 * Deterministic 2D value noise for seamless tileable procedural PBR heightfields.
 */
function tileNoise(x: number, y: number, period: number, seed: number): number {
  const xi = ((Math.floor(x) % period) + period) % period;
  const yi = ((Math.floor(y) % period) + period) % period;
  const xf = x - Math.floor(x);
  const yf = y - Math.floor(y);
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const hash = (a: number, b: number) => {
    const h = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
    return h - Math.floor(h);
  };

  const x1 = (xi + 1) % period;
  const y1 = (yi + 1) % period;
  const n00 = hash(xi, yi);
  const n10 = hash(x1, yi);
  const n01 = hash(xi, y1);
  const n11 = hash(x1, y1);

  return (n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v;
}

function fbmTile(nx: number, ny: number, baseFreq: number, seed: number): number {
  let sum = 0;
  let amp = 0.58;
  let freq = baseFreq;
  for (let o = 0; o < 3; o++) {
    sum += tileNoise(nx * freq, ny * freq, freq, seed + o * 19) * amp;
    freq *= 2;
    amp *= 0.48;
  }
  return sum;
}

/**
 * Generates paired tileable RGB Tangent-Space Normal Map + Roughness Map in memory
 * so non-pet 3D objects have genuine micro-relief, shadow depth, and surface variation
 * (never flat uniform plastic or bleached white sheen).
 */
function getProceduralPbrPack(kind: TexturePackKind): ProceduralPbrPack | null {
  if (typeof document === 'undefined') return null;
  if (pbrPackCache[kind]) return pbrPackCache[kind]!;

  const size = 128;
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const idx = y * size + x;

      if (kind === 'wood') {
        const warp = (fbmTile(nx, ny, 4, 11) - 0.5) * 0.22;
        const grain = Math.sin((ny * 18 + warp * 14) * Math.PI * 2) * 0.5 + 0.5;
        const fineFibers = fbmTile(nx * 0.35, ny * 2.5, 16, 23);
        const pores = grain < 0.22 ? 0.18 : 0.72;
        const h = grain * 0.52 + fineFibers * 0.32 + pores * 0.16;
        height[idx] = h;
        // Wood pores are rougher (darker specular), raised grain ridges are satin
        rough[idx] = 0.58 + (1 - h) * 0.34;
      } else if (kind === 'fabric') {
        const threadX = Math.sin(nx * Math.PI * 2 * 36) * 0.5 + 0.5;
        const threadY = Math.sin(ny * Math.PI * 2 * 36) * 0.5 + 0.5;
        const checker = ((Math.floor(nx * 36) + Math.floor(ny * 36)) & 1) === 0;
        const weave = checker ? threadX * 0.75 + threadY * 0.25 : threadY * 0.75 + threadX * 0.25;
        const fuzz = fbmTile(nx, ny, 16, 41);
        const h = weave * 0.72 + fuzz * 0.28;
        height[idx] = h;
        rough[idx] = 0.82 + (1 - h) * 0.16;
      } else if (kind === 'metal') {
        const brush = fbmTile(nx * 0.25, ny * 3.0, 24, 59);
        const micro = fbmTile(nx, ny, 12, 71);
        const h = brush * 0.7 + micro * 0.3;
        height[idx] = h;
        rough[idx] = 0.2 + (1 - h) * 0.24;
      } else if (kind === 'stone') {
        const macro = fbmTile(nx, ny, 6, 83);
        const grit = fbmTile(nx, ny, 24, 97);
        const pit = macro < 0.32 ? macro * 0.55 : macro;
        const h = pit * 0.65 + grit * 0.35;
        height[idx] = h;
        rough[idx] = 0.68 + (1 - h) * 0.28;
      } else if (kind === 'foliage') {
        const vein = Math.abs(Math.sin((nx * 8 + ny * 4) * Math.PI * 2));
        const cell = fbmTile(nx, ny, 14, 113);
        const h = vein * 0.42 + cell * 0.58;
        height[idx] = h;
        rough[idx] = 0.64 + (1 - h) * 0.26;
      } else {
        // Organic food/fruit/ceramic tactile skin
        const dimple = fbmTile(nx, ny, 10, 131);
        const micro = fbmTile(nx, ny, 24, 149);
        const h = dimple * 0.62 + micro * 0.38;
        height[idx] = h;
        rough[idx] = 0.42 + (1 - h) * 0.32;
      }
    }
  }

  // Sobel gradient -> RGB Tangent-Space Normal Map
  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d');
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  if (!nCtx || !rCtx) return null;

  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const strength =
    kind === 'fabric' ? 3.2 : kind === 'wood' ? 2.8 : kind === 'stone' ? 3.0 : kind === 'metal' ? 1.4 : 2.2;

  const sampleH = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = (sampleH(x + 1, y) - sampleH(x - 1, y)) * strength;
      const dy = (sampleH(x, y + 1) - sampleH(x, y - 1)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      nImg.data[idx] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      const rv = Math.max(0, Math.min(255, Math.round(rough[y * size + x] * 255)));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const repeat = kind === 'fabric' ? 5 : kind === 'wood' ? 3 : kind === 'stone' ? 3 : 4;
  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeat, repeat);
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeat, repeat);
  roughnessMap.needsUpdate = true;

  const pack = { normalMap, roughnessMap };
  pbrPackCache[kind] = pack;
  return pack;
}

/**
 * Creates a soft radial ambient occlusion contact shadow disc so tabletop, inspector,
 * and room objects feel physically grounded and weighted.
 */
export function createSoftContactShadow(radius = 0.85, opacity = 0.36): THREE.Mesh {
  if (!cachedContactShadowTex && typeof document !== 'undefined') {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
      grad.addColorStop(0.0, 'rgba(14, 16, 24, 0.82)');
      grad.addColorStop(0.42, 'rgba(14, 16, 24, 0.42)');
      grad.addColorStop(0.76, 'rgba(14, 16, 24, 0.1)');
      grad.addColorStop(1.0, 'rgba(14, 16, 24, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    cachedContactShadowTex = tex;
  }

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: cachedContactShadowTex ?? undefined,
      color: '#12141C',
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}

function classifySurface(
  meshName: string,
  matName: string,
  hint: string,
  src: THREE.MeshStandardMaterial,
): SurfaceKind {
  const hay = `${meshName} ${matName} ${hint}`.toLowerCase();

  if (
    src.transparent &&
    src.opacity < 0.92 &&
    !hay.includes('leaf') &&
    !hay.includes('foliage') &&
    !hay.includes('flame')
  ) {
    return 'glass';
  }
  if (
    hay.includes('glass') ||
    hay.includes('crystal') ||
    hay.includes('diamond') ||
    hay.includes('gem') ||
    hay.includes('ruby') ||
    hay.includes('amethyst') ||
    hay.includes('geode') ||
    hay.includes('potion') ||
    hay.includes('elixir') ||
    hay.includes('snow_globe') ||
    hay.includes('snowglobe') ||
    hay.includes('water') ||
    hay.includes('lens') ||
    hay.includes('prism') ||
    hay.includes('ice')
  ) {
    return 'glass';
  }
  if (
    hay.includes('food') ||
    hay.includes('apple') ||
    hay.includes('berry') ||
    hay.includes('donut') ||
    hay.includes('cupcake') ||
    hay.includes('pancake') ||
    hay.includes('ramen') ||
    hay.includes('pie') ||
    hay.includes('tart') ||
    hay.includes('croissant') ||
    hay.includes('cocoa') ||
    hay.includes('smoothie') ||
    hay.includes('gingerbread') ||
    hay.includes('mochi') ||
    hay.includes('frosting') ||
    hay.includes('glaze') ||
    hay.includes('jam') ||
    hay.includes('honey') ||
    hay.includes('pastry')
  ) {
    return 'food';
  }
  if (
    hay.includes('fabric') ||
    hay.includes('cloth') ||
    hay.includes('rug') ||
    hay.includes('bed') ||
    hay.includes('pillow') ||
    hay.includes('mattress') ||
    hay.includes('blanket') ||
    hay.includes('cushion') ||
    hay.includes('velvet') ||
    hay.includes('plush') ||
    hay.includes('tent') ||
    hay.includes('umbrella') ||
    hay.includes('curtain') ||
    hay.includes('ribbon') ||
    hay.includes('bow') ||
    hay.includes('knit') ||
    hay.includes('nest') ||
    hay.includes('woven') ||
    hay.includes('scarf')
  ) {
    return 'fabric';
  }
  if (
    src.metalness >= 0.45 ||
    hay.includes('metal') ||
    hay.includes('gold') ||
    hay.includes('brass') ||
    hay.includes('silver') ||
    hay.includes('bronze') ||
    hay.includes('steel') ||
    hay.includes('iron') ||
    hay.includes('coin') ||
    hay.includes('crown') ||
    hay.includes('ring') ||
    hay.includes('bell') ||
    hay.includes('trophy') ||
    hay.includes('compass') ||
    hay.includes('spyglass') ||
    hay.includes('emblem') ||
    hay.includes('charm') ||
    hay.includes('clock') ||
    hay.includes('camera')
  ) {
    return 'metal';
  }
  if (
    hay.includes('wood') ||
    hay.includes('oak') ||
    hay.includes('pine') ||
    hay.includes('plank') ||
    hay.includes('floor') ||
    hay.includes('wainscot') ||
    hay.includes('table') ||
    hay.includes('shelf') ||
    hay.includes('bookshelf') ||
    hay.includes('desk') ||
    hay.includes('bench') ||
    hay.includes('chair') ||
    hay.includes('stool') ||
    hay.includes('fence') ||
    hay.includes('dock') ||
    hay.includes('bridge') ||
    hay.includes('chest') ||
    hay.includes('pedestal') ||
    hay.includes('boat') ||
    hay.includes('oar') ||
    hay.includes('board') ||
    hay.includes('cabin') ||
    hay.includes('bark') ||
    hay.includes('trunk')
  ) {
    return 'wood';
  }
  if (
    hay.includes('ceramic') ||
    hay.includes('porcelain') ||
    hay.includes('egg') ||
    hay.includes('shell') ||
    hay.includes('pearl') ||
    hay.includes('ball') ||
    hay.includes('toy') ||
    hay.includes('bowl') ||
    hay.includes('mug') ||
    hay.includes('cup') ||
    hay.includes('lamp') ||
    hay.includes('lantern') ||
    hay.includes('gift') ||
    hay.includes('parcel') ||
    hay.includes('balloon') ||
    hay.includes('scooter') ||
    hay.includes('vase') ||
    hay.includes('pot')
  ) {
    return 'ceramic';
  }
  if (
    hay.includes('leaf') ||
    hay.includes('leaves') ||
    hay.includes('foliage') ||
    hay.includes('grass') ||
    hay.includes('bush') ||
    hay.includes('hedge') ||
    hay.includes('tree') ||
    hay.includes('flower') ||
    hay.includes('petal') ||
    hay.includes('moss') ||
    hay.includes('plant') ||
    hay.includes('vine')
  ) {
    return 'foliage';
  }

  return 'stone';
}

/**
 * Upgrades non-pet 3D objects with deep, grounded physical surface realism:
 * real tangent-space normal maps, paired roughness variation, rich color depth,
 * and calibrated reflections without chalky white overexposure.
 */
export function applyTactileObjectRealism(
  root: THREE.Object3D,
  hint = '',
  options?: { castShadow?: boolean; receiveShadow?: boolean },
): void {
  const castShadow = options?.castShadow ?? true;
  const receiveShadow = options?.receiveShadow ?? true;
  const converted = new Map<string, THREE.Material>();

  const upgradeMat = (src: THREE.Material, meshName: string): THREE.Material => {
    if (!(src instanceof THREE.MeshStandardMaterial)) return src;
    if (src.userData?.__pikuTactileUpgraded) return src;

    const surface = classifySurface(meshName, src.name || '', hint, src);
    const cacheKey = `${src.uuid}:${surface}`;
    const existing = converted.get(cacheKey);
    if (existing) return existing;

    const hasNormal = Boolean(src.normalMap);
    const hasRoughMap = Boolean(src.roughnessMap);
    const hasEmissive = src.emissive && src.emissive.r + src.emissive.g + src.emissive.b > 0.05;

    // Grounded, slightly deeper richness for non-textured matte surfaces so lighting carves real depth
    const baseColor = src.color.clone();
    if (!src.map && !hasEmissive && surface !== 'glass' && surface !== 'metal') {
      baseColor.multiplyScalar(0.92);
    }

    let roughness = src.roughness;
    let metalness = src.metalness;
    let sheen = 0.0;
    let sheenRoughness = 0.8;
    let sheenColor = baseColor.clone();
    let clearcoat = 0.0;
    let clearcoatRoughness = 0.35;
    let envMapIntensity = 0.35;
    let packKind: TexturePackKind | null = 'stone';
    let normalStrength = 0.55;

    switch (surface) {
      case 'glass':
        roughness = Math.min(roughness, 0.1);
        metalness = Math.min(metalness, 0.06);
        clearcoat = 1.0;
        clearcoatRoughness = 0.05;
        envMapIntensity = 1.05;
        packKind = null;
        break;
      case 'food':
        roughness = 0.52;
        metalness = 0.0;
        clearcoat = 0.38;
        clearcoatRoughness = 0.26;
        envMapIntensity = 0.45;
        packKind = 'organic';
        normalStrength = 0.58;
        break;
      case 'fabric':
        roughness = 0.94;
        metalness = 0.0;
        // Color-matched subtle textile sheen (never white!)
        sheen = 0.28;
        sheenRoughness = 0.78;
        sheenColor = baseColor.clone().lerp(new THREE.Color('#D8CFC4'), 0.2);
        clearcoat = 0.0;
        envMapIntensity = 0.18;
        packKind = 'fabric';
        normalStrength = 0.85;
        break;
      case 'metal':
        roughness = Math.max(0.18, Math.min(0.36, roughness * 0.82));
        metalness = Math.max(0.84, metalness);
        clearcoat = 0.18;
        clearcoatRoughness = 0.18;
        envMapIntensity = 0.95;
        packKind = 'metal';
        normalStrength = 0.38;
        break;
      case 'wood':
        roughness = 0.74;
        metalness = 0.02;
        clearcoat = 0.1;
        clearcoatRoughness = 0.42;
        envMapIntensity = 0.34;
        packKind = 'wood';
        normalStrength = 0.76;
        break;
      case 'ceramic':
        roughness = 0.34;
        metalness = Math.min(metalness, 0.05);
        clearcoat = 0.55;
        clearcoatRoughness = 0.16;
        envMapIntensity = 0.62;
        packKind = 'organic';
        normalStrength = 0.3;
        break;
      case 'foliage':
        roughness = 0.8;
        metalness = 0.0;
        sheen = 0.12;
        sheenRoughness = 0.82;
        sheenColor = baseColor.clone().multiplyScalar(1.08);
        clearcoat = 0.04;
        clearcoatRoughness = 0.55;
        envMapIntensity = 0.24;
        packKind = 'foliage';
        normalStrength = 0.62;
        break;
      default:
        // Stone, plaster, masonry, walls, cottages
        roughness = 0.84;
        metalness = Math.min(metalness, 0.08);
        clearcoat = 0.0;
        envMapIntensity = 0.24;
        packKind = 'stone';
        normalStrength = 0.64;
        break;
    }

    const pack = packKind ? getProceduralPbrPack(packKind) : null;

    const phys = new THREE.MeshPhysicalMaterial({
      name: src.name,
      color: baseColor,
      map: src.map,
      normalMap: hasNormal ? src.normalMap : pack?.normalMap ?? null,
      normalScale: hasNormal
        ? src.normalScale
          ? src.normalScale.clone()
          : new THREE.Vector2(1, 1)
        : new THREE.Vector2(normalStrength, normalStrength),
      roughnessMap: hasRoughMap ? src.roughnessMap : pack?.roughnessMap ?? null,
      metalnessMap: src.metalnessMap,
      aoMap: src.aoMap,
      aoMapIntensity: src.aoMapIntensity,
      emissive: src.emissive.clone(),
      emissiveMap: src.emissiveMap,
      emissiveIntensity: hasEmissive ? src.emissiveIntensity : 0,
      alphaMap: src.alphaMap,
      alphaTest: src.alphaTest,
      transparent: src.transparent,
      opacity: src.opacity,
      side: src.side,
      vertexColors: src.vertexColors,
      flatShading: src.flatShading,
      depthWrite: src.depthWrite,
      roughness: hasRoughMap ? roughness : pack?.roughnessMap ? Math.min(1, roughness * 1.05) : roughness,
      metalness,
      sheen,
      sheenRoughness,
      sheenColor,
      clearcoat,
      clearcoatRoughness,
      envMapIntensity,
    });

    phys.userData.__pikuTactileUpgraded = true;
    phys.needsUpdate = true;
    converted.set(cacheKey, phys);
    return phys;
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mn = (mesh.name || '').toLowerCase();
    if (mn.includes('eyelid') || mn.includes('_lid_') || mn.includes('piku_comp_')) return;

    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => upgradeMat(m, mesh.name || ''));
    } else if (mesh.material) {
      mesh.material = upgradeMat(mesh.material, mesh.name || '');
    }
  });
}
