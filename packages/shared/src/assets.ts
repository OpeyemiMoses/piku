import type { SemanticAnimationCue } from './domain.js';

export type AssetType =
  | 'egg'
  | 'creature'
  | 'environment'
  | 'clothing'
  | 'accessory'
  | 'furniture'
  | 'prop';

export interface AssetManifestEntry {
  assetId: string;
  version: string;
  type: AssetType;
  url: string | null; // null when using procedural placeholder before Blender export
  contentHash: string;
  format: 'gltf' | 'glb' | 'placeholder';
  placeholder: boolean;
  compatibleRigs: string[];
  attachmentPoints: string[];
  supportedAnimations: SemanticAnimationCue[];
  placeholderGeometry: {
    shape: 'egg' | 'creature_capsule' | 'hat_cone' | 'scarf_torus' | 'backpack_box' | 'lamp' | 'rug' | 'plant' | 'cushion' | 'room' | 'prop_sphere';
    color: string;
    scale: [number, number, number];
  };
  publicationStatus: 'placeholder' | 'staging' | 'published';
}

export const DEFAULT_RIG_ID = 'piku_biped_v1';

export const ASSET_MANIFEST: Record<string, AssetManifestEntry> = {
  'egg.starter.v1': {
    assetId: 'egg.starter.v1',
    version: '0.1.0-placeholder',
    type: 'egg',
    url: null,
    contentHash: 'placeholder-egg-starter-v1',
    format: 'placeholder',
    placeholder: true,
    compatibleRigs: [],
    attachmentPoints: [],
    supportedAnimations: ['idle', 'curious_reaction', 'celebrate'],
    placeholderGeometry: { shape: 'egg', color: '#f6e7cb', scale: [0.8, 1.05, 0.8] },
    publicationStatus: 'placeholder',
  },
  'creature.piku_sprout.v1': {
    assetId: 'creature.piku_sprout.v1',
    version: '0.1.0-placeholder',
    type: 'creature',
    url: null,
    contentHash: 'placeholder-creature-piku-sprout-v1',
    format: 'placeholder',
    placeholder: true,
    compatibleRigs: [DEFAULT_RIG_ID],
    attachmentPoints: ['socket_head', 'socket_neck', 'socket_back', 'socket_hand_r'],
    supportedAnimations: [
      'idle',
      'walk',
      'run',
      'eat',
      'sleep',
      'play',
      'greet',
      'celebrate',
      'curious_reaction',
      'sad_reaction',
      'surprised_reaction',
    ],
    placeholderGeometry: { shape: 'creature_capsule', color: '#8ad4b8', scale: [0.85, 1.0, 0.85] },
    publicationStatus: 'placeholder',
  },
  'item.explorer_hat.v1': {
    assetId: 'item.explorer_hat.v1',
    version: '0.1.0-placeholder',
    type: 'clothing',
    url: null,
    contentHash: 'placeholder-explorer-hat-v1',
    format: 'placeholder',
    placeholder: true,
    compatibleRigs: [DEFAULT_RIG_ID],
    attachmentPoints: ['socket_head'],
    supportedAnimations: [],
    placeholderGeometry: { shape: 'hat_cone', color: '#d49a5a', scale: [0.45, 0.35, 0.45] },
    publicationStatus: 'placeholder',
  },
  'item.cozy_scarf.v1': {
    assetId: 'item.cozy_scarf.v1',
    version: '0.1.0-placeholder',
    type: 'clothing',
    url: null,
    contentHash: 'placeholder-cozy-scarf-v1',
    format: 'placeholder',
    placeholder: true,
    compatibleRigs: [DEFAULT_RIG_ID],
    attachmentPoints: ['socket_neck'],
    supportedAnimations: [],
    placeholderGeometry: { shape: 'scarf_torus', color: '#e07a5f', scale: [0.42, 0.14, 0.42] },
    publicationStatus: 'placeholder',
  },
  'item.trail_pack.v1': {
    assetId: 'item.trail_pack.v1',
    version: '0.1.0-placeholder',
    type: 'accessory',
    url: null,
    contentHash: 'placeholder-trail-pack-v1',
    format: 'placeholder',
    placeholder: true,
    compatibleRigs: [DEFAULT_RIG_ID],
    attachmentPoints: ['socket_back'],
    supportedAnimations: [],
    placeholderGeometry: { shape: 'backpack_box', color: '#5c7f67', scale: [0.38, 0.45, 0.25] },
    publicationStatus: 'placeholder',
  },
  'item.warm_lamp.v1': {
    assetId: 'item.warm_lamp.v1',
    version: '0.1.0-placeholder',
    type: 'furniture',
    url: null,
    contentHash: 'placeholder-warm-lamp-v1',
    format: 'placeholder',
    placeholder: true,
    compatibleRigs: [],
    attachmentPoints: [],
    supportedAnimations: [],
    placeholderGeometry: { shape: 'lamp', color: '#f2cc8f', scale: [0.35, 0.9, 0.35] },
    publicationStatus: 'placeholder',
  },
  'item.woven_rug.v1': {
    assetId: 'item.woven_rug.v1',
    version: '0.1.0-placeholder',
    type: 'furniture',
    url: null,
    contentHash: 'placeholder-woven-rug-v1',
    format: 'placeholder',
    placeholder: true,
    compatibleRigs: [],
    attachmentPoints: [],
    supportedAnimations: [],
    placeholderGeometry: { shape: 'rug', color: '#b5838d', scale: [1.8, 0.04, 1.3] },
    publicationStatus: 'placeholder',
  },
  'item.potted_fern.v1': {
    assetId: 'item.potted_fern.v1',
    version: '0.1.0-placeholder',
    type: 'furniture',
    url: null,
    contentHash: 'placeholder-potted-fern-v1',
    format: 'placeholder',
    placeholder: true,
    compatibleRigs: [],
    attachmentPoints: [],
    supportedAnimations: [],
    placeholderGeometry: { shape: 'plant', color: '#52b788', scale: [0.45, 0.7, 0.45] },
    publicationStatus: 'placeholder',
  },
  'item.floor_cushion.v1': {
    assetId: 'item.floor_cushion.v1',
    version: '0.1.0-placeholder',
    type: 'furniture',
    url: null,
    contentHash: 'placeholder-floor-cushion-v1',
    format: 'placeholder',
    placeholder: true,
    compatibleRigs: [],
    attachmentPoints: [],
    supportedAnimations: [],
    placeholderGeometry: { shape: 'cushion', color: '#90a955', scale: [0.65, 0.22, 0.65] },
    publicationStatus: 'placeholder',
  },
  'item.generic_prop.v1': {
    assetId: 'item.generic_prop.v1',
    version: '0.1.0-placeholder',
    type: 'prop',
    url: null,
    contentHash: 'placeholder-generic-prop-v1',
    format: 'placeholder',
    placeholder: true,
    compatibleRigs: [DEFAULT_RIG_ID],
    attachmentPoints: ['socket_hand_r'],
    supportedAnimations: [],
    placeholderGeometry: { shape: 'prop_sphere', color: '#f4a261', scale: [0.25, 0.25, 0.25] },
    publicationStatus: 'placeholder',
  },
};

export function resolveAsset(assetId: string): AssetManifestEntry {
  return ASSET_MANIFEST[assetId] ?? ASSET_MANIFEST['item.generic_prop.v1'];
}
