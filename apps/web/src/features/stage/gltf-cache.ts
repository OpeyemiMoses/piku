import type * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

const MAX_CACHED_MODELS = 96;
const sharedLoader = new GLTFLoader();
const parsedCache = new Map<string, GLTF>();
const inflightCache = new Map<string, Promise<GLTF>>();

function touchCache(url: string, gltf: GLTF): void {
  if (parsedCache.has(url)) {
    parsedCache.delete(url);
  }
  parsedCache.set(url, gltf);
  while (parsedCache.size > MAX_CACHED_MODELS) {
    const oldestKey = parsedCache.keys().next().value;
    if (!oldestKey) break;
    parsedCache.delete(oldestKey);
  }
}

function hasSkinnedMesh(root: THREE.Object3D): boolean {
  let skinned = false;
  root.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      skinned = true;
    }
  });
  return skinned;
}

function cloneGltfResult(gltf: GLTF): GLTF {
  const clonedScene = hasSkinnedMesh(gltf.scene) ? cloneSkinned(gltf.scene) : gltf.scene.clone(true);
  return {
    ...gltf,
    scene: clonedScene as THREE.Group,
    scenes: [clonedScene as THREE.Group],
    animations: gltf.animations,
  };
}

/**
 * Shared cached GLTF loader with in-flight request deduplication and safe
 * SkeletonUtils cloning for rigged models. Eliminates redundant network
 * downloads and binary GLB parsing when switching between Home and Explore
 * or rendering repeated world props.
 */
export function loadCachedGltf(
  url: string,
  onLoad: (gltf: GLTF) => void,
  onError?: (err: unknown) => void,
): void {
  const hit = parsedCache.get(url);
  if (hit) {
    touchCache(url, hit);
    queueMicrotask(() => {
      try {
        onLoad(cloneGltfResult(hit));
      } catch (err) {
        onError?.(err);
      }
    });
    return;
  }

  let promise = inflightCache.get(url);
  if (!promise) {
    promise = new Promise<GLTF>((resolve, reject) => {
      sharedLoader.load(
        url,
        (gltf) => {
          inflightCache.delete(url);
          touchCache(url, gltf);
          resolve(gltf);
        },
        undefined,
        (err) => {
          inflightCache.delete(url);
          reject(err);
        },
      );
    });
    inflightCache.set(url, promise);
  }

  promise.then(
    (gltf) => {
      try {
        onLoad(cloneGltfResult(gltf));
      } catch (err) {
        onError?.(err);
      }
    },
    (err) => {
      onError?.(err);
    },
  );
}

/**
 * Drop-in GLTFLoader-compatible shim backed by loadCachedGltf so existing
 * loader.load(url, onLoad, onProgress, onError) call sites gain instant
 * deduplication and memory caching without changing callback logic.
 */
export function createCachedGltfLoader(): {
  load: (
    url: string,
    onLoad: (gltf: GLTF) => void,
    _onProgress?: unknown,
    onError?: (err: unknown) => void,
  ) => void;
} {
  return {
    load(url, onLoad, _onProgress, onError) {
      loadCachedGltf(url, onLoad, onError);
    },
  };
}
