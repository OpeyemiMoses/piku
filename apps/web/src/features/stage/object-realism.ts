import * as THREE from 'three';

type SurfaceKind = 'glass' | 'food' | 'fabric' | 'metal' | 'wood' | 'ceramic' | 'foliage' | 'default';

const bumpTextureCache: Partial<Record<'wood' | 'fabric' | 'metal' | 'organic', THREE.CanvasTexture>> = {};
let cachedContactShadowTex: THREE.CanvasTexture | null = null;

function createProceduralBumpTexture(kind: 'wood' | 'fabric' | 'metal' | 'organic'): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (bumpTextureCache[kind]) return bumpTextureCache[kind]!;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;

  let seed = kind === 'wood' ? 104729 : kind === 'fabric' ? 224737 : kind === 'metal' ? 350377 : 479909;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = x / size;
      const ny = y / size;
      let val = 128;

      if (kind === 'wood') {
        // Warm horizontal wood grain rings + subtle fiber streaks
        const warp = Math.sin(nx * Math.PI * 4) * 0.08 + Math.cos(ny * Math.PI * 6) * 0.04;
        const rings = Math.sin((ny + warp) * Math.PI * 26) * 18 + Math.sin(ny * Math.PI * 64) * 7;
        val = 128 + rings + (rand() - 0.5) * 14;
      } else if (kind === 'fabric') {
        // Tactile woven textile cross-hatch + soft plush fuzz
        const weaveX = Math.sin(nx * Math.PI * 48) * 14;
        const weaveY = Math.sin(ny * Math.PI * 48) * 14;
        const cross = ((x + y) % 4 < 2 ? 6 : -6);
        val = 128 + (weaveX + weaveY) * 0.65 + cross + (rand() - 0.5) * 16;
      } else if (kind === 'metal') {
        // Fine brushed satin metallic micro-lines
        const brush = Math.sin(ny * Math.PI * 96) * 6 + Math.sin(nx * Math.PI * 8) * 4;
        val = 128 + brush + (rand() - 0.5) * 12;
      } else {
        // Soft organic tactile micro-dimple for foods, ceramics, fruits, stone, leaves
        const soft =
          Math.sin(nx * Math.PI * 22 + Math.cos(ny * Math.PI * 18) * 1.1) * 10 +
          Math.cos(ny * Math.PI * 24) * 8;
        val = 128 + soft + (rand() - 0.5) * 20;
      }

      const clamped = Math.max(0, Math.min(255, Math.round(val)));
      data[idx] = clamped;
      data[idx + 1] = clamped;
      data[idx + 2] = clamped;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(kind === 'wood' ? 3 : kind === 'fabric' ? 6 : 4, kind === 'wood' ? 3 : kind === 'fabric' ? 6 : 4);
  tex.needsUpdate = true;
  bumpTextureCache[kind] = tex;
  return tex;
}

/**
 * Creates a soft radial ambient occlusion contact shadow disc so tabletop, inspector,
 * and room objects feel physically grounded and weighted.
 */
export function createSoftContactShadow(radius = 0.85, opacity = 0.28): THREE.Mesh {
  if (!cachedContactShadowTex && typeof document !== 'undefined') {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
      grad.addColorStop(0.0, 'rgba(20, 24, 34, 0.72)');
      grad.addColorStop(0.45, 'rgba(20, 24, 34, 0.34)');
      grad.addColorStop(0.78, 'rgba(20, 24, 34, 0.08)');
      grad.addColorStop(1.0, 'rgba(20, 24, 34, 0.0)');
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
      color: '#1A1C24',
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

  return 'default';
}

/**
 * Upgrades every non-pet 3D object mesh (furniture, foods, toys, keepsakes, crafted items,
 * partner emblems, gift boxes, rooms, and world props) into tactile Pixar-toy MeshPhysicalMaterial
 * with material-specific sheen, clearcoat glaze, micro-surface bump grain, and studio reflections.
 * Strictly skips pet/character meshes if ever encountered.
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
    // Skip if already upgraded
    if (src.userData?.__pikuTactileUpgraded) return src;

    const surface = classifySurface(meshName, src.name || '', hint, src);
    const cacheKey = `${src.uuid}:${surface}`;
    const existing = converted.get(cacheKey);
    if (existing) return existing;

    const hasNormal = Boolean(src.normalMap);
    const hasEmissive = src.emissive && (src.emissive.r + src.emissive.g + src.emissive.b) > 0.05;

    let roughness = src.roughness;
    let metalness = src.metalness;
    let sheen = 0.24;
    let sheenRoughness = 0.64;
    let sheenColor = new THREE.Color('#FFFBF2');
    let clearcoat = 0.1;
    let clearcoatRoughness = 0.44;
    let envMapIntensity = 0.78;
    let bumpKind: 'wood' | 'fabric' | 'metal' | 'organic' | null = 'organic';
    let bumpScale = 0.0028;

    switch (surface) {
      case 'glass':
        roughness = Math.min(roughness, 0.15);
        metalness = Math.min(metalness, 0.1);
        sheen = 0.1;
        clearcoat = 1.0;
        clearcoatRoughness = 0.06;
        envMapIntensity = 1.25;
        bumpKind = null;
        break;
      case 'food':
        roughness = Math.max(0.26, Math.min(0.56, roughness * 0.82));
        metalness = Math.min(metalness, 0.04);
        sheen = 0.32;
        sheenRoughness = 0.56;
        sheenColor = new THREE.Color('#FFF3DF');
        clearcoat = 0.56;
        clearcoatRoughness = 0.22;
        envMapIntensity = 0.96;
        bumpKind = 'organic';
        bumpScale = 0.0038;
        break;
      case 'fabric':
        roughness = Math.max(0.72, Math.min(0.92, roughness));
        metalness = 0.0;
        sheen = 0.9;
        sheenRoughness = 0.5;
        sheenColor = new THREE.Color('#FFF9F0');
        clearcoat = 0.0;
        envMapIntensity = 0.58;
        bumpKind = 'fabric';
        bumpScale = 0.0052;
        break;
      case 'metal':
        roughness = Math.max(0.16, Math.min(0.38, roughness * 0.84));
        metalness = Math.max(0.72, metalness);
        sheen = 0.0;
        clearcoat = 0.36;
        clearcoatRoughness = 0.16;
        envMapIntensity = 1.22;
        bumpKind = 'metal';
        bumpScale = 0.002;
        break;
      case 'wood':
        roughness = Math.max(0.45, Math.min(0.72, roughness * 0.88));
        metalness = Math.min(metalness, 0.05);
        sheen = 0.2;
        sheenRoughness = 0.68;
        sheenColor = new THREE.Color('#FFF2DC');
        clearcoat = 0.24;
        clearcoatRoughness = 0.36;
        envMapIntensity = 0.8;
        bumpKind = 'wood';
        bumpScale = 0.0065;
        break;
      case 'ceramic':
        roughness = Math.max(0.22, Math.min(0.46, roughness * 0.8));
        metalness = Math.min(metalness, 0.08);
        sheen = 0.24;
        sheenRoughness = 0.52;
        clearcoat = 0.72;
        clearcoatRoughness = 0.14;
        envMapIntensity = 1.04;
        bumpKind = 'organic';
        bumpScale = 0.0022;
        break;
      case 'foliage':
        roughness = Math.max(0.56, Math.min(0.8, roughness * 0.92));
        metalness = 0.0;
        sheen = 0.44;
        sheenRoughness = 0.6;
        sheenColor = new THREE.Color('#E9FBD8');
        clearcoat = 0.14;
        clearcoatRoughness = 0.44;
        envMapIntensity = 0.66;
        bumpKind = 'organic';
        bumpScale = 0.0036;
        break;
      default:
        roughness = Math.max(0.46, Math.min(0.78, roughness * 0.9));
        metalness = Math.min(metalness, 0.15);
        sheen = 0.26;
        sheenRoughness = 0.64;
        clearcoat = 0.14;
        clearcoatRoughness = 0.42;
        envMapIntensity = 0.76;
        bumpKind = 'organic';
        bumpScale = 0.003;
        break;
    }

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
      emissiveIntensity: hasEmissive ? src.emissiveIntensity : 0,
      alphaMap: src.alphaMap,
      alphaTest: src.alphaTest,
      transparent: src.transparent,
      opacity: src.opacity,
      side: src.side,
      vertexColors: src.vertexColors,
      flatShading: src.flatShading,
      depthWrite: src.depthWrite,
      roughness,
      metalness,
      sheen,
      sheenRoughness,
      sheenColor,
      clearcoat,
      clearcoatRoughness,
      envMapIntensity,
    });

    if (!hasNormal && bumpKind) {
      const bump = createProceduralBumpTexture(bumpKind);
      if (bump) {
        phys.bumpMap = bump;
        phys.bumpScale = bumpScale;
      }
    }

    phys.userData.__pikuTactileUpgraded = true;
    phys.needsUpdate = true;
    converted.set(cacheKey, phys);
    return phys;
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mn = (mesh.name || '').toLowerCase();
    // Never touch companion eyelids or pet meshes if ever passed accidentally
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
