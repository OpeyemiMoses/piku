import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createCachedGltfLoader } from './gltf-cache.ts';
import {
  DEST_THEME,
  HOME_DECOR_THEMES,
  REAL_WORLD_ITEMS,
  getHomeRoomConfig,
  getSpecies,
  resolveEffectiveSeason,
  type AnimationClipName,
  type WorldDigSpotSpec,
  type WorldNpcSpec,
  type WorldPickupSpec,
} from './models.constants.ts';
import {
  WORLD_LANDMARKS,
  type WorldBaristaSpec,
  type WorldBridgeSpec,
  type WorldColliderSpec,
  type WorldInteractableSpec,
  type WorldWaterZoneSpec,
} from './world-landmarks.ts';
import { getSurfaceForDestination, pikuSfx } from '../../shared/lib/audio-engine.ts';
import {
  applyPixarCharacterLook,
  attachPixarStudioEnvironment,
  createCharacterBlinkRig,
  updateCharacterBlinkRig,
  type CharacterBlinkRig,
} from './character-look.ts';
import { applyTactileObjectRealism } from './object-realism.ts';
import {
  getVehiclesForDestination,
  type VehicleKind,
  type WorldVehicleSpec,
} from './vehicles.constants.ts';
import {
  getSocialPropsForDestination,
  type WeatherMode,
  type WorldSocialPropSpec,
} from './social-world.constants.ts';
import {
  getPartnerPlaceForDestination,
  PARTNER_PLACES,
  type PartnerPlaceSpec,
} from '../partners/partner-worlds.constants.ts';
import {
  drawPhotoIntoWallFrameCanvas,
  type CompanionPhotoRecord,
} from '../../shared/lib/photo-renderer.ts';

export type HomeInteractKind =
  | 'bed'
  | 'bowl'
  | 'trophy_shelf'
  | 'pedestal'
  | 'ball'
  | 'lamp'
  | 'fern'
  | 'cushion'
  | 'teddy'
  | 'bubble_wand'
  | 'drum'
  | 'armchair'
  | 'bookshelf'
  | 'wardrobe'
  | 'clock'
  | 'hero_prop'
  | 'dining_table'
  | 'dining_food'
  | 'meal_pancake'
  | 'meal_ramen'
  | 'meal_pie'
  | 'floor';

export interface OwnedDiningFood {
  instanceId: string;
  itemDefinitionId: string;
  name: string;
  assetUrl: string;
  quantity: number;
}

export interface RoomPlacementItem {
  id: string;
  room_id?: string;
  item_definition_id: string;
}

export type SanctuaryChoreography =
  | 'idle'
  | 'nap'
  | 'eat'
  | 'play'
  | 'comfort'
  | 'walk'
  | 'wave'
  | 'run'
  | 'hop'
  | 'stretch'
  | 'celebrate'
  | 'surprised'
  | 'roll'
  | 'shake'
  | 'dig'
  | 'swim'
  | 'glide'
  | 'sad'
  | 'shy'
  | 'angry';
export type ExploreCameraPreset = 'explorer' | 'closeup' | 'scenic';

export interface NearbyWorldTarget {
  kind: 'pickup' | 'dig_spot' | 'npc' | 'landmark' | 'stand_up' | 'vehicle' | 'dismount' | 'social_prop' | 'partner_place' | null;
  id?: string;
  landmarkKind?: WorldInteractableSpec['kind'];
  label: string;
  emoji: string;
}

export interface ActiveVehicleUiState {
  id: string;
  kind: VehicleKind;
  name: string;
  emoji: string;
  altitude: number;
  landing: boolean;
}

interface ThreeStageProps {
  mode: 'egg' | 'companion';
  speciesSlug?: string;
  modelUrl: string;
  destinationId?: string;
  choreography?: SanctuaryChoreography;
  choreographyKey?: number;
  wobbleTriggerKey?: number;
  eggProgress?: number;
  hatchSequence?: 'idle' | 'hatching' | 'revealed';
  hatchCompanionModelUrl?: string;
  onHatchRevealComplete?: () => void;
  trophyItemIds?: string[];
  ballTossTriggerKey?: number;
  activeFoodAssetUrl?: string | null;
  homeDecorThemeId?: string;
  roomPlacements?: RoomPlacementItem[];
  worldNpcs?: WorldNpcSpec[];
  worldPickups?: WorldPickupSpec[];
  worldDigSpots?: WorldDigSpotSpec[];
  collectedPickupIds?: string[];
  dpadVector?: { x: number; y: number };
  autoExplore?: boolean;
  interactTriggerKey?: number;
  cameraPreset?: ExploreCameraPreset;
  cameraPresetKey?: number;
  kitToolTrigger?: { key: number; toolId: string; toolName: string; modelUrl?: string; actionType: string } | null;
  rotatedLandscape?: boolean;
  disableTouchOrbit?: boolean;
  height?: number | string;
  onTapModel?: () => void;
  onHomeObjectTap?: (
    kind: HomeInteractKind,
    meta?: {
      lampOn?: boolean;
      foodItemId?: string;
      foodInstanceId?: string;
      foodName?: string;
      foodAssetUrl?: string;
    },
  ) => void;
  onPickupCollect?: (pickup: WorldPickupSpec) => void;
  onNpcEncounter?: (npc: WorldNpcSpec, meta?: { explicitClick?: boolean }) => void;
  onLandmarkInteract?: (spec: WorldInteractableSpec) => void;
  onNearbyTargetChange?: (target: NearbyWorldTarget) => void;
  onManualMove?: () => void;
  vehicleAltitudeDelta?: number;
  dismountVehicleKey?: number;
  onVehicleStateChange?: (state: ActiveVehicleUiState | null) => void;
  weatherMode?: WeatherMode;
  onSocialPropInteract?: (payload: { spec: WorldSocialPropSpec; snapshotDataUrl?: string }) => void;
  onPartnerPlaceInteract?: (place: PartnerPlaceSpec) => void;
  wallPhotos?: CompanionPhotoRecord[];
  companionName?: string;
  roomSpeciesSlug?: string;
  visitingHost?: WorldNpcSpec | null;
  homeVisitors?: WorldNpcSpec[];
  homeZone?: 'room' | 'yard';
  displayPedestalItemId?: string | null;
  ownedItemIds?: string[];
  ownedDiningFoods?: OwnedDiningFood[];
  activeSeason?: string;
  growthStage?: 'baby' | 'sprout' | 'grown' | 'radiant';
  emotionPrimary?: string;
  onWallPhotoTap?: (photo: CompanionPhotoRecord) => void;
  onRestStateChange?: (rest: { active: boolean; kind: 'tent' | 'bed' | null }) => void;
  onKitToolResult?: (result: {
    toolId: string;
    message: string;
    bonusPickup?: WorldPickupSpec;
    snapshotDataUrl?: string;
    deployedName?: string;
    bonusCoins?: number;
    lanternActive?: boolean;
  }) => void;
  livePeers?: Array<{
    companionId: string;
    x: number;
    z: number;
    yaw: number;
    animationClip: string;
    isOnline: boolean;
  }>;
  playerPoseRef?: React.MutableRefObject<{ x: number; z: number; yaw: number; animationClip: string }>;
  teleportSpot?: { key: number; x: number; z: number } | null;
}

const BED_POS = new THREE.Vector3(-4.4, 0.0, -3.4);
const BOWL_REST_POS = new THREE.Vector3(1.45, 0.01, 2.85);
const BOWL_STAND_POS = new THREE.Vector3(1.45, 0.0, 2.05);
const DINING_EAT_POS = new THREE.Vector3(3.45, 0.0, 2.95);
const CENTER_POS = new THREE.Vector3(0.0, 0.0, 0.4);
const BALL_HOME_REST_POS = new THREE.Vector3(-1.65, 0.268, 2.25);
const EXPLORE_WALK_LIMIT = 100.0;
const HOME_X_LIMIT = 6.05;
const HOME_Z_MIN = -4.65;
const HOME_Z_MAX = 4.65;

const HOME_COLLIDERS: Array<WorldColliderSpec & { tag?: string }> = [
  { tag: 'bed', kind: 'circle', cx: -4.4, cz: -3.4, r: 0.98 }, // Pet Bed
  { tag: 'lamp', kind: 'circle', cx: -5.85, cz: -4.35, r: 0.48 }, // Species Lamp
  { tag: 'wardrobe', kind: 'box', cx: -5.95, cz: -0.4, hx: 0.68, hz: 0.92, yaw: 0 }, // Species Wardrobe
  { tag: 'pedestal', kind: 'circle', cx: -3.95, cz: -0.65, r: 0.62 }, // Carved Display Pedestal (clear of Teddy!)
  { tag: 'bookshelf', kind: 'box', cx: 0.0, cz: -4.85, hx: 0.88, hz: 0.52, yaw: 0 }, // Species Bookcase
  { tag: 'armchair', kind: 'circle', cx: 1.95, cz: -3.15, r: 0.78 }, // Species Seat
  { tag: 'trophy_shelf', kind: 'box', cx: 3.65, cz: -4.25, hx: 0.95, hz: 0.58, yaw: -0.32 }, // Trophy Shelf
  { tag: 'hero_prop', kind: 'circle', cx: 5.35, cz: -2.45, r: 0.78 }, // Species Hero Centerpiece
  { tag: 'fern', kind: 'circle', cx: 5.85, cz: -4.45, r: 0.52 }, // Potted Fern
  { tag: 'dining_table', kind: 'box', cx: 3.85, cz: 1.45, hx: 1.42, hz: 1.00, yaw: 0 }, // Species Dining Table
  { tag: 'bowl', kind: 'circle', cx: 1.45, cz: 2.85, r: 0.34 }, // Berry Feed Bowl
  { tag: 'cushion', kind: 'circle', cx: -1.85, cz: -2.55, r: 0.54 }, // Floor Cushion
  { tag: 'teddy', kind: 'circle', cx: -3.35, cz: 1.95, r: 0.46 }, // Plush Teddy
  { tag: 'bubble_wand', kind: 'circle', cx: -2.45, cz: 2.75, r: 0.34 }, // Bubble Wand
  { tag: 'drum', kind: 'circle', cx: -3.85, cz: 3.15, r: 0.52 }, // Wooden Drum
];

// Authentic Garden Yard 1:1 colliders & Koi Pond water exclusion (matches PIKU_HOME_YARD_V01.glb!)
const YARD_WALK_RADIUS = 6.75;
const YARD_COLLIDERS: Array<WorldColliderSpec & { tag?: string }> = [
  { tag: 'flowerbed_tulips', kind: 'box', cx: -4.4, cz: -1.8, hx: 1.24, hz: 0.88, yaw: 0 },
  { tag: 'flowerbed_sunflowers', kind: 'box', cx: -4.4, cz: 2.0, hx: 1.24, hz: 0.88, yaw: 0 },
  { tag: 'garden_pot', kind: 'circle', cx: -3.1, cz: 0.4, r: 0.58 },
  { tag: 'yard_bench', kind: 'box', cx: 0.0, cz: -5.4, hx: 1.28, hz: 0.62, yaw: 0 },
  { tag: 'yard_patio_table', kind: 'circle', cx: 4.2, cz: 2.5, r: 1.65 },
  { tag: 'yard_oak', kind: 'circle', cx: -5.0, cz: -4.8, r: 1.38 },
  { tag: 'birdhouse', kind: 'circle', cx: 4.8, cz: -5.6, r: 0.48 },
  { tag: 'arch_l', kind: 'circle', cx: -1.85, cz: -7.5, r: 0.48 },
  { tag: 'arch_r', kind: 'circle', cx: 1.85, cz: -7.5, r: 0.48 },
  { tag: 'yard_lamp_w', kind: 'circle', cx: -2.2, cz: -4.8, r: 0.42 },
  { tag: 'yard_lamp_e', kind: 'circle', cx: 2.2, cz: -4.8, r: 0.42 },
  { tag: 'bush_1', kind: 'circle', cx: -6.4, cz: -0.2, r: 0.92 },
  { tag: 'bush_2', kind: 'circle', cx: -6.2, cz: 4.0, r: 0.92 },
  { tag: 'bush_3', kind: 'circle', cx: 6.4, cz: 0.0, r: 0.92 },
  { tag: 'bush_4', kind: 'circle', cx: 6.2, cz: 4.2, r: 0.92 },
  { tag: 'bush_5', kind: 'circle', cx: -3.2, cz: -6.2, r: 0.92 },
  { tag: 'bush_6', kind: 'circle', cx: 3.0, cz: -6.2, r: 0.92 },
];
const YARD_WATER_ZONES: WorldWaterZoneSpec[] = [
  { kind: 'oval_pond', cx: 4.2, cz: -2.8, rx: 2.45, rz: 2.45 },
];

// Per-destination walk boundaries so indoor rooms & compact worlds never let pets walk off edges or through walls!
function clampDestinationWalkBounds(pos: THREE.Vector3, destId: string): void {
  if (destId === 'bakery_interior') {
    pos.x = THREE.MathUtils.clamp(pos.x, -9.2, 9.2);
    pos.z = THREE.MathUtils.clamp(pos.z, -7.2, 7.2);
    return;
  }
  const maxR =
    destId === 'hotsprings'
      ? 23.0
      : destId === 'crystal_cave'
        ? 24.5
        : destId === 'floating_ruins'
          ? 24.0
          : destId === 'observatory'
            ? 21.5
            : EXPLORE_WALK_LIMIT;
  const rNow = Math.hypot(pos.x, pos.z);
  if (rNow > maxR) {
    pos.x *= maxR / rNow;
    pos.z *= maxR / rNow;
  }
}

function resolvePedestalModelUrl(itemDefId: string): string {
  const directMap: Record<string, string> = {
    item_crafted_memory_charm: '/models/PIKU_CRAFT_FRIENDSHIP_CHARM_V01.glb',
    food_crafted_apple_tart: '/models/PIKU_CRAFT_APPLE_TART_V01.glb',
    food_crafted_forest_cocoa: '/models/PIKU_CRAFT_FOREST_COCOA_V01.glb',
    food_crafted_starlight_elixir: '/models/PIKU_CRAFT_STARLIGHT_ELIXIR_V01.glb',
    item_sea_glass: '/models/PIKU_ITEM_DIAMOND_V01.glb',
    item_spiral_shell: '/models/PIKU_ITEM_SEASHELL_V01.glb',
    item_pressed_clover: '/models/PIKU_ITEM_BELL_V01.glb',
    item_striped_feather: '/models/PIKU_ITEM_FOUNTAIN_PEN_V01.glb',
    item_cafe_coaster: '/models/PIKU_ITEM_MUG_V01.glb',
    item_pinecone_charm: '/models/PIKU_ITEM_LANTERN_V01.glb',
    item_glow_pebble: '/models/PIKU_ITEM_POTION_V01.glb',
    item_brass_button: '/models/PIKU_ITEM_GOLD_COIN_V01.glb',
    item_star_token: '/models/PIKU_ITEM_MINI_CROWN_V01.glb',
    item_ribbon_spool: '/models/PIKU_ITEM_GIFT_BOX_V01.glb',
    item_amethyst_geode: '/models/PIKU_ITEM_DIAMOND_V01.glb',
    item_sky_rune_shard: '/models/PIKU_ITEM_POTION_V01.glb',
    item_star_chart: '/models/PIKU_ITEM_SCROLL_V01.glb',
    item_hot_spring_stone: '/models/PIKU_ITEM_SEASHELL_V01.glb',
    item_golden_croissant: '/models/PIKU_ITEM_CROISSANT_V01.glb',
    food_honey_apple: '/models/PIKU_FOOD_HONEY_APPLE_V01.glb',
    food_frosted_donut: '/models/PIKU_FOOD_DONUT_V01.glb',
    food_berry_smoothie: '/models/PIKU_FOOD_SMOOTHIE_V01.glb',
    food_starlight_cupcake: '/models/PIKU_FOOD_CUPCAKE_V01.glb',
    food_pancake_stack: '/models/PIKU_FOOD_PANCAKE_STACK_V01.glb',
    food_ramen_bowl: '/models/PIKU_FOOD_RAMEN_BOWL_V01.glb',
    food_berry_pie: '/models/PIKU_FOOD_BERRY_PIE_V01.glb',
    partner_logo_box: '/models/PIKU_LOGO_BOX_V01.glb',
    partner_logo_pinecone: '/models/PIKU_LOGO_PINECONE_V01.glb',
    partner_logo_deepgram: '/models/PIKU_LOGO_DEEPGRAM_V01.glb',
    partner_logo_flyio: '/models/PIKU_LOGO_FLYIO_V01.glb',
    partner_logo_workos: '/models/PIKU_LOGO_WORKOS_V01.glb',
    keep_box_parcel: '/models/PIKU_KEEP_BOX_PARCEL_V01.glb',
    keep_pinecone_acorn: '/models/PIKU_KEEP_PINECONE_ACORN_V01.glb',
    keep_deepgram_mic: '/models/PIKU_KEEP_DEEPGRAM_MIC_V01.glb',
    keep_flyio_balloon: '/models/PIKU_KEEP_FLYIO_BALLOON_V01.glb',
    keep_workos_compass: '/models/PIKU_KEEP_WORKOS_COMPASS_V01.glb',
  };
  if (directMap[itemDefId]) return directMap[itemDefId];
  const slug = itemDefId.startsWith('world_')
    ? itemDefId.slice('world_'.length)
    : itemDefId.replace(/^item_/, '');
  const matched = REAL_WORLD_ITEMS.find((it) => it.itemId === slug);
  return matched?.modelUrl ?? '/models/PIKU_ITEM_DIAMOND_V01.glb';
}

function isHomePointBlocked(
  x: number,
  z: number,
  radius: number,
  exemptTag?: string,
  isYard = false,
  activeTags?: Set<string>,
): boolean {
  if (isYard) {
    if (Math.hypot(x, z) > YARD_WALK_RADIUS || z > 5.0) return true;
    const tmp = new THREE.Vector3(x, 0, z);
    for (const wz of YARD_WATER_ZONES) {
      if (pushOutOfWaterZone(tmp, wz, radius)) return true;
    }
    for (const col of YARD_COLLIDERS) {
      if (exemptTag && col.tag === exemptTag) continue;
      if (pushOutOfCollider(tmp, col, radius)) return true;
    }
    return false;
  }
  if (x < -HOME_X_LIMIT || x > HOME_X_LIMIT || z < HOME_Z_MIN || z > HOME_Z_MAX) return true;
  const tmp = new THREE.Vector3(x, 0, z);
  for (const col of HOME_COLLIDERS) {
    if (activeTags && col.tag && !activeTags.has(col.tag)) continue;
    if (exemptTag && col.tag === exemptTag) continue;
    const beforeX = tmp.x;
    const beforeZ = tmp.z;
    if (pushOutOfCollider(tmp, col, radius)) {
      if (Math.hypot(tmp.x - beforeX, tmp.z - beforeZ) > 0.002) return true;
    }
  }
  return false;
}

// Fast 2D BFS grid pathfinder across the Home room OR Garden Yard so the pet NEVER clips furniture or pond water!
function computeHomePath(
  start: THREE.Vector3,
  goal: THREE.Vector3,
  exemptTag?: string,
  isYard = false,
  activeTags?: Set<string>,
): THREE.Vector3[] {
  const step = 0.45;
  const minX = isYard ? -6.8 : -6.0;
  const minZ = isYard ? -6.8 : -4.6;
  const maxX = isYard ? 6.8 : HOME_X_LIMIT;
  const maxZ = isYard ? 5.2 : HOME_Z_MAX;
  const cols = Math.ceil((maxX - minX) / step) + 1;
  const rows = Math.ceil((maxZ - minZ) / step) + 1;
  const toCell = (x: number, z: number): [number, number] => [
    Math.max(0, Math.min(cols - 1, Math.round((x - minX) / step))),
    Math.max(0, Math.min(rows - 1, Math.round((z - minZ) / step))),
  ];
  const toWorld = (cx: number, cz: number) => new THREE.Vector3(minX + cx * step, 0, minZ + cz * step);

  // Quick check: if straight line is 100% clear, go straight!
  const straightDist = Math.hypot(goal.x - start.x, goal.z - start.z);
  const samples = Math.max(2, Math.ceil(straightDist / 0.25));
  let straightClear = true;
  for (let i = 1; i < samples; i++) {
    const u = i / samples;
    if (isHomePointBlocked(start.x + (goal.x - start.x) * u, start.z + (goal.z - start.z) * u, 0.36, exemptTag, isYard, activeTags)) {
      straightClear = false;
      break;
    }
  }
  if (straightClear) return [goal.clone()];

  const [sx, sz] = toCell(start.x, start.z);
  const [gx, gz] = toCell(goal.x, goal.z);
  const total = cols * rows;
  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const qx = new Int16Array(total);
  const qz = new Int16Array(total);
  let head = 0;
  let tail = 0;

  const sIdx = sz * cols + sx;
  visited[sIdx] = 1;
  qx[tail] = sx;
  qz[tail] = sz;
  tail++;

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  let foundIdx = -1;
  let bestFallbackIdx = sIdx;
  let bestFallbackDist = Math.hypot(gx - sx, gz - sz);

  while (head < tail) {
    const cx = qx[head];
    const cz = qz[head];
    head++;
    const cIdx = cz * cols + cx;
    if (cx === gx && cz === gz) {
      foundIdx = cIdx;
      break;
    }
    for (const [dx, dz] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
      const nIdx = nz * cols + nx;
      if (visited[nIdx]) continue;
      const isGoalCell = nx === gx && nz === gz;
      const wp = toWorld(nx, nz);
      if (!isGoalCell && isHomePointBlocked(wp.x, wp.z, 0.38, exemptTag, isYard, activeTags)) continue;
      visited[nIdx] = 1;
      parent[nIdx] = cIdx;
      qx[tail] = nx;
      qz[tail] = nz;
      tail++;
      const gd = Math.hypot(gx - nx, gz - nz);
      if (gd < bestFallbackDist) {
        bestFallbackDist = gd;
        bestFallbackIdx = nIdx;
      }
    }
  }

  const endIdx = foundIdx !== -1 ? foundIdx : bestFallbackIdx;
  const rev: THREE.Vector3[] = [];
  let cur = endIdx;
  while (cur !== -1 && cur !== sIdx) {
    const cx = cur % cols;
    const cz = Math.floor(cur / cols);
    rev.push(toWorld(cx, cz));
    cur = parent[cur];
  }
  rev.reverse();
  if (rev.length > 0) rev[rev.length - 1] = goal.clone();
  else rev.push(goal.clone());
  return rev;
}

function resolveHomeCollisions(
  pos: THREE.Vector3,
  radius: number,
  exemptTag?: string,
  isYard = false,
  activeTags?: Set<string>,
): boolean {
  let hit = false;
  if (isYard) {
    for (let pass = 0; pass < 4; pass++) {
      for (const wz of YARD_WATER_ZONES) {
        if (pushOutOfWaterZone(pos, wz, radius)) hit = true;
      }
      for (const col of YARD_COLLIDERS) {
        if (exemptTag && col.tag === exemptTag) continue;
        if (pushOutOfCollider(pos, col, radius)) hit = true;
      }
      if (pos.z > 5.0) { pos.z = 5.0; hit = true; }
      const r = Math.hypot(pos.x, pos.z);
      if (r > YARD_WALK_RADIUS) {
        pos.x *= YARD_WALK_RADIUS / r;
        pos.z *= YARD_WALK_RADIUS / r;
        hit = true;
      }
    }
    return hit;
  }
  for (let pass = 0; pass < 4; pass++) {
    for (const col of HOME_COLLIDERS) {
      if (activeTags && col.tag && !activeTags.has(col.tag)) continue;
      if (exemptTag && col.tag === exemptTag) continue;
      if (pushOutOfCollider(pos, col, radius)) hit = true;
    }
    if (pos.x < -HOME_X_LIMIT) { pos.x = -HOME_X_LIMIT; hit = true; }
    if (pos.x > HOME_X_LIMIT) { pos.x = HOME_X_LIMIT; hit = true; }
    if (pos.z < HOME_Z_MIN) { pos.z = HOME_Z_MIN; hit = true; }
    if (pos.z > HOME_Z_MAX) { pos.z = HOME_Z_MAX; hit = true; }
  }
  return hit;
}

// Default room item included for every newly hatched companion: Wall Clock (plus starter Bed & Berry Bowl).
// Every other furniture piece & toy must be bought with Star Coins and persists via home_placements!
const HOME_ALWAYS_SHOWCASE_IDS: string[] = ['item_wall_clock'];

// 10 neatly spaced place settings centered on the Species Dining Table (3.85, 0.938, 1.45).
// Every coordinate sits within radius <= 0.90m of table center so all 10 dishes fit cleanly
// on BOTH rectangular (2.48m x 1.72m) and round (r = 1.18m) species dining tables.
const DINING_TABLE_SLOTS: Array<{ pos: [number, number, number]; rotY: number }> = [
  { pos: [3.24, 0.938, 1.80], rotY: 0.22 },
  { pos: [3.65, 0.938, 1.84], rotY: -0.14 },
  { pos: [4.06, 0.938, 1.84], rotY: 0.18 },
  { pos: [4.47, 0.938, 1.80], rotY: -0.26 },
  { pos: [3.10, 0.938, 1.43], rotY: 0.35 },
  { pos: [3.85, 0.938, 1.44], rotY: -0.08 },
  { pos: [4.60, 0.938, 1.43], rotY: -0.32 },
  { pos: [3.33, 0.938, 1.06], rotY: 0.12 },
  { pos: [3.85, 0.938, 1.03], rotY: 0.28 },
  { pos: [4.37, 0.938, 1.06], rotY: -0.19 },
];

const WIDE_DINING_FOOD_IDS = new Set([
  'food_pancake_stack',
  'food_ramen_bowl',
  'food_berry_pie',
  'food_crafted_apple_tart',
  'item_berry_tart',
]);

const EGG_SHELL_TINT_BY_SPECIES: Record<string, string> = {
  easter_bunny: '#F8C9DC',
  diamond_fox: '#9EE7FF',
  dragon_lava: '#E85B38',
  elf_fawn: '#7CD692',
  yeti_snow: '#C8E9FF',
  galaxy_cat: '#8B74E8',
  cloud_pup: '#F3E7FF',
  moss_bear: '#A6C977',
  ocean_otter: '#78D6D4',
  honey_panda: '#F9C66A',
  mythical_unicorn: '#E7B7FF',
  ancient_griffin: '#D8B888',
};

const FURNITURE_MODEL_MAP: Record<
  string,
  { url: string; pos: [number, number, number]; rotY: number; scale?: number; isLamp?: boolean; interact: HomeInteractKind }
> = {
  item_warm_lamp: {
    url: '/models/PIKU_FURN_WARM_LAMP_V01.glb',
    pos: [-5.9, 0.0, -4.4],
    rotY: 0.4,
    scale: 1.35,
    isLamp: true,
    interact: 'lamp',
  },
  item_woven_rug: {
    url: '/models/PIKU_FURN_WOVEN_RUG_V01.glb',
    pos: [0.0, 0.008, 0.3],
    rotY: 0,
    scale: 2.2,
    interact: 'floor',
  },
  item_potted_fern: {
    url: '/models/PIKU_FURN_POTTED_FERN_V01.glb',
    pos: [6.05, 0.0, -4.55],
    rotY: -0.45,
    scale: 1.35,
    interact: 'fern',
  },
  item_floor_cushion: {
    url: '/models/PIKU_FURN_FLOOR_CUSHION_V01.glb',
    pos: [-1.85, 0.0, -2.55],
    rotY: 0.25,
    scale: 1.35,
    interact: 'cushion',
  },
  toy_plush_teddy: {
    url: '/models/PIKU_TOY_PLUSH_TEDDY_V01.glb',
    pos: [-3.35, 0.02, 1.95],
    rotY: 0.48,
    scale: 2.05,
    interact: 'teddy',
  },
  toy_bubble_wand: {
    url: '/models/PIKU_TOY_BUBBLE_WAND_V01.glb',
    pos: [-2.45, 0.02, 2.75],
    rotY: 0.25,
    scale: 2.3,
    interact: 'bubble_wand',
  },
  toy_wooden_drum: {
    url: '/models/PIKU_TOY_WOODEN_DRUM_V01.glb',
    pos: [-3.85, 0.02, 3.15],
    rotY: 0.62,
    scale: 1.95,
    interact: 'drum',
  },
  item_cozy_armchair: {
    url: '/models/PIKU_FURN_COZY_ARMCHAIR_V01.glb',
    pos: [1.95, 0.0, -3.15],
    rotY: -0.55,
    scale: 1.45,
    interact: 'armchair',
  },
  item_velvet_armchair: {
    url: '/models/PIKU_FURN_VELVET_ARMCHAIR_V01.glb',
    pos: [1.95, 0.0, -3.15],
    rotY: -0.55,
    scale: 1.22,
    interact: 'armchair',
  },
  item_moonstone_lamp: {
    url: '/models/PIKU_FURN_MOONSTONE_LAMP_V01.glb',
    pos: [-5.85, 0.0, -4.35],
    rotY: 0.65,
    scale: 1.05,
    interact: 'lamp',
  },
  item_royal_bed: {
    url: '/models/PIKU_FURN_ROYAL_PET_BED_V01.glb',
    pos: [BED_POS.x, 0.0, BED_POS.z],
    rotY: 0.52,
    scale: 1.55,
    interact: 'bed',
  },
  item_starlight_rug: {
    url: '/models/PIKU_FURN_STARLIGHT_RUG_V01.glb',
    pos: [0.0, 0.012, 0.3],
    rotY: 0.0,
    scale: 2.2,
    interact: 'floor',
  },
  item_bookshelf: {
    url: '/models/PIKU_FURN_BOOKSHELF_V01.glb',
    pos: [0.0, 0.0, -4.85],
    rotY: 0.0,
    scale: 1.55,
    interact: 'bookshelf',
  },
  item_wardrobe: {
    url: '/models/PIKU_FURN_WARDROBE_V01.glb',
    pos: [-6.1, 0.0, -0.4],
    rotY: Math.PI / 2,
    scale: 1.55,
    interact: 'wardrobe',
  },
  item_wall_clock: {
    url: '/models/PIKU_FURN_WALL_CLOCK_V01.glb',
    pos: [0.0, 2.55, -5.26],
    rotY: 0.0,
    scale: 1.65,
    interact: 'clock',
  },
  item_dining_table: {
    url: '/models/PIKU_FURN_DINING_TABLE_V01.glb',
    pos: [3.85, 0.0, 1.45],
    rotY: 0.0,
    scale: 1.0,
    interact: 'dining_table',
  },
};

const ARMCHAIR_SEAT_POS = new THREE.Vector3(1.95, 0.0, -3.15);

const HORIZON_GROUND_COLORS: Record<string, string> = {
  forest: '#3A7039',
  beach: '#2A90B0',
  city: '#5C5473',
  cafe: '#598A48',
  park: '#5FA046',
  arcade: '#1C1638',
  marketplace: '#C5AC84',
};

function shortestAngleDelta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function createGradientDome(topHex: string, midHex: string, botHex: string) {
  const geo = new THREE.SphereGeometry(320, 28, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uBot: { value: new THREE.Color(botHex) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBot;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = h >= 0.0
          ? mix(uMid, uTop, smoothstep(0.0, 0.65, h))
          : mix(uMid, uBot, smoothstep(0.0, 0.45, -h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, mat), mat };
}

interface LiveNpcRuntime {
  spec: WorldNpcSpec;
  group: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Partial<Record<AnimationClipName, THREE.AnimationAction>>;
  blinkRig: CharacterBlinkRig | null;
  currentClip: AnimationClipName;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  waitTimer: number;
  waveTimer: number;
  cooldown: number;
  met: boolean;
}

interface LivePickupRuntime {
  spec: WorldPickupSpec;
  group: THREE.Group;
  modelWrap: THREE.Group;
  collected: boolean;
}

interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function pushOutOfBox(pos: THREE.Vector3, box: ObstacleBox, radius: number): boolean {
  const cx = Math.max(box.minX, Math.min(pos.x, box.maxX));
  const cz = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return false;
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    pos.x += (dx / dist) * push;
    pos.z += (dz / dist) * push;
  } else {
    // Inside box: push out along nearest edge
    const dL = Math.abs(pos.x - box.minX);
    const dR = Math.abs(box.maxX - pos.x);
    const dT = Math.abs(pos.z - box.minZ);
    const dB = Math.abs(box.maxZ - pos.z);
    const m = Math.min(dL, dR, dT, dB);
    if (m === dL) pos.x = box.minX - radius;
    else if (m === dR) pos.x = box.maxX + radius;
    else if (m === dT) pos.z = box.minZ - radius;
    else pos.z = box.maxZ + radius;
  }
  return true;
}

function pushOutOfCollider(pos: THREE.Vector3, col: WorldColliderSpec, radius: number): boolean {
  if (col.kind === 'circle') {
    const dx = pos.x - col.cx;
    const dz = pos.z - col.cz;
    const minD = col.r + radius;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minD * minD) return false;
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const push = minD - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    } else {
      pos.z += minD;
    }
    return true;
  }
  // Exact oriented 2D box (OBB) collision in Three.js XZ matching Blender rot_z = col.yaw
  const dx = pos.x - col.cx;
  const dz = pos.z - col.cz;
  const c = Math.cos(col.yaw);
  const s = Math.sin(col.yaw);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;

  const clx = Math.max(-col.hx, Math.min(lx, col.hx));
  const clz = Math.max(-col.hz, Math.min(lz, col.hz));
  const dlx = lx - clx;
  const dlz = lz - clz;
  const distSq = dlx * dlx + dlz * dlz;
  if (distSq >= radius * radius) return false;

  let nlx = lx;
  let nlz = lz;
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    nlx += (dlx / dist) * push;
    nlz += (dlz / dist) * push;
  } else {
    const penX = col.hx - Math.abs(lx);
    const penZ = col.hz - Math.abs(lz);
    if (penX < penZ) {
      nlx = (lx >= 0 ? 1 : -1) * (col.hx + radius);
    } else {
      nlz = (lz >= 0 ? 1 : -1) * (col.hz + radius);
    }
  }
  pos.x = col.cx + nlx * c + nlz * s;
  pos.z = col.cz - nlx * s + nlz * c;
  return true;
}

function stripStudioFloor(root: THREE.Object3D) {
  const toRemove: THREE.Object3D[] = [];
  root.traverse((obj) => {
    const nm = (obj.name || '').toLowerCase();
    if (nm.includes('studioground') || nm.includes('studio_floor') || nm === 'cylinder') {
      toRemove.push(obj);
    }
  });
  for (const obj of toRemove) {
    obj.parent?.remove(obj);
  }
}

/** Smooth floor surface height inside the 14m x 11m Home Sanctuary (accounts for the thick 2.2x center rug!). */
function getHomeFloorY(x: number, z: number): number {
  const d = Math.hypot(x, z - 0.3);
  if (d <= 2.15) return 0.068;
  if (d >= 2.55) return 0.016;
  const u = (d - 2.15) / 0.4;
  return 0.068 * (1 - u) + 0.016 * u;
}

/** Measures true non-eyelid world bounding box minY and shifts object vertically so it rests flush on targetY. */
function groundObjectToY(root: THREE.Object3D, targetY = 0, ignoreEyelids = true): number {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  let found = false;
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const nm = (m.name || '').toLowerCase();
    if (ignoreEyelids && (nm.includes('eyelid') || nm.includes('_lid_'))) return;
    meshBox.setFromObject(m);
    if (!meshBox.isEmpty()) {
      box.union(meshBox);
      found = true;
    }
  });
  if (!found || !Number.isFinite(box.min.y)) return 0;
  const delta = THREE.MathUtils.clamp(targetY - box.min.y, -0.45, 0.45);
  root.position.y += delta;
  root.updateMatrixWorld(true);
  return delta;
}

/** Grounds a rigged companion/NPC/barista model cleanly so shoe soles / paws kiss the surface without sinking. */
function groundCharacterModel(model: THREE.Object3D, clearance = 0.016): void {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  let found = false;
  model.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const nm = (m.name || '').toLowerCase();
    if (nm.includes('eyelid') || nm.includes('_lid_')) return;
    meshBox.setFromObject(m);
    if (!meshBox.isEmpty()) {
      box.union(meshBox);
      found = true;
    }
  });
  if (!found || !Number.isFinite(box.min.y)) return;
  const delta = THREE.MathUtils.clamp(clearance - box.min.y, -0.12, 0.22);
  model.position.y += delta;
  model.updateMatrixWorld(true);
}

/** Centers a rolling toy mesh (like the Bouncy Ball) around local (0,0,0) and returns its visual radius. */
function centerRollingMesh(obj: THREE.Object3D): number {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) return 0.12;
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  obj.position.set(-center.x, -center.y, -center.z);
  return Math.max(0.08, Math.max(size.x, size.y, size.z) * 0.5);
}

/** Collects low walkable terrain, stepping-stone, cobble, deck, and path meshes for open-world surface sampling. */
function extractWalkableSurfaces(envRoot: THREE.Object3D): THREE.Mesh[] {
  envRoot.updateMatrixWorld(true);
  const surfaces: THREE.Mesh[] = [];
  const box = new THREE.Box3();
  envRoot.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const nm = (m.name || '').toLowerCase();
    if (
      nm.includes('water') ||
      nm.includes('ocean') ||
      nm.includes('river') ||
      nm.includes('stream') ||
      nm.includes('pond') ||
      nm.includes('cloud') ||
      nm.includes('sky') ||
      nm.includes('leaf') ||
      nm.includes('canopy') ||
      nm.includes('trunk') ||
      nm.includes('tree') ||
      nm.includes('roof') ||
      nm.includes('wall') ||
      nm.includes('fence') ||
      nm.includes('lamp') ||
      nm.includes('lantern') ||
      nm.includes('sign') ||
      nm.includes('umbrella') ||
      nm.includes('table') ||
      nm.includes('bench') ||
      nm.includes('chair') ||
      nm.includes('stool') ||
      nm.includes('stall') ||
      nm.includes('mushroom')
    ) {
      return;
    }
    box.setFromObject(m);
    if (box.isEmpty()) return;
    // Include flat/low walkable surfaces (terrain, stepping stones, plaza slabs, boardwalks, cobble paths)
    const isNamedGround =
      nm.includes('ground') ||
      nm.includes('stone') ||
      nm.includes('step') ||
      nm.includes('path') ||
      nm.includes('cobble') ||
      nm.includes('plaza') ||
      nm.includes('deck') ||
      nm.includes('pier') ||
      nm.includes('boardwalk') ||
      nm.includes('tile') ||
      nm.includes('floor') ||
      nm.includes('sand') ||
      nm.includes('grass') ||
      nm.includes('pad');
    if (box.max.y <= 0.48 && box.max.y >= -0.05 && (isNamedGround || box.max.y - box.min.y <= 0.35)) {
      surfaces.push(m);
    }
  });
  return surfaces;
}

function isInBridgeCorridor(pos: THREE.Vector3, bridges: WorldBridgeSpec[]): boolean {
  for (const b of bridges) {
    const dx = pos.x - b.pos[0];
    const dz = pos.z - b.pos[1];
    const along = dx * b.dir[0] + dz * b.dir[1];
    const perpX = -b.dir[1];
    const perpZ = b.dir[0];
    const across = dx * perpX + dz * perpZ;
    if (Math.abs(along) <= b.halfLen + 0.85 && Math.abs(across) <= b.halfWidth + 0.12) {
      return true;
    }
  }
  return false;
}

function pushOutOfWaterZone(pos: THREE.Vector3, zone: WorldWaterZoneSpec, radius: number): boolean {
  if (zone.kind === 'ocean') {
    // Ocean sits past shoreline toward -Z (Blender +Y -> Three.js -Z)
    const shoreZ = -(zone.baseY + zone.amp * Math.sin(pos.x * zone.freq));
    const minDryZ = shoreZ + radius + 0.35;
    if (pos.z < minDryZ) {
      pos.z = minDryZ;
      return true;
    }
    return false;
  }
  if (zone.kind === 'stream') {
    const streamZ = -(zone.baseY + zone.amp * Math.sin(pos.x * zone.freq));
    const dz = pos.z - streamZ;
    const minDist = zone.halfWidth + radius;
    if (Math.abs(dz) < minDist) {
      pos.z = dz >= 0 ? streamZ + minDist : streamZ - minDist;
      return true;
    }
    return false;
  }
  // oval_pond
  const erx = zone.rx + radius;
  const erz = zone.rz + radius;
  const nx = (pos.x - zone.cx) / erx;
  const nz = (pos.z - zone.cz) / erz;
  const d = Math.hypot(nx, nz);
  if (d < 1.0) {
    if (d > 1e-4) {
      pos.x = zone.cx + (nx / d) * erx;
      pos.z = zone.cz + (nz / d) * erz;
    } else {
      pos.z = zone.cz + erz;
    }
    return true;
  }
  return false;
}

interface LiveBaristaRuntime {
  spec: WorldBaristaSpec;
  group: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Partial<Record<AnimationClipName, THREE.AnimationAction>>;
  blinkRig: CharacterBlinkRig | null;
  currentClip: AnimationClipName;
  waveTimer: number;
}

interface LiveFountainFx {
  ripples: THREE.Mesh[];
  arcs: THREE.Mesh[];
  drops: THREE.Points;
  dropSeeds: Float32Array;
  scale: number;
}

interface ActiveWorldInteraction {
  kind: 'sitting' | 'lying_in_tent' | 'coffee_order' | 'coffee_walk_seat' | 'coffee_sipping' | 'inspecting';
  spec: WorldInteractableSpec;
  timer: number;
  seatPos?: THREE.Vector3;
  seatY?: number;
  seatYaw?: number;
}

function evaluateBridgeElevation(
  pos: THREE.Vector3,
  bridges: WorldBridgeSpec[],
  clampToRails = true,
): { y: number; onBridge: boolean } {
  let maxY = 0.0;
  let onBridge = false;
  for (const b of bridges) {
    const dx = pos.x - b.pos[0];
    const dz = pos.z - b.pos[1];
    const along = dx * b.dir[0] + dz * b.dir[1];
    const perpX = -b.dir[1];
    const perpZ = b.dir[0];
    const across = dx * perpX + dz * perpZ;
    if (Math.abs(along) <= b.halfLen + 0.35 && Math.abs(across) <= b.halfWidth + 0.35) {
      let y = 0.0;
      if (b.flatDeck) {
        // Wooden ocean pier: gentle ramp at shore entry (along = -halfLen) up to flat deck height!
        const entry = (along + b.halfLen + 0.35) / 1.4;
        y = THREE.MathUtils.clamp(entry, 0, 1) * b.archHeight;
      } else {
        const u = THREE.MathUtils.clamp(along / b.halfLen, -1.0, 1.0);
        y = Math.max(0.0, (1.0 - u * u) * b.archHeight);
      }
      if (y > maxY) {
        maxY = y;
        onBridge = y > 0.06;
        if (clampToRails && onBridge) {
          const maxAcross = Math.max(0.25, b.halfWidth - 0.16);
          if (Math.abs(across) > maxAcross) {
            const clamped = Math.sign(across) * maxAcross;
            const delta = clamped - across;
            pos.x += perpX * delta;
            pos.z += perpZ * delta;
          }
        }
      }
    }
  }
  return { y: maxY, onBridge };
}

function extractEnvObstacles(root: THREE.Object3D): ObstacleBox[] {
  root.updateMatrixWorld(true);
  const boxes: ObstacleBox[] = [];
  const tmpBox = new THREE.Box3();
  const tmpSize = new THREE.Vector3();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const nm = (mesh.name || '').toLowerCase();
    // Skip walkable terrain, crossable bridges, ocean pier decks, stepping stones, and sky clouds!
    if (
      nm.includes('ground') ||
      nm.includes('bridge') ||
      nm.includes('pier') ||
      nm.includes('steps') ||
      nm.includes('cloud') ||
      nm.includes('mist')
    ) {
      return;
    }
    tmpBox.setFromObject(mesh);
    if (tmpBox.isEmpty()) return;
    tmpBox.getSize(tmpSize);
    if (tmpSize.y < 0.16 || tmpBox.min.y >= 0.72) return;
    if (tmpSize.x > 16 || tmpSize.z > 16) return;
    const inset = Math.min(0.05, Math.min(tmpSize.x, tmpSize.z) * 0.10);
    boxes.push({
      minX: tmpBox.min.x + inset,
      maxX: tmpBox.max.x - inset,
      minZ: tmpBox.min.z + inset,
      maxZ: tmpBox.max.z - inset,
    });
  });
  return boxes;
}

type ChoreoPhase =
  | 'idle_center'
  | 'walk_to_bed'
  | 'sleeping_in_bed'
  | 'walk_to_armchair'
  | 'sitting_armchair'
  | 'walk_to_bowl'
  | 'eating_bowl'
  | 'walk_to_center'
  | 'walk_to_spot'
  | 'playing_jump'
  | 'waving'
  | 'walking_loop'
  | 'running_loop'
  | 'hopping'
  | 'stretching'
  | 'celebrating'
  | 'surprised_react'
  | 'rolling'
  | 'shaking'
  | 'digging'
  | 'swimming'
  | 'gliding'
  | 'sad_react'
  | 'shy_react'
  | 'angry_react'
  | 'chase_ball'
  | 'catch_ball'
  | 'return_ball';

type VfxKind = 'heart' | 'zzz' | 'sparkle' | 'dust' | 'bubble';

interface LiveVfxSprite {
  sprite: THREE.Sprite;
  kind: VfxKind;
  vel: THREE.Vector3;
  age: number;
  life: number;
  baseScale: number;
  swayPhase: number;
}

function createWeatherSpriteTexture(
  kind: 'petal' | 'firefly' | 'seafoam' | 'steam' | 'rain' | 'snow' | 'leaf',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  if (kind === 'rain') {
    const g = ctx.createLinearGradient(28, 6, 36, 58);
    g.addColorStop(0, 'rgba(205, 234, 255, 0)');
    g.addColorStop(0.35, 'rgba(215, 240, 255, 0.92)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0.98)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(35, 8);
    ctx.lineTo(29, 56);
    ctx.stroke();
  } else if (kind === 'snow') {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 24);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.55, 'rgba(235, 246, 255, 0.85)');
    g.addColorStop(1, 'rgba(235, 246, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(32, 32, 24, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'petal') {
    ctx.save();
    ctx.translate(32, 32);
    ctx.rotate(-0.35);
    const g = ctx.createRadialGradient(-4, -4, 3, 0, 0, 22);
    g.addColorStop(0, '#FFF2F7');
    g.addColorStop(0.55, '#FFB8D2');
    g.addColorStop(1, '#F27EA8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.bezierCurveTo(17, -14, 16, 12, 0, 20);
    ctx.bezierCurveTo(-16, 12, -17, -14, 0, -20);
    ctx.fill();
    ctx.restore();
  } else if (kind === 'leaf') {
    ctx.save();
    ctx.translate(32, 32);
    ctx.rotate(0.4);
    const g = ctx.createLinearGradient(-16, -20, 16, 20);
    g.addColorStop(0, '#FFD15C');
    g.addColorStop(0.5, '#F27D2C');
    g.addColorStop(1, '#C43C1E');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(20, -6, 12, 12);
    ctx.quadraticCurveTo(0, 22, -12, 12);
    ctx.quadraticCurveTo(-20, -6, 0, -22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 38, 12, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 18);
    ctx.stroke();
    ctx.restore();
  } else if (kind === 'firefly') {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 26);
    g.addColorStop(0, 'rgba(255, 252, 215, 1)');
    g.addColorStop(0.35, 'rgba(255, 220, 96, 0.92)');
    g.addColorStop(0.75, 'rgba(255, 180, 42, 0.35)');
    g.addColorStop(1, 'rgba(255, 170, 32, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(32, 32, 26, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'seafoam') {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 24);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    g.addColorStop(0.5, 'rgba(170, 242, 248, 0.65)');
    g.addColorStop(1, 'rgba(140, 232, 245, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(32, 32, 24, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // steam
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
    g.addColorStop(0, 'rgba(255, 248, 238, 0.48)');
    g.addColorStop(0.6, 'rgba(255, 244, 228, 0.20)');
    g.addColorStop(1, 'rgba(255, 244, 228, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(32, 32, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVfxSpriteTexture(kind: VfxKind): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    if (kind === 'heart') {
      ctx.fillStyle = '#FF5D8F';
      ctx.beginPath();
      ctx.moveTo(32, 54);
      ctx.bezierCurveTo(6, 36, 8, 12, 22, 12);
      ctx.bezierCurveTo(29, 12, 32, 18, 32, 21);
      ctx.bezierCurveTo(32, 18, 35, 12, 42, 12);
      ctx.bezierCurveTo(56, 12, 58, 36, 32, 54);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(22, 22, 5, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'zzz') {
      ctx.font = '900 42px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.strokeText('Z', 32, 34);
      ctx.fillStyle = '#7A68F0';
      ctx.fillText('Z', 32, 34);
    } else if (kind === 'sparkle') {
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.45, '#FFE066');
      grad.addColorStop(1, 'rgba(255,214,68,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(32, 4);
      ctx.quadraticCurveTo(36, 28, 60, 32);
      ctx.quadraticCurveTo(36, 36, 32, 60);
      ctx.quadraticCurveTo(28, 36, 4, 32);
      ctx.quadraticCurveTo(28, 28, 32, 4);
      ctx.fill();
    } else if (kind === 'bubble') {
      const grad = ctx.createRadialGradient(24, 22, 3, 32, 32, 26);
      grad.addColorStop(0, 'rgba(255,255,255,0.92)');
      grad.addColorStop(0.35, 'rgba(170,234,255,0.42)');
      grad.addColorStop(0.78, 'rgba(235,178,255,0.52)');
      grad.addColorStop(1, 'rgba(120,220,255,0.85)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(32, 32, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(23, 21, 5, 3, -0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 26);
      grad.addColorStop(0, 'rgba(255,248,236,0.72)');
      grad.addColorStop(0.6, 'rgba(235,222,202,0.36)');
      grad.addColorStop(1, 'rgba(235,222,202,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(32, 32, 26, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// Crisp floating 3D nameplate pill rendered above other players' pets so identical species are easy to tell apart!
function createPetNameplateSprite(name: string, handle?: string, isFriend?: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const petLabel = (name || 'Companion').slice(0, 20);
    const rawHandle = (handle || '').trim();
    const subLabel = rawHandle && rawHandle.toLowerCase() !== petLabel.toLowerCase() ? rawHandle.slice(0, 22) : '';

    ctx.font = '800 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const nameW = ctx.measureText(petLabel).width;
    ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const subW = subLabel ? ctx.measureText(subLabel).width : 0;

    const padX = 36;
    const pillW = Math.min(488, Math.max(176, Math.max(nameW, subW) + padX * 2));
    const pillH = subLabel ? 112 : 76;
    const pillX = (canvas.width - pillW) / 2;
    const pillY = (canvas.height - pillH) / 2;
    const r = pillH / 2;

    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, r);
    ctx.fillStyle = 'rgba(17, 17, 22, 0.82)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = isFriend ? 'rgba(253, 224, 71, 0.92)' : 'rgba(255, 255, 255, 0.42)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(petLabel, canvas.width / 2, subLabel ? pillY + 40 : canvas.height / 2 + 1);

    if (subLabel) {
      ctx.fillStyle = isFriend ? '#FDE68A' : 'rgba(226, 232, 240, 0.92)';
      ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(subLabel, canvas.width / 2, pillY + 82);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.9, 0.54, 1);
  sprite.renderOrder = 25;
  return sprite;
}

function getNpcHeadY(model: THREE.Object3D): number {
  const box = new THREE.Box3().setFromObject(model);
  if (Number.isFinite(box.max.y) && box.max.y > 0.3) {
    return box.max.y + 0.42;
  }
  return 1.75;
}

export const ThreeStage: React.FC<ThreeStageProps> = ({
  mode,
  speciesSlug = 'easter_bunny',
  modelUrl,
  destinationId = 'home',
  choreography = 'idle',
  choreographyKey = 0,
  wobbleTriggerKey = 0,
  eggProgress = 0,
  hatchSequence = 'idle',
  hatchCompanionModelUrl,
  onHatchRevealComplete,
  trophyItemIds = [],
  ballTossTriggerKey = 0,
  activeFoodAssetUrl = null,
  homeDecorThemeId = 'default',
  roomPlacements = [],
  worldNpcs = [],
  worldPickups = [],
  worldDigSpots = [],
  collectedPickupIds = [],
  dpadVector = { x: 0, y: 0 },
  autoExplore = false,
  interactTriggerKey = 0,
  cameraPreset = 'explorer',
  cameraPresetKey = 0,
  kitToolTrigger = null,
  rotatedLandscape = false,
  disableTouchOrbit = false,
  height = 360,
  onTapModel,
  onHomeObjectTap,
  onPickupCollect,
  onNpcEncounter,
  onLandmarkInteract,
  onNearbyTargetChange,
  onManualMove,
  vehicleAltitudeDelta = 0,
  dismountVehicleKey = 0,
  onVehicleStateChange,
  weatherMode = 'auto',
  onSocialPropInteract,
  onPartnerPlaceInteract,
  wallPhotos = [],
  companionName = 'Piku',
  roomSpeciesSlug,
  visitingHost = null,
  homeVisitors = [],
  homeZone = 'room',
  displayPedestalItemId = null,
  ownedItemIds = [],
  ownedDiningFoods = [],
  activeSeason = 'auto',
  growthStage = 'baby',
  emotionPrimary = 'happy',
  onWallPhotoTap,
  onRestStateChange,
  onKitToolResult,
  livePeers = [],
  playerPoseRef,
  teleportSpot = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const homeZoneRef = useRef<'room' | 'yard'>(homeZone);
  homeZoneRef.current = homeZone;
  const livePeersRef = useRef(livePeers);
  livePeersRef.current = livePeers;
  const playerPoseOutRef = useRef(playerPoseRef);
  playerPoseOutRef.current = playerPoseRef;

  const ownedKey = ownedItemIds.slice().sort().join(',');
  const diningFoodsKey = ownedDiningFoods
    .map((f) => `${f.instanceId}:${f.itemDefinitionId}:${f.quantity}:${f.assetUrl}`)
    .sort()
    .join('|');
  const activeHomeTagsRef = useRef<Set<string>>(new Set(['bed', 'bowl']));
  const hasPlacedBallRef = useRef<boolean>(false);
  {
    const placedSet = new Set(roomPlacements.map((p) => p.item_definition_id));
    hasPlacedBallRef.current = placedSet.has('toy_bouncy_ball');
    const ownedSet = new Set(ownedItemIds);
    const tags = new Set<string>(['bed', 'bowl']);
    if (placedSet.has('item_display_pedestal') || Boolean(displayPedestalItemId)) tags.add('pedestal');
    if (placedSet.has('item_trophy_shelf')) tags.add('trophy_shelf');
    if (placedSet.has('item_warm_lamp') || placedSet.has('item_moonstone_lamp')) tags.add('lamp');
    if (placedSet.has('item_wardrobe')) tags.add('wardrobe');
    if (placedSet.has('item_bookshelf')) tags.add('bookshelf');
    if (placedSet.has('item_cozy_armchair') || placedSet.has('item_velvet_armchair')) tags.add('armchair');
    if (placedSet.has('item_potted_fern')) tags.add('fern');
    if (placedSet.has('item_floor_cushion')) tags.add('cushion');
    if (placedSet.has('toy_plush_teddy')) tags.add('teddy');
    if (placedSet.has('toy_bubble_wand')) tags.add('bubble_wand');
    if (placedSet.has('toy_wooden_drum')) tags.add('drum');
    if (placedSet.has('item_dining_table')) {
      tags.add('dining_table');
    }
    activeHomeTagsRef.current = tags;
  }

  const onTapRef = useRef(onTapModel);
  onTapRef.current = onTapModel;
  const onHomeObjectTapRef = useRef(onHomeObjectTap);
  onHomeObjectTapRef.current = onHomeObjectTap;
  const onPickupRef = useRef(onPickupCollect);
  onPickupRef.current = onPickupCollect;
  const onNpcRef = useRef(onNpcEncounter);
  onNpcRef.current = onNpcEncounter;
  const onLandmarkRef = useRef(onLandmarkInteract);
  onLandmarkRef.current = onLandmarkInteract;
  const onNearbyRef = useRef(onNearbyTargetChange);
  onNearbyRef.current = onNearbyTargetChange;
  const onManualMoveRef = useRef(onManualMove);
  onManualMoveRef.current = onManualMove;
  const onHatchRevealRef = useRef(onHatchRevealComplete);
  onHatchRevealRef.current = onHatchRevealComplete;
  const onKitToolResultRef = useRef(onKitToolResult);
  onKitToolResultRef.current = onKitToolResult;
  const vehicleAltDeltaRef = useRef(vehicleAltitudeDelta);
  vehicleAltDeltaRef.current = vehicleAltitudeDelta;
  const onVehicleStateRef = useRef(onVehicleStateChange);
  onVehicleStateRef.current = onVehicleStateChange;
  const weatherModeRef = useRef<WeatherMode>(weatherMode);
  weatherModeRef.current = weatherMode;
  const onSocialPropRef = useRef(onSocialPropInteract);
  onSocialPropRef.current = onSocialPropInteract;
  const onPartnerPlaceRef = useRef(onPartnerPlaceInteract);
  onPartnerPlaceRef.current = onPartnerPlaceInteract;
  const wallPhotosRef = useRef<CompanionPhotoRecord[]>(wallPhotos);
  wallPhotosRef.current = wallPhotos;
  const visitingHostRef = useRef<WorldNpcSpec | null>(visitingHost);
  visitingHostRef.current = visitingHost;
  const onWallPhotoTapRef = useRef(onWallPhotoTap);
  onWallPhotoTapRef.current = onWallPhotoTap;
  const onRestStateChangeRef = useRef(onRestStateChange);
  onRestStateChangeRef.current = onRestStateChange;
  const lastRestKindRef = useRef<'tent' | 'bed' | null>(null);
  const photoWallGroupRef = useRef<THREE.Group | null>(null);
  const loadedPhotoWallKeyRef = useRef<string>('');

  const eggProgressRef = useRef(eggProgress);
  eggProgressRef.current = eggProgress;
  const hatchSeqRef = useRef<'idle' | 'hatching' | 'revealed'>(hatchSequence);
  hatchSeqRef.current = hatchSequence;
  const hatchClockRef = useRef(0);
  const hatchCompleteFiredRef = useRef(false);

  const eggNestGroupRef = useRef<THREE.Group | null>(null);
  const eggNestLoadedRef = useRef(false);
  const eggCrackGroupRef = useRef<THREE.Group | null>(null);
  const eggCrackLoadedRef = useRef(false);
  const eggCrackStagesRef = useRef<{
    s1?: THREE.Object3D;
    s2?: THREE.Object3D;
    s3?: THREE.Object3D;
  }>({});
  const eggBrokenGroupRef = useRef<THREE.Group | null>(null);
  const eggBrokenLoadedRef = useRef(false);
  const eggBrokenPartsRef = useRef<{
    shellBottom?: THREE.Object3D;
    shellTop?: THREE.Object3D;
    shellTopInitPos?: THREE.Vector3;
    shards: Array<{
      obj: THREE.Object3D;
      initPos: THREE.Vector3;
      initRot: THREE.Euler;
      vel: THREE.Vector3;
      spin: THREE.Vector3;
    }>;
  }>({ shards: [] });
  const eggBurstFlashRef = useRef<THREE.Mesh | null>(null);
  const eggLampLightRef = useRef<THREE.PointLight | null>(null);
  const eggSparklesRef = useRef<{
    points: THREE.Points;
    seeds: Array<{ ang: number; rad: number; speed: number; yOff: number; burstVel: THREE.Vector3 }>;
  } | null>(null);
  const eggHatchPetGroupRef = useRef<THREE.Group | null>(null);
  const hatchPetMixerRef = useRef<THREE.AnimationMixer | null>(null);
  const hatchPetActionsRef = useRef<Partial<Record<AnimationClipName, THREE.AnimationAction>>>({});
  const hatchPetLoadedUrlRef = useRef<string>('');
  const hatchPetClipStartedRef = useRef<string>('');

  // Home Collectible Trophy Shelf + 3D Bouncy Ball Fetch + 3D Food Props
  const trophyShelfGroupRef = useRef<THREE.Group | null>(null);
  const trophyItemsHolderRef = useRef<THREE.Group | null>(null);
  const trophyShelfLoadedRef = useRef(false);
  const trophyLoadedKeyRef = useRef('');
  const trophySpinNodesRef = useRef<THREE.Object3D[]>([]);

  const ballGroupRef = useRef<THREE.Group | null>(null);
  const ballLoadedRef = useRef(false);
  const ballStateRef = useRef<{
    active: boolean;
    carried: boolean;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    squash: number;
    settleTimer: number;
  }>({
    active: false,
    carried: false,
    pos: BALL_HOME_REST_POS.clone(),
    vel: new THREE.Vector3(0, 0, 0),
    squash: 0,
    settleTimer: 0,
  });
  const homeSpotTargetRef = useRef(CENTER_POS.clone());
  const homeSpotArrivePhaseRef = useRef<ChoreoPhase>('idle_center');
  const homeSpotArriveVfxRef = useRef<{ kind: VfxKind; pos: THREE.Vector3; count: number } | null>(null);
  const homePathQueueRef = useRef<THREE.Vector3[]>([]);
  const homePathKeyRef = useRef<string>('');
  const homeMoveSpeedRef = useRef(0);
  const homeLampLightRef = useRef<THREE.PointLight | null>(null);
  const homeLampOnRef = useRef(true);
  const vfxGroupRef = useRef<THREE.Group | null>(null);
  const vfxListRef = useRef<LiveVfxSprite[]>([]);
  const vfxTexRef = useRef<Partial<Record<VfxKind, THREE.CanvasTexture>>>({});
  const sleepVfxTimerRef = useRef(0);
  const stepVfxTimerRef = useRef(0);

  const spawnVfx = (kind: VfxKind, origin: THREE.Vector3, count = 1) => {
    const group = vfxGroupRef.current;
    if (!group) return;
    if (!vfxTexRef.current[kind]) {
      vfxTexRef.current[kind] = createVfxSpriteTexture(kind);
    }
    const tex = vfxTexRef.current[kind]!;
    for (let i = 0; i < count; i++) {
      if (vfxListRef.current.length > 64) {
        const old = vfxListRef.current.shift();
        if (old) {
          group.remove(old.sprite);
          (old.sprite.material as THREE.SpriteMaterial).dispose();
        }
      }
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const spread = kind === 'sparkle' ? 0.32 : kind === 'heart' ? 0.24 : 0.12;
      sp.position.set(
        origin.x + (Math.random() - 0.5) * spread,
        origin.y + (Math.random() - 0.3) * (spread * 0.6),
        origin.z + (Math.random() - 0.5) * spread,
      );
      const baseScale =
        kind === 'heart'
          ? 0.085
          : kind === 'zzz'
            ? 0.080
            : kind === 'sparkle'
              ? 0.075
              : kind === 'bubble'
                ? 0.095 + Math.random() * 0.055
                : 0.085;
      sp.scale.setScalar(baseScale * 0.45);
      group.add(sp);
      const vel =
        kind === 'sparkle'
          ? new THREE.Vector3((Math.random() - 0.5) * 1.15, 0.7 + Math.random() * 0.85, (Math.random() - 0.5) * 1.15)
          : kind === 'heart'
            ? new THREE.Vector3((Math.random() - 0.5) * 0.28, 0.58 + Math.random() * 0.25, (Math.random() - 0.5) * 0.28)
            : kind === 'bubble'
              ? new THREE.Vector3((Math.random() - 0.5) * 0.32, 0.46 + Math.random() * 0.28, (Math.random() - 0.5) * 0.32)
              : kind === 'zzz'
                ? new THREE.Vector3(0.14, 0.36, 0.06)
                : new THREE.Vector3((Math.random() - 0.5) * 0.24, 0.18 + Math.random() * 0.12, (Math.random() - 0.5) * 0.24);
      vfxListRef.current.push({
        sprite: sp,
        kind,
        vel,
        age: 0,
        life: kind === 'bubble' ? 2.4 : kind === 'zzz' ? 1.85 : kind === 'heart' ? 1.25 : kind === 'sparkle' ? 0.85 : 0.55,
        baseScale,
        swayPhase: Math.random() * Math.PI * 2,
      });
    }
  };

  const bowlFoodGroupRef = useRef<THREE.Group | null>(null);
  const loadedBowlFoodUrlRef = useRef<string>('');
  const activeFoodAssetUrlRef = useRef<string | null>(activeFoodAssetUrl);
  activeFoodAssetUrlRef.current = activeFoodAssetUrl;
  const trophyKey = trophyItemIds.slice(0, 10).join(',');

  const dpadRef = useRef(dpadVector);
  dpadRef.current = dpadVector;
  const autoExploreRef = useRef(autoExplore);
  autoExploreRef.current = autoExplore;
  const rotatedRef = useRef(rotatedLandscape);
  rotatedRef.current = rotatedLandscape;
  const disableTouchOrbitRef = useRef(disableTouchOrbit);
  disableTouchOrbitRef.current = disableTouchOrbit;
  const obstaclesRef = useRef<ObstacleBox[]>([]);
  const steerBiasRef = useRef<number>(1);

  const collectedSetRef = useRef<Set<string>>(new Set(collectedPickupIds));
  collectedSetRef.current = new Set(collectedPickupIds);
  const collectedKey = collectedPickupIds.slice().sort().join(',');

  const worldSessionKey = `${destinationId}|${worldNpcs.map((n) => n.id).join(',')}|${worldPickups.map((p) => p.id).join(',')}|${worldDigSpots.map((d) => d.id).join(',')}`;
  const lastSpawnedDestKeyRef = useRef<string>('');

  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const digSpotsGroupRef = useRef<THREE.Group | null>(null);
  const digSpotsRuntimeRef = useRef<
    Array<{
      spec: WorldDigSpotSpec;
      mound: THREE.Group;
      hole: THREE.Group;
      ring: THREE.Mesh;
      dug: boolean;
    }>
  >([]);
  const deployedKitGroupRef = useRef<THREE.Group | null>(null);
  const deployedPopAnimsRef = useRef<Array<{ obj: THREE.Object3D; age: number; targetScale: number }>>([]);
  const kitLanternLightRef = useRef<THREE.PointLight | null>(null);
  const kitLanternTimerRef = useRef(0);
  const kitRadarGroupRef = useRef<THREE.Group | null>(null);
  const kitRadarTimerRef = useRef(0);
  const kitRadarTargetRef = useRef<THREE.Vector3 | null>(null);
  const kitDigTimerRef = useRef(0);
  const holderRef = useRef<THREE.Group | null>(null);
  const roomGroupRef = useRef<THREE.Group | null>(null);
  const furnGroupRef = useRef<THREE.Group | null>(null);
  const diningFoodGroupRef = useRef<THREE.Group | null>(null);
  const bowlRef = useRef<THREE.Group | null>(null);
  const envGroupRef = useRef<THREE.Group | null>(null);
  const horizonMeshRef = useRef<THREE.Mesh | null>(null);
  const npcGroupRef = useRef<THREE.Group | null>(null);
  const baristaGroupRef = useRef<THREE.Group | null>(null);
  const fountainFxGroupRef = useRef<THREE.Group | null>(null);
  const fountainFxRuntimeRef = useRef<LiveFountainFx[]>([]);
  const loadedFountainDestRef = useRef<string>('');
  const heldMugRef = useRef<THREE.Group | null>(null);
  const heldPopsicleRef = useRef<THREE.Group | null>(null);
  const pickupGroupRef = useRef<THREE.Group | null>(null);
  const waypointRingRef = useRef<THREE.Mesh | null>(null);
  const outdoorFloorRef = useRef<THREE.Group | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);

  const loadedRoomKeyRef = useRef<string>('');
  const loadedEnvUrlRef = useRef<string>('');
  const loadedWorldPopKeyRef = useRef<string>('');
  const loadedBaristaDestRef = useRef<string>('');
  const vehiclesGroupRef = useRef<THREE.Group | null>(null);
  const loadedVehiclesDestRef = useRef<string>('');
  const vehiclesRuntimeRef = useRef<
    Array<{
      spec: WorldVehicleSpec;
      group: THREE.Group;
      pos: THREE.Vector3;
      yaw: number;
      altitude: number;
      targetAltitude: number;
      speed: number;
      turnRate: number;
      oarPhase: number;
      wakePhase: number;
      wheelFront?: THREE.Object3D;
      wheelRear?: THREE.Object3D;
      handlebar?: THREE.Object3D;
      oarLeft?: THREE.Object3D;
      oarRight?: THREE.Object3D;
      burnerFlame?: THREE.Object3D;
      wakeRing?: THREE.Mesh;
    }>
  >([]);
  const ridingVehicleRef = useRef<(typeof vehiclesRuntimeRef.current)[number] | null>(null);
  const pendingVehicleRef = useRef<(typeof vehiclesRuntimeRef.current)[number] | null>(null);
  const balloonLandingRef = useRef(false);
  const lastVehicleUiKeyRef = useRef('');
  const socialPropsGroupRef = useRef<THREE.Group | null>(null);
  const loadedSocialDestRef = useRef<string>('');
  const socialPropsRuntimeRef = useRef<
    Array<{
      spec: WorldSocialPropSpec;
      group: THREE.Group;
      pos: THREE.Vector3;
      yaw: number;
      flameOuter?: THREE.Object3D;
      flameInner?: THREE.Object3D;
      fireLight?: THREE.PointLight;
      emberTimer: number;
    }>
  >([]);
  const pendingSocialPropRef = useRef<(typeof socialPropsRuntimeRef.current)[number] | null>(null);
  const partnerPlaceGroupRef = useRef<THREE.Group | null>(null);
  const loadedPartnerDestRef = useRef<string>('');
  const partnerPlaceRuntimeRef = useRef<
    Array<{
      spec: PartnerPlaceSpec;
      group: THREE.Group;
      pos: THREE.Vector3;
      yaw: number;
      beaconRing?: THREE.Mesh;
      floatingNode?: THREE.Object3D;
    }>
  >([]);
  const pendingPartnerPlaceRef = useRef<(typeof partnerPlaceRuntimeRef.current)[number] | null>(null);
  const deployedPropsRuntimeRef = useRef<
    Array<{
      toolId: string;
      kind: 'tent' | 'blanket' | 'umbrella';
      label: string;
      emoji: string;
      pos: THREE.Vector3;
      yaw: number;
      radius: number;
    }>
  >([]);
  const pendingDeployedPropRef = useRef<(typeof deployedPropsRuntimeRef.current)[number] | null>(null);
  const weatherPointsRef = useRef<THREE.Points | null>(null);
  const weatherSeedsRef = useRef<Float32Array | null>(null);
  const weatherTexCacheRef = useRef<Record<string, THREE.CanvasTexture>>({});
  const activeWeatherKindRef = useRef<string>('');
  const npcsRuntimeRef = useRef<LiveNpcRuntime[]>([]);
  const baristasRuntimeRef = useRef<LiveBaristaRuntime[]>([]);
  const pickupNodesRef = useRef<Map<string, LivePickupRuntime>>(new Map());
  const walkableSurfacesRef = useRef<THREE.Mesh[]>([]);
  const groundRaycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster());
  const groundRayOriginRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const groundRayDownRef = useRef<THREE.Vector3>(new THREE.Vector3(0, -1, 0));
  const ballRadiusRef = useRef<number>(0.19);
  const activeInteractionRef = useRef<ActiveWorldInteraction | null>(null);
  const pendingLandmarkRef = useRef<WorldInteractableSpec | null>(null);
  const sitBonesRef = useRef<{
    thighL?: THREE.Bone;
    thighR?: THREE.Bone;
    shinL?: THREE.Bone;
    shinR?: THREE.Bone;
  }>({});
  const lastNearbyIdRef = useRef<string>('none');

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const mainBlinkRigRef = useRef<CharacterBlinkRig | null>(null);
  const hatchBlinkRigRef = useRef<CharacterBlinkRig | null>(null);
  const actionsRef = useRef<Partial<Record<AnimationClipName, THREE.AnimationAction>>>({});
  const currentClipRef = useRef<AnimationClipName>('idle');
  const domeMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const floorMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const hemiRef = useRef<THREE.HemisphereLight | null>(null);

  // Choreography + Open-World Free-Roam + Cinematic Third-Person Camera refs
  const phaseRef = useRef<ChoreoPhase>('idle_center');
  const phaseTimerRef = useRef(0);
  const nextAfterCenterRef = useRef<ChoreoPhase>('idle_center');
  const posRef = useRef(CENTER_POS.clone());
  const velRef = useRef(new THREE.Vector2(0, 0));
  const yawRef = useRef(0.42);
  const leanPitchRef = useRef(0);
  const leanRollRef = useRef(0);
  const userSpinRef = useRef(0);
  const targetSpinRef = useRef(0);
  const camOrbitYawRef = useRef(0.10);
  const targetCamOrbitYawRef = useRef(0.10);
  const camPitchRef = useRef(0.36);
  const targetCamPitchRef = useRef(0.36);
  const camDistRef = useRef(5.3);
  const targetCamDistRef = useRef(5.3);
  const camCurrentLookRef = useRef(new THREE.Vector3(0, 0.72, 0));
  const camLookAheadRef = useRef(new THREE.Vector2(0, 0));
  const exploreTargetRef = useRef<THREE.Vector3 | null>(null);
  const autoWaitRef = useRef(0.6);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const wobbleEnergyRef = useRef(0);
  const jumpClockRef = useRef(0);
  const bowlLiftRef = useRef(0);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const destRef = useRef(destinationId);
  destRef.current = destinationId;

  const placementKey = roomPlacements
    .map((p) => p.item_definition_id)
    .sort()
    .join(',');

  const switchClip = (clipName: AnimationClipName, fade = 0.2) => {
    if (currentClipRef.current === clipName && actionsRef.current[clipName]?.isRunning()) return;
    const actions = actionsRef.current;
    const next = actions[clipName] ?? actions.idle;
    if (!next) return;
    const prev = actions[currentClipRef.current];
    if (prev && prev !== next) {
      prev.fadeOut(fade);
    }
    next.reset().fadeIn(fade).play();
    currentClipRef.current = clipName;
    if (clipName === 'happy_bounce' || clipName === 'walk') {
      jumpClockRef.current = 0;
    }
  };

  // Helper: collect an item cleanly
  const triggerCollectPickup = (entry: LivePickupRuntime) => {
    if (entry.collected) return;
    entry.collected = true;
    entry.group.visible = false;
    exploreTargetRef.current = null;
    if (waypointRingRef.current) waypointRingRef.current.visible = false;
    phaseRef.current = 'celebrating';
    phaseTimerRef.current = 0;
    autoWaitRef.current = 1.6;
    pikuSfx.sparkle();
    spawnVfx('sparkle', new THREE.Vector3(entry.spec.pos[0], 0.55, entry.spec.pos[1]), 10);
    onPickupRef.current?.(entry.spec);
  };

  // Helper: greet a roaming companion cleanly (only explicit clicks open the player modal!)
  const triggerGreetNpc = (npc: LiveNpcRuntime, explicitClick = false) => {
    npc.waveTimer = 3.2;
    npc.cooldown = 7.0;
    npc.met = true;
    exploreTargetRef.current = null;
    if (waypointRingRef.current) waypointRingRef.current.visible = false;
    const faceNpc = Math.atan2(npc.pos.x - posRef.current.x, npc.pos.z - posRef.current.z);
    yawRef.current = faceNpc;
    phaseRef.current = 'waving';
    phaseTimerRef.current = 0;
    autoWaitRef.current = 2.2;
    onNpcRef.current?.(npc.spec, { explicitClick });
  };

  // 1. Setup persistent Three.js WebGL scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const roomCfg = getHomeRoomConfig(roomSpeciesSlug || speciesSlug);
    const { mesh: dome, mat: domeMat } = createGradientDome(roomCfg.skyTop, roomCfg.skyMid, roomCfg.skyBot);
    domeMatRef.current = domeMat;
    scene.add(dome);

    const isMobileGpu =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)')?.matches || window.innerWidth <= 900);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobileGpu || window.devicePixelRatio <= 1.5,
      alpha: false,
      powerPreference: 'high-performance',
    });
    rendererRef.current = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileGpu ? 1.5 : 2));
    renderer.setClearColor('#e8eff5', 1);
    scene.background = new THREE.Color('#e8eff5');
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const disposeStudioEnv = attachPixarStudioEnvironment(renderer, scene, 0.24);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 620);
    cameraRef.current = camera;

    const hemi = new THREE.HemisphereLight('#FFF8EC', roomCfg.hemiGround, 0.64);
    hemiRef.current = hemi;
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFF0D4', 1.48);
    key.position.set(4.5, 8.2, 5.5);
    key.castShadow = true;
    const shadowSize = isMobileGpu ? 1024 : 1536;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 36;
    key.shadow.camera.left = -9;
    key.shadow.camera.right = 9;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -9;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    keyLightRef.current = key;
    scene.add(key);
    scene.add(key.target);

    const fill = new THREE.DirectionalLight('#D6E6FF', 0.26);
    fill.position.set(-4.4, 3.8, 3.8);
    scene.add(fill);

    const rim = new THREE.DirectionalLight('#FFE2B0', 0.44);
    rim.position.set(0.4, 4.2, -5.8);
    scene.add(rim);

    const emitVehicleUi = (veh: (typeof vehiclesRuntimeRef.current)[number] | null) => {
      if (!veh) {
        if (lastVehicleUiKeyRef.current !== '') {
          lastVehicleUiKeyRef.current = '';
          onVehicleStateRef.current?.(null);
        }
        return;
      }
      const altRounded = Math.round(veh.altitude * 10) / 10;
      const key = `${veh.spec.id}:${altRounded}:${balloonLandingRef.current ? 1 : 0}`;
      if (lastVehicleUiKeyRef.current !== key) {
        lastVehicleUiKeyRef.current = key;
        onVehicleStateRef.current?.({
          id: veh.spec.id,
          kind: veh.spec.kind,
          name: veh.spec.name,
          emoji: veh.spec.emoji,
          altitude: altRounded,
          landing: balloonLandingRef.current,
        });
      }
    };

    const boardVehicle = (veh: (typeof vehiclesRuntimeRef.current)[number]) => {
      clearWorldInteraction();
      pendingVehicleRef.current = null;
      exploreTargetRef.current = null;
      if (waypointRingRef.current) waypointRingRef.current.visible = false;
      velRef.current.set(0, 0);
      ridingVehicleRef.current = veh;
      balloonLandingRef.current = false;
      if (veh.spec.kind === 'balloon') {
        veh.targetAltitude = Math.max(veh.altitude, 6.2);
        pikuSfx.balloonBurner();
      } else if (veh.spec.kind === 'rowboat') {
        pikuSfx.waterSplash();
      } else {
        pikuSfx.scooterStart();
      }
      yawRef.current = veh.yaw;
      spawnVfx('sparkle', new THREE.Vector3(veh.pos.x, veh.spec.baseY + veh.altitude + 0.9, veh.pos.z), 10);
      emitVehicleUi(veh);
    };

    const pushOutOfDynamicProps = (
      p: THREE.Vector3,
      entityRadius: number,
      skipVeh: (typeof vehiclesRuntimeRef.current)[number] | null = null,
    ): boolean => {
      let pushed = false;
      // Solid parked vehicles so the companion NEVER walks or scooters straight through them!
      for (const v of vehiclesRuntimeRef.current) {
        if (v === skipVeh) continue;
        if (v.spec.kind === 'balloon' && v.altitude > 1.8) continue;
        const vr = v.spec.kind === 'rowboat' ? 1.18 : v.spec.kind === 'balloon' ? 0.94 : 0.86;
        const dx = p.x - v.pos.x;
        const dz = p.z - v.pos.z;
        const d = Math.hypot(dx, dz);
        const minD = vr + entityRadius;
        if (d < minD) {
          if (d > 1e-4) {
            p.x = v.pos.x + (dx / d) * minD;
            p.z = v.pos.z + (dz / d) * minD;
          } else {
            p.x = v.pos.x + minD;
          }
          pushed = true;
        }
      }
      // Solid social world props (Photo Booth cabin, Campfire stone pit, Noticeboard posts)
      for (const sp of socialPropsRuntimeRef.current) {
        const dx = p.x - sp.pos.x;
        const dz = p.z - sp.pos.z;
        const d = Math.hypot(dx, dz);
        const minD = sp.spec.colliderRadius + entityRadius;
        if (d < minD) {
          if (d > 1e-4) {
            p.x = sp.pos.x + (dx / d) * minD;
            p.z = sp.pos.z + (dz / d) * minD;
          } else {
            p.z = sp.pos.z + minD;
          }
          pushed = true;
        }
      }
      // Solid 3D Partner Pavilions (Box Post Office, Pinecone Library, Deepgram Radio, Fly.io Skyport, WorkOS Gatehouse)
      for (const pp of partnerPlaceRuntimeRef.current) {
        const dx = p.x - pp.pos.x;
        const dz = p.z - pp.pos.z;
        const d = Math.hypot(dx, dz);
        const minD = pp.spec.colliderRadius + entityRadius;
        if (d < minD) {
          if (d > 1e-4) {
            p.x = pp.pos.x + (dx / d) * minD;
            p.z = pp.pos.z + (dz / d) * minD;
          } else {
            p.z = pp.pos.z + minD;
          }
          pushed = true;
        }
      }
      return pushed;
    };

    const triggerPartnerPlaceInteraction = (pp: (typeof partnerPlaceRuntimeRef.current)[number]) => {
      clearWorldInteraction();
      pendingPartnerPlaceRef.current = null;
      exploreTargetRef.current = null;
      if (waypointRingRef.current) waypointRingRef.current.visible = false;
      velRef.current.set(0, 0);
      yawRef.current = Math.atan2(pp.pos.x - posRef.current.x, pp.pos.z - posRef.current.z);
      phaseRef.current = 'celebrating';
      phaseTimerRef.current = 0;
      switchClip(actionsRef.current.wave ? 'wave' : actionsRef.current.celebrate ? 'celebrate' : 'idle', 0.14);
      pikuSfx.tap();
      spawnVfx('sparkle', new THREE.Vector3(pp.pos.x, 1.35, pp.pos.z), 10);
      onPartnerPlaceRef.current?.(pp.spec);
    };

    const triggerSocialPropInteraction = (sp: (typeof socialPropsRuntimeRef.current)[number]) => {
      clearWorldInteraction();
      pendingSocialPropRef.current = null;
      exploreTargetRef.current = null;
      if (waypointRingRef.current) waypointRingRef.current.visible = false;
      velRef.current.set(0, 0);

      if (sp.spec.kind === 'campfire' && sp.spec.poseLocal) {
        const [lx, ly, lz] = sp.spec.poseLocal;
        const seatWorld = new THREE.Vector3(lx, 0, lz)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), sp.yaw)
          .add(sp.pos);
        const seatYaw = sp.yaw + (sp.spec.poseYawOffset ?? Math.PI);
        activeInteractionRef.current = {
          kind: 'sitting',
          spec: {
            id: sp.spec.id,
            kind: 'seat',
            label: sp.spec.name,
            emoji: sp.spec.emoji,
            pos: [seatWorld.x, seatWorld.z],
            radius: sp.spec.interactRadius,
            text: `Toasting warm marshmallows by the ${sp.spec.name}!`,
            seatY: ly,
            seatYaw,
          },
          timer: 0,
          seatPos: seatWorld,
          seatY: ly,
          seatYaw,
        };
        pikuSfx.campfire();
        spawnVfx('heart', new THREE.Vector3(seatWorld.x, 1.05, seatWorld.z), 5);
        spawnVfx('sparkle', new THREE.Vector3(sp.pos.x, 0.95, sp.pos.z), 8);
        onSocialPropRef.current?.({ spec: sp.spec });
      } else if (sp.spec.kind === 'photobooth') {
        const [lx, , lz] = sp.spec.poseLocal ?? [0, 0, 1.55];
        const poseWorld = new THREE.Vector3(lx, 0, lz)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), sp.yaw)
          .add(sp.pos);
        posRef.current.set(poseWorld.x, 0, poseWorld.z);
        yawRef.current = sp.yaw;
        holder.position.set(poseWorld.x, 0, poseWorld.z);
        holder.rotation.set(0, sp.yaw, 0, 'YXZ');
        phaseRef.current = 'celebrating';
        phaseTimerRef.current = 0;
        switchClip(actionsRef.current.celebrate ? 'celebrate' : 'wave', 0.12);
        pikuSfx.cameraShutter();
        spawnVfx('sparkle', new THREE.Vector3(poseWorld.x, 1.05, poseWorld.z), 12);
        let snapshotDataUrl: string | undefined;
        try {
          const prevPos = camera.position.clone();
          const prevQuat = camera.quaternion.clone();
          const camFront = new THREE.Vector3(0, 1.45, 4.15)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), sp.yaw)
            .add(sp.pos);
          camera.position.copy(camFront);
          camera.lookAt(poseWorld.x, 1.08, poseWorld.z);
          renderer.render(scene, camera);
          snapshotDataUrl = renderer.domElement.toDataURL('image/png');
          camera.position.copy(prevPos);
          camera.quaternion.copy(prevQuat);
        } catch {
          // ignore
        }
        onSocialPropRef.current?.({ spec: sp.spec, snapshotDataUrl });
      } else {
        // Community Noticeboard
        const faceYaw = Math.atan2(sp.pos.x - posRef.current.x, sp.pos.z - posRef.current.z);
        yawRef.current = faceYaw;
        phaseRef.current = 'waving';
        phaseTimerRef.current = 0;
        switchClip('wave', 0.16);
        pikuSfx.tap();
        spawnVfx('sparkle', new THREE.Vector3(sp.pos.x, 1.65, sp.pos.z), 6);
        onSocialPropRef.current?.({ spec: sp.spec });
      }
    };

    const finishDismountVehicle = (veh: (typeof vehiclesRuntimeRef.current)[number]) => {
      ridingVehicleRef.current = null;
      balloonLandingRef.current = false;
      velRef.current.set(0, 0);
      if (veh.spec.kind === 'rowboat') {
        // Step safely onto the nearest dry riverbank, pond shore, or ocean pier!
        const destLm = WORLD_LANDMARKS[destRef.current];
        const stream = destLm?.waterZones.find((w) => w.kind === 'stream');
        const ocean = destLm?.waterZones.find((w) => w.kind === 'ocean');
        if (stream && stream.kind === 'stream') {
          const riverZ = -(stream.baseY + stream.amp * Math.sin(veh.pos.x * stream.freq));
          posRef.current.set(veh.pos.x, 0, riverZ + stream.halfWidth + 1.45);
        } else if (veh.spec.dismountPos) {
          posRef.current.set(veh.spec.dismountPos[0], 0, veh.spec.dismountPos[1]);
        } else if (ocean && ocean.kind === 'ocean') {
          const shoreZ = -(ocean.baseY + ocean.amp * Math.sin(veh.pos.x * ocean.freq));
          posRef.current.set(veh.pos.x, 0, shoreZ + 1.5);
        }
      } else {
        // Step cleanly outside the vehicle's solid footprint radius!
        const sideX = Math.cos(veh.yaw) * 1.48;
        const sideZ = -Math.sin(veh.yaw) * 1.48;
        posRef.current.set(veh.pos.x + sideX, 0, veh.pos.z + sideZ);
      }
      phaseRef.current = 'idle_center';
      switchClip('idle', 0.22);
      pikuSfx.tap();
      spawnVfx('dust', new THREE.Vector3(posRef.current.x, 0.12, posRef.current.z), 5);
      emitVehicleUi(null);
    };

    const clearWorldInteraction = () => {
      const prev = activeInteractionRef.current;
      if (prev && prev.kind === 'lying_in_tent' && prev.seatPos) {
        const exitYaw = prev.seatYaw ?? yawRef.current;
        posRef.current.set(
          prev.seatPos.x + Math.sin(exitYaw) * 1.45,
          0,
          prev.seatPos.z + Math.cos(exitYaw) * 1.45,
        );
        yawRef.current = exitYaw;
      }
      activeInteractionRef.current = null;
      pendingLandmarkRef.current = null;
      pendingDeployedPropRef.current = null;
      if (heldMugRef.current) heldMugRef.current.visible = false;
      if (heldPopsicleRef.current) heldPopsicleRef.current.visible = false;
    };

    const startDeployedPropInteraction = (dp: (typeof deployedPropsRuntimeRef.current)[number]) => {
      pendingDeployedPropRef.current = null;
      exploreTargetRef.current = null;
      if (waypointRingRef.current) waypointRingRef.current.visible = false;
      velRef.current.set(0, 0);

      if (dp.kind === 'tent') {
        activeInteractionRef.current = {
          kind: 'lying_in_tent',
          spec: {
            id: `deployed_${dp.toolId}`,
            kind: 'seat',
            label: dp.label,
            emoji: dp.emoji,
            pos: [dp.pos.x, dp.pos.z],
            radius: dp.radius,
            text: 'Curled up nice and cozy inside the Storybook Camping Tent~',
            seatY: 0.08,
            seatYaw: dp.yaw,
          },
          timer: 0,
          seatPos: dp.pos.clone(),
          seatY: 0.08,
          seatYaw: dp.yaw,
        };
        pikuSfx.lullaby();
        spawnVfx('zzz', new THREE.Vector3(dp.pos.x, 1.05, dp.pos.z), 3);
      } else {
        const seatY = dp.kind === 'blanket' ? 0.06 : 0.08;
        const offsetX = dp.kind === 'umbrella' ? Math.sin(dp.yaw) * 0.55 : 0;
        const offsetZ = dp.kind === 'umbrella' ? Math.cos(dp.yaw) * 0.55 : 0;
        const seatWorld = new THREE.Vector3(dp.pos.x + offsetX, 0, dp.pos.z + offsetZ);
        activeInteractionRef.current = {
          kind: 'sitting',
          spec: {
            id: `deployed_${dp.toolId}`,
            kind: 'seat',
            label: dp.label,
            emoji: dp.emoji,
            pos: [seatWorld.x, seatWorld.z],
            radius: dp.radius,
            text:
              dp.kind === 'blanket'
                ? 'Relaxing on the cozy Quilted Picnic Blanket!'
                : 'Lounging in the cool shade under the Striped Beach Umbrella!',
            seatY,
            seatYaw: dp.yaw,
          },
          timer: 0,
          seatPos: seatWorld,
          seatY,
          seatYaw: dp.yaw,
        };
        pikuSfx.cloth();
        spawnVfx('heart', new THREE.Vector3(seatWorld.x, 0.95, seatWorld.z), 4);
      }
      onLandmarkRef.current?.(activeInteractionRef.current.spec);
    };

    const startLandmarkInteraction = (spec: WorldInteractableSpec) => {
      pendingLandmarkRef.current = null;
      exploreTargetRef.current = null;
      if (waypointRingRef.current) waypointRingRef.current.visible = false;
      velRef.current.set(0, 0);

      if (spec.kind === 'seat') {
        activeInteractionRef.current = {
          kind: 'sitting',
          spec,
          timer: 0,
          seatPos: new THREE.Vector3(spec.pos[0], 0, spec.pos[1]),
          seatY: spec.seatY ?? 0.46,
          seatYaw: spec.seatYaw ?? yawRef.current,
        };
        pikuSfx.cloth();
        if (heldMugRef.current) heldMugRef.current.visible = false;
        if (heldPopsicleRef.current) heldPopsicleRef.current.visible = false;
        onLandmarkRef.current?.(spec);
      } else if (spec.kind === 'coffee_shop') {
        // Trigger Barista wave & greeting!
        const bar = baristasRuntimeRef.current.find((b) => b.spec.id === spec.baristaId);
        if (bar) bar.waveTimer = 4.5;
        activeInteractionRef.current = {
          kind: 'coffee_order',
          spec,
          timer: 0,
          seatPos: spec.seatPos ? new THREE.Vector3(spec.seatPos[0], 0, spec.seatPos[1]) : new THREE.Vector3(spec.pos[0], 0, spec.pos[1]),
          seatY: spec.seatY ?? 0.50,
          seatYaw: spec.seatYaw ?? yawRef.current,
        };
        if (spec.customerYaw !== undefined) yawRef.current = spec.customerYaw;
        phaseRef.current = 'waving';
        phaseTimerRef.current = 0;
        switchClip('wave', 0.16);
        pikuSfx.coffeePour();
        onLandmarkRef.current?.(spec);
      } else {
        // Locked House, Giant Mushroom, Tree, Signpost, Watchtower, Sandcastle, Arcade Cabinet, Claw Machine, Market Stall!
        if (spec.baristaId) {
          const bar = baristasRuntimeRef.current.find((b) => b.spec.id === spec.baristaId);
          if (bar) bar.waveTimer = 4.2;
        }
        const faceYaw = Math.atan2(spec.pos[0] - posRef.current.x, spec.pos[1] - posRef.current.z);
        if (Math.hypot(spec.pos[0] - posRef.current.x, spec.pos[1] - posRef.current.z) > 0.2) {
          yawRef.current = faceYaw;
        }
        activeInteractionRef.current = {
          kind: 'inspecting',
          spec,
          timer: 0,
        };
        phaseRef.current = 'waving';
        phaseTimerRef.current = 0;
        switchClip('wave', 0.16);
        if (spec.kind === 'locked_house') pikuSfx.doorKnock();
        else pikuSfx.tap();
        onLandmarkRef.current?.(spec);
      }
    };

    // Seamless outer horizon terrain/ocean plane for massive 220m x 220m open worlds!
    const horizonGeo = new THREE.CircleGeometry(560, 48);
    const horizonMat = new THREE.MeshStandardMaterial({ color: '#3A7039', roughness: 0.96, metalness: 0 });
    const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
    horizonMesh.rotation.x = -Math.PI / 2;
    horizonMesh.position.y = -0.22;
    horizonMesh.receiveShadow = true;
    horizonMesh.visible = false;
    horizonMeshRef.current = horizonMesh;
    scene.add(horizonMesh);

    // Outdoor floor (Egg screen)
    const outdoorFloor = new THREE.Group();
    const floorMat = new THREE.MeshStandardMaterial({ color: '#E8DEC9', roughness: 0.95, metalness: 0 });
    floorMatRef.current = floorMat;
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.28, 64), floorMat);
    floor.position.set(0, -0.14, 0);
    floor.receiveShadow = true;
    outdoorFloor.add(floor);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.51, 48),
      new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.35 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.003;
    outdoorFloor.add(ring);
    outdoorFloorRef.current = outdoorFloor;
    scene.add(outdoorFloor);

    // 3D Home Room, dynamic Furniture, and movable Honey-Berry Bowl
    const roomGroup = new THREE.Group();
    roomGroupRef.current = roomGroup;
    scene.add(roomGroup);

    const furnGroup = new THREE.Group();
    furnGroupRef.current = furnGroup;
    scene.add(furnGroup);

    const diningFoodGroup = new THREE.Group();
    diningFoodGroupRef.current = diningFoodGroup;
    scene.add(diningFoodGroup);

    // 3D Framed Photo Gallery Wall hanging right inside the Pet's Home Sanctuary!
    const photoWallGroup = new THREE.Group();
    photoWallGroup.visible = false;
    photoWallGroupRef.current = photoWallGroup;
    scene.add(photoWallGroup);

    const bowlGroup = new THREE.Group();
    bowlGroup.position.copy(BOWL_REST_POS);
    bowlRef.current = bowlGroup;
    scene.add(bowlGroup);

    // 3D Open-World Explore Destination, Roaming Random Companion NPCs, Real 3D World Items & Waypoint Ring
    const envGroup = new THREE.Group();
    envGroup.visible = false;
    envGroupRef.current = envGroup;
    scene.add(envGroup);

    const npcGroup = new THREE.Group();
    npcGroup.visible = false;
    npcGroupRef.current = npcGroup;
    scene.add(npcGroup);

    const baristaGroup = new THREE.Group();
    baristaGroup.visible = false;
    baristaGroupRef.current = baristaGroup;
    scene.add(baristaGroup);

    const fountainFxGroup = new THREE.Group();
    fountainFxGroup.visible = false;
    fountainFxGroupRef.current = fountainFxGroup;
    scene.add(fountainFxGroup);

    const heldMugGroup = new THREE.Group();
    heldMugGroup.visible = false;
    heldMugRef.current = heldMugGroup;
    scene.add(heldMugGroup);
    createCachedGltfLoader().load('/models/PIKU_ITEM_MUG_V01.glb', (gltf) => {
      if (disposed) return;
      const mug = gltf.scene;
      mug.scale.setScalar(1.35);
      applyTactileObjectRealism(mug, 'ceramic_mug');
      mug.traverse((n) => {
        if ((n as THREE.Mesh).isMesh) {
          n.castShadow = true;
          n.receiveShadow = true;
        }
      });
      heldMugGroup.add(mug);
    });

    // Cute procedural 3D Starlight Berry Popsicle held when ordering at Starlight Arcade's Popsicle Stand!
    const heldPopGroup = new THREE.Group();
    heldPopGroup.visible = false;
    const popStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: '#E8B878', roughness: 0.72 }),
    );
    popStick.position.y = -0.05;
    heldPopGroup.add(popStick);
    const popBot = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.085, 0.042),
      new THREE.MeshStandardMaterial({ color: '#58E4FF', roughness: 0.28, emissive: '#104458', emissiveIntensity: 0.25 }),
    );
    popBot.position.y = 0.05;
    heldPopGroup.add(popBot);
    const popTop = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.047, 0.04, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#FF78BE', roughness: 0.25, emissive: '#581238', emissiveIntensity: 0.28 }),
    );
    popTop.position.y = 0.11;
    popTop.scale.set(1.0, 1.0, 0.48);
    heldPopGroup.add(popTop);
    heldPopsicleRef.current = heldPopGroup;
    scene.add(heldPopGroup);

    const pickupGroup = new THREE.Group();
    pickupGroup.visible = false;
    pickupGroupRef.current = pickupGroup;
    scene.add(pickupGroup);

    // Real 3D X-marked Buried Treasure Mounds (strictly limited per world; flip into dug pits once unearthed!)
    const digSpotsGroup = new THREE.Group();
    digSpotsGroup.visible = false;
    digSpotsGroupRef.current = digSpotsGroup;
    scene.add(digSpotsGroup);

    // Rideable 3D Storybook Vehicles (Pastel Scooter, Wooden Rowboat, Hot-Air Balloon)
    const vehiclesGroup = new THREE.Group();
    vehiclesGroup.visible = false;
    vehiclesGroupRef.current = vehiclesGroup;
    scene.add(vehiclesGroup);

    // Interactive Hand-Painted 2.5D Social World Props (Photo Booth, Shared Campfire Ring, Community Noticeboard)
    const socialPropsGroup = new THREE.Group();
    socialPropsGroup.visible = false;
    socialPropsGroupRef.current = socialPropsGroup;
    scene.add(socialPropsGroup);

    const partnerPlaceGroup = new THREE.Group();
    partnerPlaceGroup.visible = false;
    partnerPlaceGroupRef.current = partnerPlaceGroup;
    scene.add(partnerPlaceGroup);

    // Ambient Biome Weather & Atmosphere Particle Field (Blossom Petals, Fireflies, Seafoam, Steam, Rain, Snow, Autumn Leaves)
    const wCount = 240;
    const wPos = new Float32Array(wCount * 3);
    const wSeeds = new Float32Array(wCount * 4);
    for (let i = 0; i < wCount; i++) {
      wPos[i * 3] = (Math.random() - 0.5) * 32;
      wPos[i * 3 + 1] = Math.random() * 12 + 0.3;
      wPos[i * 3 + 2] = (Math.random() - 0.5) * 32;
      wSeeds[i * 4] = Math.random() * Math.PI * 2;
      wSeeds[i * 4 + 1] = 0.65 + Math.random() * 0.85;
      wSeeds[i * 4 + 2] = (Math.random() - 0.5) * 2.0;
      wSeeds[i * 4 + 3] = Math.random();
    }
    weatherSeedsRef.current = wSeeds;
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    const wMat = new THREE.PointsMaterial({
      size: 0.36,
      map: createWeatherSpriteTexture('petal'),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const weatherPts = new THREE.Points(wGeo, wMat);
    weatherPts.visible = false;
    weatherPts.frustumCulled = false;
    weatherPointsRef.current = weatherPts;
    scene.add(weatherPts);

    // Deployed 3D Adventure Kit World Props (Camping Tent, Striped Beach Umbrella, Quilted Picnic Blanket)
    const deployedKitGroup = new THREE.Group();
    deployedKitGroup.visible = false;
    deployedKitGroupRef.current = deployedKitGroup;
    scene.add(deployedKitGroup);

    // Warm golden 3D Lantern Aura Light when Brass Trail Lantern is active
    const kitLanternLight = new THREE.PointLight('#FFD166', 0, 14, 1.35);
    kitLanternLight.position.set(0, 1.35, 0);
    kitLanternLightRef.current = kitLanternLight;
    scene.add(kitLanternLight);

    // Golden 3D Compass / Magnifying-Glass Radar Arrow pointing toward closest uncollected treasure
    const kitRadarGroup = new THREE.Group();
    kitRadarGroup.visible = false;
    const radarRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.78, 32),
      new THREE.MeshBasicMaterial({ color: '#FFD447', side: THREE.DoubleSide, transparent: true, opacity: 0.78 }),
    );
    radarRing.rotation.x = -Math.PI / 2;
    kitRadarGroup.add(radarRing);
    const radarCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.20, 0.42, 4),
      new THREE.MeshBasicMaterial({ color: '#FF9E2C' }),
    );
    radarCone.rotation.x = Math.PI / 2;
    radarCone.position.set(0, 0.06, 1.05);
    kitRadarGroup.add(radarCone);
    kitRadarGroupRef.current = kitRadarGroup;
    scene.add(kitRadarGroup);

    const waypointRing = new THREE.Mesh(
      new THREE.RingGeometry(0.20, 0.29, 28),
      new THREE.MeshBasicMaterial({ color: '#FFD95A', side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    waypointRing.rotation.x = -Math.PI / 2;
    waypointRing.position.y = 0.04;
    waypointRing.visible = false;
    waypointRingRef.current = waypointRing;
    scene.add(waypointRing);

    // Floating sunlit ambient motes
    const moteCount = 28;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = (i / moteCount) * Math.PI * 2;
      const r = 1.0 + Math.random() * 6.0;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.3 + Math.random() * 2.2;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({ color: '#FFE899', size: 0.055, transparent: true, opacity: 0.65 }),
    );
    scene.add(motes);

    const holder = new THREE.Group();
    holderRef.current = holder;
    scene.add(holder);

    // 3D Egg Incubation Nest, Progressive Cracks, Broken Halves, Burst Flash, Sparkles & Baby Companion Reveal
    const eggNestGroup = new THREE.Group();
    eggNestGroup.visible = modeRef.current === 'egg';
    eggNestGroupRef.current = eggNestGroup;
    scene.add(eggNestGroup);

    const eggLampLight = new THREE.PointLight('#FFCE6B', 1.5, 4.2, 1.5);
    eggLampLight.position.set(-0.33, 0.80, -0.07);
    eggLampLightRef.current = eggLampLight;
    eggNestGroup.add(eggLampLight);

    const eggCrackGroup = new THREE.Group();
    eggCrackGroup.visible = false;
    eggCrackGroupRef.current = eggCrackGroup;
    eggNestGroup.add(eggCrackGroup);

    const eggBrokenGroup = new THREE.Group();
    eggBrokenGroup.position.set(0, 0.095, 0);
    eggBrokenGroup.visible = false;
    eggBrokenGroupRef.current = eggBrokenGroup;
    eggNestGroup.add(eggBrokenGroup);

    const eggBurstFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 24, 18),
      new THREE.MeshBasicMaterial({
        color: '#FFF3B8',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    eggBurstFlash.position.set(0, 0.46, 0);
    eggBurstFlash.visible = false;
    eggBurstFlashRef.current = eggBurstFlash;
    eggNestGroup.add(eggBurstFlash);

    const eggSparkleCount = 48;
    const eggSparklePos = new Float32Array(eggSparkleCount * 3);
    const eggSparkleSeeds: Array<{ ang: number; rad: number; speed: number; yOff: number; burstVel: THREE.Vector3 }> = [];
    for (let i = 0; i < eggSparkleCount; i++) {
      const ang = (i / eggSparkleCount) * Math.PI * 2 + (i % 5) * 0.23;
      const rad = 0.24 + (i % 7) * 0.048;
      const speed = 0.35 + (i % 5) * 0.14;
      const yOff = (i / eggSparkleCount) * 0.9;
      const burstSpd = 0.85 + (i % 6) * 0.26;
      const elev = 0.75 + (i % 5) * 0.38;
      eggSparkleSeeds.push({
        ang,
        rad,
        speed,
        yOff,
        burstVel: new THREE.Vector3(Math.cos(ang) * burstSpd, elev, Math.sin(ang) * burstSpd),
      });
      eggSparklePos[i * 3] = Math.cos(ang) * rad;
      eggSparklePos[i * 3 + 1] = 0.16 + yOff;
      eggSparklePos[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const eggSparkleGeo = new THREE.BufferGeometry();
    eggSparkleGeo.setAttribute('position', new THREE.BufferAttribute(eggSparklePos, 3));
    const eggSparklePoints = new THREE.Points(
      eggSparkleGeo,
      new THREE.PointsMaterial({
        color: '#FFE678',
        size: 0.048,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    eggSparklesRef.current = { points: eggSparklePoints, seeds: eggSparkleSeeds };
    eggNestGroup.add(eggSparklePoints);

    const eggHatchPetGroup = new THREE.Group();
    eggHatchPetGroup.position.set(0, 0.14, 0);
    eggHatchPetGroup.visible = false;
    eggHatchPetGroupRef.current = eggHatchPetGroup;
    eggNestGroup.add(eggHatchPetGroup);

    // Home Collectible Trophy Shelf (back-right gallery) + 3D Bouncy Ball (Play Mat) + 3D Bowl Food Prop
    const trophyShelfGroup = new THREE.Group();
    trophyShelfGroup.position.set(3.65, 0, -4.25);
    trophyShelfGroup.rotation.y = -0.32;
    trophyShelfGroup.scale.setScalar(1.62);
    trophyShelfGroup.visible = false;
    trophyShelfGroupRef.current = trophyShelfGroup;
    scene.add(trophyShelfGroup);

    const trophyItemsHolder = new THREE.Group();
    trophyItemsHolderRef.current = trophyItemsHolder;
    trophyShelfGroup.add(trophyItemsHolder);

    const ballGroup = new THREE.Group();
    ballGroup.position.copy(BALL_HOME_REST_POS);
    ballGroup.scale.setScalar(1.55);
    ballGroup.visible = false;
    ballGroupRef.current = ballGroup;
    scene.add(ballGroup);

    const bowlFoodGroup = new THREE.Group();
    bowlFoodGroup.position.set(BOWL_REST_POS.x, BOWL_REST_POS.y + 0.085, BOWL_REST_POS.z);
    bowlFoodGroup.visible = false;
    bowlFoodGroupRef.current = bowlFoodGroup;
    scene.add(bowlFoodGroup);

    const vfxGroup = new THREE.Group();
    vfxGroupRef.current = vfxGroup;
    scene.add(vfxGroup);

    let lastCamW = 0;
    let lastCamH = 0;
    const updateCam = () => {
      const w = Math.max(1, Math.round(container.clientWidth || 360));
      const h = Math.max(1, Math.round(container.clientHeight || 360));
      const sizeChanged = Math.abs(w - lastCamW) >= 1 || Math.abs(h - lastCamH) >= 1;
      if (sizeChanged) {
        lastCamW = w;
        lastCamH = h;
        renderer.setSize(w, h);
      }
      camera.aspect = w / h;
      const isEgg = modeRef.current === 'egg';
      const inRoom = !isEgg && destRef.current === 'home';
      if (isEgg) {
        camera.fov = 35;
        camera.position.set(0, 0.72, 2.38);
        camera.lookAt(0, 0.44, 0);
      } else if (inRoom) {
        camera.fov = 46;
      } else {
        camera.fov = 45;
      }
      camera.updateProjectionMatrix();
      // Render immediately after resize so WebGL backbuffer never flashes white on mobile pinch/orientation changes
      if (sizeChanged) {
        renderer.render(scene, camera);
      }
    };
    updateCam();
    const ro = new ResizeObserver(updateCam);
    ro.observe(container);

    // Keyboard WASD / Arrow Keys in BOTH Grand 3D Home Sanctuary & Explore Open Worlds!
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        if (modeRef.current === 'companion') {
          keysPressedRef.current.add(k);
          exploreTargetRef.current = null;
          clearWorldInteraction();
          onManualMoveRef.current?.();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Smooth 3D Adventure Camera Controls: Drag Orbit (Horizontal) + Pitch Tilt (Vertical) + Wheel/Pinch Zoom + Tap Interact!
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    let dragging = false;
    let moved = false;
    let touchStartedInLeftHalf = false;
    let lastX = 0;
    let lastY = 0;
    const activePointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist = 0;

    const onDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        moved = true;
        touchStartedInLeftHalf = false;
      } else {
        dragging = true;
        moved = false;
        if (e.pointerType === 'touch') {
          const rect = renderer.domElement.getBoundingClientRect();
          const localX = rotatedRef.current ? e.clientY - rect.top : e.clientX - rect.left;
          const localWidth = Math.max(1, rotatedRef.current ? rect.height : rect.width);
          touchStartedInLeftHalf = localX <= localWidth * 0.5;
        } else {
          touchStartedInLeftHalf = false;
        }
        lastX = rotatedRef.current ? e.clientY : e.clientX;
        lastY = rotatedRef.current ? -e.clientX : e.clientY;
      }
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (activePointers.size === 2 && modeRef.current === 'companion') {
        const pts = Array.from(activePointers.values());
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist > 0) {
          const maxD = destRef.current === 'home' ? 13.8 : 11.2;
          targetCamDistRef.current = THREE.MathUtils.clamp(targetCamDistRef.current - (d - lastPinchDist) * 0.02, 3.2, maxD);
        }
        lastPinchDist = d;
        moved = true;
        return;
      }
      if (!dragging) return;
      const cx = rotatedRef.current ? e.clientY : e.clientX;
      const cy = rotatedRef.current ? -e.clientX : e.clientY;
      const dx = cx - lastX;
      const dy = cy - lastY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      lastX = cx;
      lastY = cy;
      // On mobile touch devices, the LEFT half drives the floating movement joystick
      // while the RIGHT half orbits & tilts the 3D camera cleanly!
      if (
        disableTouchOrbitRef.current &&
        e.pointerType === 'touch' &&
        touchStartedInLeftHalf &&
        modeRef.current === 'companion'
      ) {
        return;
      }
      if (modeRef.current === 'companion' && destRef.current !== 'home') {
        targetCamOrbitYawRef.current -= dx * 0.0082;
        targetCamPitchRef.current = THREE.MathUtils.clamp(targetCamPitchRef.current + dy * 0.0046, 0.18, 0.88);
      } else if (modeRef.current === 'companion' && destRef.current === 'home') {
        targetCamOrbitYawRef.current = THREE.MathUtils.clamp(targetCamOrbitYawRef.current - dx * 0.0072, -1.12, 1.12);
        targetCamPitchRef.current = THREE.MathUtils.clamp(targetCamPitchRef.current + dy * 0.0046, 0.20, 0.82);
      } else {
        targetSpinRef.current += dx * 0.012;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (modeRef.current === 'companion') {
        e.preventDefault();
        const maxD = destRef.current === 'home' ? 13.8 : 11.2;
        targetCamDistRef.current = THREE.MathUtils.clamp(targetCamDistRef.current + e.deltaY * 0.0055, 3.2, maxD);
      }
    };
    const onUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = 0;
      if (dragging && !moved) {
        if (modeRef.current === 'companion' && destRef.current !== 'home') {
          const rect = renderer.domElement.getBoundingClientRect();
          if (rotatedRef.current) {
            const u = (e.clientY - rect.top) / Math.max(1, rect.height);
            const v = 1 - (e.clientX - rect.left) / Math.max(1, rect.width);
            ndc.x = u * 2 - 1;
            ndc.y = -(v * 2 - 1);
          } else {
            ndc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
            ndc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
          }
          raycaster.setFromCamera(ndc, camera);

          // 0. Tapped a Rideable 3D Vehicle (Scooter, Wooden Rowboat, Hot-Air Balloon) -> walk up & hop right in!
          const vehRoots = vehiclesRuntimeRef.current.map((v) => v.group);
          if (!ridingVehicleRef.current && vehRoots.length > 0) {
            const vehHits = raycaster.intersectObjects(vehRoots, true);
            if (vehHits.length > 0) {
              let cur: THREE.Object3D | null = vehHits[0].object;
              while (cur && !cur.userData?.vehicleId) cur = cur.parent;
              const veh = vehiclesRuntimeRef.current.find((v) => v.spec.id === cur?.userData?.vehicleId);
              if (veh) {
                clearWorldInteraction();
                const dist = Math.hypot(posRef.current.x - veh.pos.x, posRef.current.z - veh.pos.z);
                if (dist <= veh.spec.interactRadius + 0.85) {
                  boardVehicle(veh);
                } else {
                  pendingVehicleRef.current = veh;
                  const approachPos =
                    veh.spec.kind === 'rowboat' && veh.spec.dismountPos
                      ? new THREE.Vector3(veh.spec.dismountPos[0], 0, veh.spec.dismountPos[1])
                      : new THREE.Vector3(veh.pos.x, 0, veh.pos.z);
                  exploreTargetRef.current = approachPos;
                  if (waypointRingRef.current) {
                    waypointRingRef.current.position.set(approachPos.x, 0.04, approachPos.z);
                    waypointRingRef.current.visible = true;
                  }
                }
                dragging = false;
                try {
                  renderer.domElement.releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                return;
              }
            }
          }

          // 0a2. Tapped a 3D Partner Pavilion -> walk up to its front counter & open its Pet-First Story & Activity Modal!
          const partnerRoots = partnerPlaceRuntimeRef.current.map((p) => p.group);
          if (!ridingVehicleRef.current && partnerRoots.length > 0) {
            const pHits = raycaster.intersectObjects(partnerRoots, true);
            if (pHits.length > 0) {
              let cur: THREE.Object3D | null = pHits[0].object;
              while (cur && !cur.userData?.partnerPlaceId) cur = cur.parent;
              const pp = partnerPlaceRuntimeRef.current.find((p) => p.spec.id === cur?.userData?.partnerPlaceId);
              if (pp) {
                clearWorldInteraction();
                const dist = Math.hypot(posRef.current.x - pp.pos.x, posRef.current.z - pp.pos.z);
                if (dist <= pp.spec.interactRadius + 0.6) {
                  triggerPartnerPlaceInteraction(pp);
                } else {
                  pendingPartnerPlaceRef.current = pp;
                  const front = new THREE.Vector3(0, 0, pp.spec.colliderRadius + 1.15)
                    .applyAxisAngle(new THREE.Vector3(0, 1, 0), pp.yaw)
                    .add(pp.pos);
                  exploreTargetRef.current = front;
                  if (waypointRingRef.current) {
                    waypointRingRef.current.position.set(front.x, 0.04, front.z);
                    waypointRingRef.current.visible = true;
                  }
                }
                dragging = false;
                try {
                  renderer.domElement.releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                return;
              }
            }
          }

          // 0b. Tapped a Social World Prop (Photo Booth, Shared Campfire Ring, Community Noticeboard) -> walk over & interact!
          const socRoots = socialPropsRuntimeRef.current.map((s) => s.group);
          if (!ridingVehicleRef.current && socRoots.length > 0) {
            const socHits = raycaster.intersectObjects(socRoots, true);
            if (socHits.length > 0) {
              let cur: THREE.Object3D | null = socHits[0].object;
              while (cur && !cur.userData?.socialPropId) cur = cur.parent;
              const sp = socialPropsRuntimeRef.current.find((s) => s.spec.id === cur?.userData?.socialPropId);
              if (sp) {
                clearWorldInteraction();
                const dist = Math.hypot(posRef.current.x - sp.pos.x, posRef.current.z - sp.pos.z);
                if (dist <= sp.spec.interactRadius + 0.5) {
                  triggerSocialPropInteraction(sp);
                } else {
                  pendingSocialPropRef.current = sp;
                  const front = new THREE.Vector3(0, 0, 1.8)
                    .applyAxisAngle(new THREE.Vector3(0, 1, 0), sp.yaw)
                    .add(sp.pos);
                  exploreTargetRef.current = front;
                  if (waypointRingRef.current) {
                    waypointRingRef.current.position.set(front.x, 0.04, front.z);
                    waypointRingRef.current.visible = true;
                  }
                }
                dragging = false;
                try {
                  renderer.domElement.releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                return;
              }
            }
          }

          // 1. Tapped a real 3D world item -> walk straight to it & pick it up!
          const activePickups = Array.from(pickupNodesRef.current.values())
            .filter((p) => !p.collected)
            .map((p) => p.group);
          const pickHits = raycaster.intersectObjects(activePickups, true);
          if (pickHits.length > 0) {
            let cur: THREE.Object3D | null = pickHits[0].object;
            while (cur && !cur.userData?.pickupId) cur = cur.parent;
            const entry = cur?.userData?.pickupId ? pickupNodesRef.current.get(cur.userData.pickupId) : undefined;
            if (entry && !entry.collected) {
              clearWorldInteraction();
              const dist = Math.hypot(posRef.current.x - entry.spec.pos[0], posRef.current.z - entry.spec.pos[1]);
              if (dist < 1.35) {
                triggerCollectPickup(entry);
              } else {
                exploreTargetRef.current = new THREE.Vector3(entry.spec.pos[0], 0, entry.spec.pos[1]);
                if (waypointRingRef.current) {
                  waypointRingRef.current.position.set(entry.spec.pos[0], 0.04, entry.spec.pos[1]);
                  waypointRingRef.current.visible = true;
                }
              }
              dragging = false;
              try {
                renderer.domElement.releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              return;
            }
          }

          // 2. Tapped a Coffee/Treat Shop Barista NPC -> walk right up to order a drink!
          const barRoots = baristasRuntimeRef.current.map((b) => b.group);
          const barHits = raycaster.intersectObjects(barRoots, true);
          if (barHits.length > 0) {
            let cur: THREE.Object3D | null = barHits[0].object;
            while (cur && !cur.userData?.baristaId) cur = cur.parent;
            const lm = WORLD_LANDMARKS[destRef.current];
            const shopSpec = lm?.interactables.find((it) => it.baristaId === cur?.userData?.baristaId);
            if (shopSpec) {
              clearWorldInteraction();
              const dist = Math.hypot(posRef.current.x - shopSpec.pos[0], posRef.current.z - shopSpec.pos[1]);
              if (dist <= shopSpec.radius) {
                startLandmarkInteraction(shopSpec);
              } else {
                pendingLandmarkRef.current = shopSpec;
                exploreTargetRef.current = new THREE.Vector3(shopSpec.pos[0], 0, shopSpec.pos[1]);
                if (waypointRingRef.current) {
                  waypointRingRef.current.position.set(shopSpec.pos[0], 0.04, shopSpec.pos[1]);
                  waypointRingRef.current.visible = true;
                }
              }
              dragging = false;
              try {
                renderer.domElement.releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              return;
            }
          }

          // 3. Explicitly clicked a roaming companion -> greet & open player action modal!
          const npcRoots = npcsRuntimeRef.current.map((n) => n.group);
          const npcHits = raycaster.intersectObjects(npcRoots, true);
          if (npcHits.length > 0) {
            let cur: THREE.Object3D | null = npcHits[0].object;
            while (cur && !cur.userData?.npcId) cur = cur.parent;
            const npc = npcsRuntimeRef.current.find((n) => n.spec.id === cur?.userData?.npcId);
            if (npc) {
              clearWorldInteraction();
              triggerGreetNpc(npc, true);
              dragging = false;
              try {
                renderer.domElement.releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              return;
            }
          }

          // 0c. Tapped a Deployed Kit Prop (Camping Tent, Picnic Blanket, Beach Umbrella) -> walk right over & lie/sit!
          if (!ridingVehicleRef.current && deployedKitGroupRef.current && deployedPropsRuntimeRef.current.length > 0) {
            const depHits = raycaster.intersectObject(deployedKitGroupRef.current, true);
            if (depHits.length > 0) {
              let cur: THREE.Object3D | null = depHits[0].object;
              while (cur && !cur.userData?.deployedToolId) cur = cur.parent;
              const dp = deployedPropsRuntimeRef.current.find((d) => d.toolId === cur?.userData?.deployedToolId);
              if (dp) {
                clearWorldInteraction();
                const dist = Math.hypot(posRef.current.x - dp.pos.x, posRef.current.z - dp.pos.z);
                if (dist <= dp.radius + 0.6) {
                  startDeployedPropInteraction(dp);
                } else {
                  pendingDeployedPropRef.current = dp;
                  exploreTargetRef.current = dp.pos.clone();
                  if (waypointRingRef.current) {
                    waypointRingRef.current.position.set(dp.pos.x, 0.04, dp.pos.z);
                    waypointRingRef.current.visible = true;
                  }
                }
                return;
              }
            }
          }

          // 4. Tapped self -> cycle location-aware companion reactions!
          const selfHits = raycaster.intersectObject(holder, true);
          if (selfHits.length > 0) {
            clearWorldInteraction();
            pikuSfx.petHeart();
            spawnVfx('heart', new THREE.Vector3(posRef.current.x, posRef.current.y + 0.92, posRef.current.z), 4);
            wobbleEnergyRef.current = 1.0;
            onTapRef.current?.();
          } else {
            // 5. Tapped an interactive landmark (bench, picnic table, cottage, mushroom, oak, coffee shop, signpost) OR ground!
            const hitPt = new THREE.Vector3();
            const envHits = envGroupRef.current ? raycaster.intersectObject(envGroupRef.current, true) : [];
            const gotPoint =
              envHits.length > 0
                ? (hitPt.copy(envHits[0].point), true)
                : Boolean(raycaster.ray.intersectPlane(groundPlane, hitPt));
            if (gotPoint) {
              clearWorldInteraction();
              const lm = WORLD_LANDMARKS[destRef.current];
              let tappedSpec: WorldInteractableSpec | null = null;
              let bestD = 3.25;
              let bestMeD = Infinity;
              if (lm && envHits.length > 0 && !(envHits[0].object.name || '').toLowerCase().includes('ground')) {
                for (const spec of lm.interactables) {
                  const d = Math.hypot(hitPt.x - spec.pos[0], hitPt.z - spec.pos[1]);
                  const maxSearch = spec.kind === 'seat' ? 3.25 : 2.65;
                  if (d < maxSearch) {
                    const meD = Math.hypot(posRef.current.x - spec.pos[0], posRef.current.z - spec.pos[1]);
                    // When clicking a 2-sided picnic table, prefer the side closest to the companion!
                    const score = d + (spec.kind === 'seat' ? meD * 0.14 : 0);
                    const bestScore = bestD + (tappedSpec?.kind === 'seat' ? bestMeD * 0.14 : 0);
                    if (!tappedSpec || score < bestScore) {
                      bestD = d;
                      bestMeD = meD;
                      tappedSpec = spec;
                    }
                  }
                }
              }
              if (tappedSpec) {
                const distMe = Math.hypot(posRef.current.x - tappedSpec.pos[0], posRef.current.z - tappedSpec.pos[1]);
                if (distMe <= Math.max(tappedSpec.radius, tappedSpec.kind === 'seat' ? 2.85 : tappedSpec.radius)) {
                  startLandmarkInteraction(tappedSpec);
                } else {
                  pendingLandmarkRef.current = tappedSpec;
                  exploreTargetRef.current = new THREE.Vector3(tappedSpec.pos[0], 0, tappedSpec.pos[1]);
                  if (waypointRingRef.current) {
                    waypointRingRef.current.position.set(tappedSpec.pos[0], 0.04, tappedSpec.pos[1]);
                    waypointRingRef.current.visible = true;
                  }
                }
              } else {
                const dist = Math.hypot(hitPt.x, hitPt.z);
                if (dist > EXPLORE_WALK_LIMIT) hitPt.multiplyScalar(EXPLORE_WALK_LIMIT / dist);
                hitPt.y = 0;
                exploreTargetRef.current = hitPt;
                if (waypointRingRef.current) {
                  waypointRingRef.current.position.set(hitPt.x, 0.04, hitPt.z);
                  waypointRingRef.current.visible = true;
                }
              }
            }
          }
        } else if (modeRef.current === 'companion' && destRef.current === 'home') {
          // Exact Home Sanctuary 3D Click-to-Interact!
          // Supports BOTH normal portrait/desktop AND CSS-rotated mobile landscape fullscreen!
          const rect = renderer.domElement.getBoundingClientRect();
          if (rotatedRef.current) {
            const u = (e.clientY - rect.top) / Math.max(1, rect.height);
            const v = 1 - (e.clientX - rect.left) / Math.max(1, rect.width);
            ndc.x = u * 2 - 1;
            ndc.y = -(v * 2 - 1);
          } else {
            ndc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
            ndc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
          }
          raycaster.setFromCamera(ndc, camera);

          const isGuestVisit = Boolean(visitingHostRef.current);

          // 1. Clicked a Framed Photo hanging on the Home Sanctuary wall -> open Photo Memory Viewer (disabled while visiting a friend!)
          const wallHits =
            !isGuestVisit && photoWallGroupRef.current && photoWallGroupRef.current.visible
              ? raycaster.intersectObject(photoWallGroupRef.current, true)
              : [];
          if (wallHits.length > 0) {
            let cur: THREE.Object3D | null = wallHits[0].object;
            while (cur && !cur.userData?.wallPhotoId) cur = cur.parent;
            const foundPic = wallPhotosRef.current.find((p) => p.id === cur?.userData?.wallPhotoId);
            if (foundPic) {
              pikuSfx.sparkle();
              onWallPhotoTapRef.current?.(foundPic);
              return;
            }
          }

          // 1a. Clicked a Friend Host companion standing inside their Home -> joyful mutual wave & greeting!
          if (npcsRuntimeRef.current.length > 0 && npcGroupRef.current && npcGroupRef.current.visible) {
            const hostHits = raycaster.intersectObjects(
              npcsRuntimeRef.current.map((n) => n.group),
              true,
            );
            if (hostHits.length > 0) {
              let cur: THREE.Object3D | null = hostHits[0].object;
              while (cur && !cur.userData?.npcId) cur = cur.parent;
              const hostNpc = npcsRuntimeRef.current.find((n) => n.spec.id === cur?.userData?.npcId);
              if (hostNpc) {
                hostNpc.waveTimer = 2.6;
                hostNpc.cooldown = 8.0;
                pikuSfx.petHeart();
                spawnVfx('heart', new THREE.Vector3(hostNpc.pos.x, 1.05, hostNpc.pos.z), 5);
                spawnVfx('heart', new THREE.Vector3(posRef.current.x, 0.95, posRef.current.z), 4);
                phaseRef.current = 'waving';
                phaseTimerRef.current = 0;
                onNpcRef.current?.(hostNpc.spec);
                return;
              }
            }
          }

          // 1b. Clicked the Companion directly -> warm wave + floating pink hearts!
          const petHits = raycaster.intersectObject(holder, true);
          if (petHits.length > 0) {
            pikuSfx.petHeart();
            spawnVfx('heart', new THREE.Vector3(posRef.current.x, 0.92, posRef.current.z), 5);
            onTapRef.current?.();
          } else {
            // 2. Clicked the Bouncy Ball (when visible) -> playful kick/re-toss!
            const ballHits =
              ballGroupRef.current && ballGroupRef.current.visible
                ? raycaster.intersectObject(ballGroupRef.current, true)
                : [];
            if (ballHits.length > 0) {
              const bs = ballStateRef.current;
              bs.active = true;
              bs.carried = false;
              bs.settleTimer = 0;
              bs.vel.set((Math.random() - 0.5) * 1.9, 2.35, (Math.random() - 0.5) * 1.6);
              bs.squash = 0.24;
              phaseRef.current = 'chase_ball';
              phaseTimerRef.current = 0;
              pikuSfx.ballToss();
              spawnVfx('sparkle', bs.pos.clone().add(new THREE.Vector3(0, 0.14, 0)), 6);
              onHomeObjectTapRef.current?.('ball');
            } else {
              // 3. Clicked the Collectible Trophy Shelf -> walk over, admire & sparkle (disabled while visiting a friend!)
              const shelfHits =
                !isGuestVisit && trophyShelfGroupRef.current && trophyShelfGroupRef.current.visible
                  ? raycaster.intersectObject(trophyShelfGroupRef.current, true)
                  : [];
              if (shelfHits.length > 0) {
                pikuSfx.sparkle();
                homeSpotTargetRef.current.set(3.25, 0, -3.35);
                homeSpotArrivePhaseRef.current = 'celebrating';
                homeSpotArriveVfxRef.current = { kind: 'sparkle', pos: new THREE.Vector3(3.75, 1.05, -4.35), count: 10 };
                homePathKeyRef.current = '';
                phaseRef.current = 'walk_to_spot';
                phaseTimerRef.current = 0;
                onHomeObjectTapRef.current?.('trophy_shelf');
              } else {
                // 4. Clicked the Feeding Bowl -> walk to bowl & snack (disabled while visiting a friend!)
                const bowlHits =
                  !isGuestVisit && bowlRef.current && bowlRef.current.visible
                    ? raycaster.intersectObject(bowlRef.current, true)
                    : [];
                if (bowlHits.length > 0) {
                  pikuSfx.tap();
                  phaseRef.current = 'walk_to_bowl';
                  phaseTimerRef.current = 0;
                  onHomeObjectTapRef.current?.('bowl');
                } else {
                  // 5A. Clicked a Plated Food Dish on the Dining Table! (Checked BEFORE furnGroup so dishes always win click priority!)
                  const foodHits =
                    !isGuestVisit && diningFoodGroupRef.current && diningFoodGroupRef.current.visible
                      ? raycaster.intersectObject(diningFoodGroupRef.current, true)
                      : [];
                  let tappedFoodData: {
                    foodInstanceId?: string;
                    foodItemId?: string;
                    foodName?: string;
                    foodAssetUrl?: string;
                    worldPos?: THREE.Vector3;
                  } | null = null;
                  if (foodHits.length > 0) {
                    let cur: THREE.Object3D | null = foodHits[0].object;
                    while (cur && cur.userData?.homeInteract !== 'dining_food') cur = cur.parent;
                    if (cur?.userData?.homeInteract === 'dining_food') {
                      tappedFoodData = {
                        foodInstanceId: cur.userData.foodInstanceId,
                        foodItemId: cur.userData.foodItemId,
                        foodName: cur.userData.foodName,
                        foodAssetUrl: cur.userData.foodAssetUrl,
                        worldPos: foodHits[0].point.clone(),
                      };
                    }
                  }
                  if (tappedFoodData) {
                    pikuSfx.tap();
                    if (tappedFoodData.foodAssetUrl) {
                      activeFoodAssetUrlRef.current = tappedFoodData.foodAssetUrl;
                    }
                    const fxPos = tappedFoodData.worldPos
                      ? new THREE.Vector3(tappedFoodData.worldPos.x, Math.max(1.18, tappedFoodData.worldPos.y + 0.16), tappedFoodData.worldPos.z)
                      : new THREE.Vector3(3.85, 1.25, 1.45);
                    spawnVfx('sparkle', fxPos, 10);
                    onHomeObjectTapRef.current?.('dining_food', {
                      foodInstanceId: tappedFoodData.foodInstanceId,
                      foodItemId: tappedFoodData.foodItemId,
                      foodName: tappedFoodData.foodName,
                      foodAssetUrl: tappedFoodData.foodAssetUrl,
                    });
                  } else {
                  // 5B. Clicked Placed Furniture, Toys, or Dining Table!
                  // While visiting a friend's home, ONLY playful toys & cozy seating are interactable (no private modals/closet/bookshelf/food)!
                  const furnHits = furnGroupRef.current ? raycaster.intersectObject(furnGroupRef.current, true) : [];
                  let furnKind: HomeInteractKind | null = null;
                  if (furnHits.length > 0) {
                    let cur: THREE.Object3D | null = furnHits[0].object;
                    while (cur && !cur.userData?.homeInteract) cur = cur.parent;
                    if (cur?.userData?.homeInteract) furnKind = cur.userData.homeInteract as HomeInteractKind;
                  }
                  const GUEST_PLAYABLE_FURN = new Set<HomeInteractKind>([
                    'teddy',
                    'bubble_wand',
                    'drum',
                    'cushion',
                    'armchair',
                  ]);
                  if (isGuestVisit && furnKind && !GUEST_PLAYABLE_FURN.has(furnKind)) {
                    furnKind = null;
                  }
                  if (furnKind === 'pedestal') {
                    pikuSfx.sparkle();
                    homeSpotTargetRef.current.set(-3.05, 0, -0.55);
                    homeSpotArrivePhaseRef.current = 'celebrating';
                    homeSpotArriveVfxRef.current = { kind: 'sparkle', pos: new THREE.Vector3(-3.95, 1.35, -0.65), count: 14 };
                    homePathKeyRef.current = '';
                    phaseRef.current = 'walk_to_spot';
                    phaseTimerRef.current = 0;
                    onHomeObjectTapRef.current?.('pedestal');
                  } else if (furnKind === 'lamp') {
                    homeLampOnRef.current = !homeLampOnRef.current;
                    if (homeLampLightRef.current) {
                      homeLampLightRef.current.intensity = homeLampOnRef.current ? 3.6 : 0.0;
                    }
                    pikuSfx.lampToggle(homeLampOnRef.current);
                    if (homeLampOnRef.current) {
                      spawnVfx('sparkle', new THREE.Vector3(-5.9, 1.45, -4.4), 8);
                    }
                    onHomeObjectTapRef.current?.('lamp', { lampOn: homeLampOnRef.current });
                  } else if (furnKind === 'fern') {
                    pikuSfx.tap();
                    spawnVfx('sparkle', new THREE.Vector3(6.05, 0.85, -4.55), 6);
                    onHomeObjectTapRef.current?.('fern');
                  } else if (furnKind === 'cushion') {
                    pikuSfx.tap();
                    homeSpotTargetRef.current.set(-1.85, 0, -2.15);
                    homeSpotArrivePhaseRef.current = 'stretching';
                    homeSpotArriveVfxRef.current = null;
                    homePathKeyRef.current = '';
                    phaseRef.current = 'walk_to_spot';
                    phaseTimerRef.current = 0;
                    onHomeObjectTapRef.current?.('cushion');
                  } else if (furnKind === 'teddy') {
                    pikuSfx.petHeart();
                    homeSpotTargetRef.current.set(-3.15, 0, 1.45);
                    homeSpotArrivePhaseRef.current = 'celebrating';
                    homeSpotArriveVfxRef.current = { kind: 'heart', pos: new THREE.Vector3(-3.35, 0.72, 1.95), count: 7 };
                    homePathKeyRef.current = '';
                    phaseRef.current = 'walk_to_spot';
                    phaseTimerRef.current = 0;
                    onHomeObjectTapRef.current?.('teddy');
                  } else if (furnKind === 'bubble_wand') {
                    pikuSfx.bubblePop();
                    homeSpotTargetRef.current.set(-2.25, 0, 2.35);
                    homeSpotArrivePhaseRef.current = 'celebrating';
                    homeSpotArriveVfxRef.current = { kind: 'bubble', pos: new THREE.Vector3(-2.85, 0.65, 2.65), count: 16 };
                    homePathKeyRef.current = '';
                    phaseRef.current = 'walk_to_spot';
                    phaseTimerRef.current = 0;
                    onHomeObjectTapRef.current?.('bubble_wand');
                  } else if (furnKind === 'drum') {
                    pikuSfx.woodDrum();
                    homeSpotTargetRef.current.set(-3.55, 0, 3.15);
                    homeSpotArrivePhaseRef.current = 'playing_jump';
                    homeSpotArriveVfxRef.current = { kind: 'sparkle', pos: new THREE.Vector3(-4.25, 0.52, 3.45), count: 10 };
                    homePathKeyRef.current = '';
                    phaseRef.current = 'walk_to_spot';
                    phaseTimerRef.current = 0;
                    onHomeObjectTapRef.current?.('drum');
                  } else if (furnKind === 'armchair') {
                    pikuSfx.cloth();
                    phaseRef.current = 'walk_to_armchair';
                    phaseTimerRef.current = 0;
                    onHomeObjectTapRef.current?.('armchair');
                  } else if (furnKind === 'bookshelf') {
                    pikuSfx.bookOpen();
                    homeSpotTargetRef.current.set(0.0, 0, -3.75);
                    homeSpotArrivePhaseRef.current = 'stretching';
                    homeSpotArriveVfxRef.current = { kind: 'sparkle', pos: new THREE.Vector3(0.0, 1.35, -4.65), count: 8 };
                    homePathKeyRef.current = '';
                    phaseRef.current = 'walk_to_spot';
                    phaseTimerRef.current = 0;
                    onHomeObjectTapRef.current?.('bookshelf');
                  } else if (furnKind === 'wardrobe') {
                    pikuSfx.cloth();
                    onHomeObjectTapRef.current?.('wardrobe');
                  } else if (furnKind === 'clock') {
                    pikuSfx.clockTick();
                    spawnVfx('sparkle', new THREE.Vector3(0.0, 2.55, -5.05), 7);
                    onHomeObjectTapRef.current?.('clock');
                  } else if (furnKind === 'hero_prop') {
                    pikuSfx.sparkle();
                    homeSpotTargetRef.current.set(4.15, 0, -2.05);
                    homeSpotArrivePhaseRef.current = 'celebrating';
                    homeSpotArriveVfxRef.current = { kind: 'sparkle', pos: new THREE.Vector3(5.35, 1.15, -2.45), count: 10 };
                    homePathKeyRef.current = '';
                    phaseRef.current = 'walk_to_spot';
                    phaseTimerRef.current = 0;
                    onHomeObjectTapRef.current?.('hero_prop');
                  } else if (furnKind === 'meal_pancake' || furnKind === 'meal_ramen' || furnKind === 'meal_pie' || furnKind === 'dining_table') {
                    pikuSfx.tap();
                    spawnVfx('sparkle', new THREE.Vector3(3.85, 1.25, 1.45), 8);
                    onHomeObjectTapRef.current?.(furnKind);
                  } else {
                    // 6. Clicked Pet Bed -> walk to bed & curl up for a nap (disabled while visiting a friend!)
                    const roomHits =
                      !isGuestVisit && roomGroupRef.current
                        ? raycaster.intersectObject(roomGroupRef.current, true)
                        : [];
                    let hitBed = false;
                    if (roomHits.length > 0) {
                      for (const h of roomHits) {
                        let cur: THREE.Object3D | null = h.object;
                        while (cur && !cur.userData?.homeInteract) cur = cur.parent;
                        if (cur?.userData?.homeInteract === 'bed') {
                          hitBed = true;
                          break;
                        }
                      }
                    }
                    if (hitBed) {
                      pikuSfx.lullaby();
                      phaseRef.current = 'walk_to_bed';
                      phaseTimerRef.current = 0;
                      onHomeObjectTapRef.current?.('bed');
                    } else {
                      // 7. Clicked open floor/rug -> companion strolls smoothly across the grand 14m×11m home!
                      const pt = new THREE.Vector3();
                      if (raycaster.ray.intersectPlane(groundPlane, pt)) {
                        pt.x = THREE.MathUtils.clamp(pt.x, -HOME_X_LIMIT, HOME_X_LIMIT);
                        pt.z = THREE.MathUtils.clamp(pt.z, HOME_Z_MIN, HOME_Z_MAX);
                        pt.y = 0;
                        homeSpotTargetRef.current.copy(pt);
                        homeSpotArrivePhaseRef.current = 'idle_center';
                        homeSpotArriveVfxRef.current = null;
                        homePathKeyRef.current = '';
                        phaseRef.current = 'walk_to_spot';
                        phaseTimerRef.current = 0;
                        pikuSfx.tap();
                        onHomeObjectTapRef.current?.('floor');
                      }
                    }
                  }
                  }
                }
              }
            }
          }
        } else {
          // Egg mode tap -> playful wobble!
          wobbleEnergyRef.current = 1.0;
          pikuSfx.tap();
          onTapRef.current?.();
        }
      }
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    // Block iOS Safari native pinch-zoom / double-tap-zoom inside the 3D canvas so 2-finger zoom
    // stays 100% inside Three.js and never flashes the WebGL canvas white!
    const onCanvasTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 && e.cancelable) {
        e.preventDefault();
      }
    };
    const onSafariGesture = (e: Event) => {
      if (e.cancelable) e.preventDefault();
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointercancel', onUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('touchmove', onCanvasTouchMove, { passive: false });
    renderer.domElement.addEventListener('gesturestart', onSafariGesture, { passive: false } as AddEventListenerOptions);
    renderer.domElement.addEventListener('gesturechange', onSafariGesture, { passive: false } as AddEventListenerOptions);

    const clock = new THREE.Clock();
    const desiredCamPos = new THREE.Vector3();
    const desiredLookAt = new THREE.Vector3();
    let raf = 0;

    const animate = () => {
      if (disposed) return;
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      if (mixerRef.current) {
        mixerRef.current.update(dt);
      }
      if (modeRef.current !== 'egg') {
        updateCharacterBlinkRig(mainBlinkRigRef.current, dt, currentClipRef.current);
      }
      if (hatchPetMixerRef.current) {
        hatchPetMixerRef.current.update(dt);
      }
      updateCharacterBlinkRig(hatchBlinkRigRef.current, dt, 'happy_bounce');

      if (modeRef.current === 'egg') {
        const prog = Math.max(0, Math.min(100, eggProgressRef.current));
        const hSeq = hatchSeqRef.current;

        if (hSeq === 'idle') {
          holder.visible = true;
          if (eggBrokenGroupRef.current) eggBrokenGroupRef.current.visible = false;
          if (eggBurstFlashRef.current) eggBurstFlashRef.current.visible = false;
          if (eggHatchPetGroupRef.current) eggHatchPetGroupRef.current.visible = false;

          if (!dragging) targetSpinRef.current += dt * 0.42;
          userSpinRef.current += (targetSpinRef.current - userSpinRef.current) * 0.12;
          wobbleEnergyRef.current = Math.max(0, wobbleEnergyRef.current - dt * 1.4);

          // Eager periodic wiggle when egg is ready to hatch!
          const readyPulse = prog >= 100 ? Math.max(0, Math.sin(t * 2.4) - 0.62) * 1.35 : 0;
          const w = Math.max(wobbleEnergyRef.current, readyPulse);
          holder.position.set(0, 0.095 + Math.abs(Math.sin(t * 10)) * 0.045 * w, 0);
          holder.rotation.set(
            Math.sin(t * 12) * 0.04 * w,
            userSpinRef.current,
            Math.sin(t * 16) * 0.16 * w,
          );
          holder.scale.set(1, 1, 1);

          // Progressive glowing 3D cracks as Warmth rises (35% -> 70% -> 100%)
          if (eggCrackGroupRef.current) {
            eggCrackGroupRef.current.position.copy(holder.position);
            eggCrackGroupRef.current.rotation.copy(holder.rotation);
            eggCrackGroupRef.current.scale.copy(holder.scale);
            eggCrackGroupRef.current.visible = prog >= 35;
            const { s1, s2, s3 } = eggCrackStagesRef.current;
            if (s1) s1.visible = prog >= 35;
            if (s2) s2.visible = prog >= 70;
            if (s3) s3.visible = prog >= 100;
            const pulse = 1.0 + 0.35 * Math.sin(t * (prog >= 100 ? 6.0 : 3.2));
            eggCrackGroupRef.current.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              if (mesh.isMesh) {
                const mat = mesh.material as THREE.MeshStandardMaterial;
                if (mat && 'emissiveIntensity' in mat) {
                  mat.emissiveIntensity = (prog >= 100 ? 2.4 : 1.3) * pulse;
                }
              }
            });
          }

          if (eggLampLightRef.current) {
            eggLampLightRef.current.intensity = 1.1 + (prog / 100) * 1.45 + 0.18 * Math.sin(t * 3.1) + w * 0.7;
          }

          // Gentle rising golden warmth sparkles around the nest
          if (eggSparklesRef.current) {
            const { points, seeds } = eggSparklesRef.current;
            const posAttr = points.geometry.getAttribute('position') as THREE.BufferAttribute;
            const boost = 1.0 + w * 2.4;
            for (let i = 0; i < seeds.length; i++) {
              const sd = seeds[i];
              const cyc = (sd.yOff + t * sd.speed * 0.45 * boost) % 1.05;
              const ang = sd.ang + t * 0.45;
              const r = sd.rad * (1.0 - cyc * 0.25);
              posAttr.setXYZ(i, Math.cos(ang) * r, 0.16 + cyc * 0.92, Math.sin(ang) * r);
            }
            posAttr.needsUpdate = true;
            const smat = points.material as THREE.PointsMaterial;
            smat.opacity = 0.28 + (prog / 100) * 0.48 + w * 0.32;
            smat.size = 0.036 + (prog / 100) * 0.018;
          }

          if (cameraRef.current) {
            cameraRef.current.position.lerp(new THREE.Vector3(0, 0.72, 2.38), Math.min(1, dt * 4));
            cameraRef.current.lookAt(0, 0.44, 0);
          }
        } else {
          // ============ ANIMATED 3D HATCHING REVEAL SEQUENCE ============
          hatchClockRef.current += dt;
          const ht = hatchClockRef.current;
          const POP_T = 1.45;

          if (ht < POP_T) {
            // Phase 1 (0 -> 1.45s): Rapid excited shake + blazing golden cracks + subtle zoom-in
            const ramp = ht / POP_T;
            holder.visible = true;
            if (eggBrokenGroupRef.current) eggBrokenGroupRef.current.visible = false;
            if (eggHatchPetGroupRef.current) eggHatchPetGroupRef.current.visible = false;

            const shakeFreq = 20 + ramp * 22;
            const shakeAmp = 0.08 + ramp * 0.22;
            const hop = Math.abs(Math.sin(ht * 14)) * (0.04 + ramp * 0.08);
            const squash = 1.0 + Math.sin(ht * 24) * 0.045 * ramp;
            holder.position.set(Math.sin(ht * 40) * 0.016 * ramp, 0.095 + hop, 0);
            holder.rotation.set(
              Math.cos(ht * 28) * 0.06 * ramp,
              userSpinRef.current + ramp * 0.5,
              Math.sin(ht * shakeFreq) * shakeAmp,
            );
            holder.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));

            if (eggCrackGroupRef.current) {
              eggCrackGroupRef.current.position.copy(holder.position);
              eggCrackGroupRef.current.rotation.copy(holder.rotation);
              eggCrackGroupRef.current.scale.copy(holder.scale);
              eggCrackGroupRef.current.visible = true;
              const { s1, s2, s3 } = eggCrackStagesRef.current;
              if (s1) s1.visible = true;
              if (s2) s2.visible = true;
              if (s3) s3.visible = true;
              eggCrackGroupRef.current.traverse((obj) => {
                const mesh = obj as THREE.Mesh;
                if (mesh.isMesh) {
                  const mat = mesh.material as THREE.MeshStandardMaterial;
                  if (mat && 'emissiveIntensity' in mat) {
                    mat.emissiveIntensity = 2.5 + ramp * 6.5;
                  }
                }
              });
            }

            if (eggLampLightRef.current) {
              eggLampLightRef.current.intensity = 2.4 + ramp * 3.8;
            }
            if (eggBurstFlashRef.current) {
              eggBurstFlashRef.current.visible = ramp > 0.72;
              const pre = Math.max(0, (ramp - 0.72) / 0.28);
              eggBurstFlashRef.current.scale.setScalar(0.18 + pre * 0.45);
              (eggBurstFlashRef.current.material as THREE.MeshBasicMaterial).opacity = pre * 0.65;
            }
            if (eggSparklesRef.current) {
              const { points, seeds } = eggSparklesRef.current;
              const posAttr = points.geometry.getAttribute('position') as THREE.BufferAttribute;
              for (let i = 0; i < seeds.length; i++) {
                const sd = seeds[i];
                const ang = sd.ang + ht * (2.5 + ramp * 4.5);
                const r = sd.rad * (1.0 - ramp * 0.35);
                const cyc = (sd.yOff + ht * 1.4) % 1.0;
                posAttr.setXYZ(i, Math.cos(ang) * r, 0.18 + cyc * 0.85, Math.sin(ang) * r);
              }
              posAttr.needsUpdate = true;
              (points.material as THREE.PointsMaterial).opacity = 0.85;
              (points.material as THREE.PointsMaterial).size = 0.056;
            }
            if (cameraRef.current) {
              cameraRef.current.position.lerp(new THREE.Vector3(0, 0.70, 2.02), Math.min(1, dt * 3.2));
              cameraRef.current.lookAt(0, 0.44, 0);
            }
          } else {
            // Phase 2 & 3 (1.45s+): Shell Pop + Flying Shards + Radiant Flash + Baby Companion Reveal!
            const bt = ht - POP_T;
            holder.visible = false;
            if (eggCrackGroupRef.current) eggCrackGroupRef.current.visible = false;
            if (eggBrokenGroupRef.current) {
              eggBrokenGroupRef.current.visible = true;
              const parts = eggBrokenPartsRef.current;
              if (parts.shellBottom) parts.shellBottom.visible = true;
              if (parts.shellTop && parts.shellTopInitPos) {
                if (bt < 1.35) {
                  parts.shellTop.visible = true;
                  parts.shellTop.position.set(
                    parts.shellTopInitPos.x + bt * 0.28,
                    parts.shellTopInitPos.y + bt * 2.15 - 1.35 * bt * bt,
                    parts.shellTopInitPos.z - bt * 0.88,
                  );
                  parts.shellTop.rotation.set(-bt * 2.8, bt * 1.5, bt * 2.2);
                  const sFade = bt > 0.85 ? Math.max(0.01, 1 - (bt - 0.85) / 0.5) : 1;
                  parts.shellTop.scale.setScalar(sFade);
                } else {
                  parts.shellTop.visible = false;
                }
              }
              for (const sh of parts.shards) {
                if (bt < 1.45) {
                  sh.obj.visible = true;
                  sh.obj.position.set(
                    sh.initPos.x + sh.vel.x * bt,
                    sh.initPos.y + sh.vel.y * bt - 1.85 * bt * bt,
                    sh.initPos.z + sh.vel.z * bt,
                  );
                  sh.obj.rotation.set(
                    sh.initRot.x + sh.spin.x * bt,
                    sh.initRot.y + sh.spin.y * bt,
                    sh.initRot.z + sh.spin.z * bt,
                  );
                  const sFade = bt > 0.9 ? Math.max(0.01, 1 - (bt - 0.9) / 0.55) : 1;
                  sh.obj.scale.setScalar(sFade);
                } else {
                  sh.obj.visible = false;
                }
              }
            }

            // Radiant golden burst sphere expands & fades smoothly
            if (eggBurstFlashRef.current) {
              const flashAlpha = Math.max(0, 1 - bt / 0.78);
              eggBurstFlashRef.current.visible = flashAlpha > 0.01;
              eggBurstFlashRef.current.scale.setScalar(0.55 + bt * 2.6);
              (eggBurstFlashRef.current.material as THREE.MeshBasicMaterial).opacity = flashAlpha * 0.92;
            }

            // Celebratory golden star fountain
            if (eggSparklesRef.current) {
              const { points, seeds } = eggSparklesRef.current;
              const posAttr = points.geometry.getAttribute('position') as THREE.BufferAttribute;
              if (bt < 2.2) {
                for (let i = 0; i < seeds.length; i++) {
                  const sd = seeds[i];
                  posAttr.setXYZ(
                    i,
                    sd.burstVel.x * bt,
                    Math.max(0.08, 0.44 + sd.burstVel.y * bt - 0.55 * bt * bt),
                    sd.burstVel.z * bt,
                  );
                }
                (points.material as THREE.PointsMaterial).opacity = Math.max(0.18, 1.0 - bt / 2.4);
                (points.material as THREE.PointsMaterial).size = 0.068;
              } else {
                // Soft triumphant aura motes floating around the hatched pet
                for (let i = 0; i < seeds.length; i++) {
                  const sd = seeds[i];
                  const cyc = (sd.yOff + t * 0.25) % 1.1;
                  const ang = sd.ang + t * 0.55;
                  posAttr.setXYZ(i, Math.cos(ang) * (sd.rad + 0.16), 0.16 + cyc * 1.05, Math.sin(ang) * (sd.rad + 0.16));
                }
                (points.material as THREE.PointsMaterial).opacity = 0.62;
                (points.material as THREE.PointsMaterial).size = 0.044;
              }
              posAttr.needsUpdate = true;
            }

            // Baby companion pops joyfully out of ShellBottom inside the cozy nest!
            if (eggHatchPetGroupRef.current && bt >= 0.12) {
              const pt = bt - 0.12;
              eggHatchPetGroupRef.current.visible = true;
              const growT = Math.min(1, pt / 0.62);
              // Elastic pop-out curve (overshoots 1.09 then settles to 1.0)
              const elastic =
                growT < 1
                  ? 1 - Math.pow(2, -10 * growT) * Math.cos((growT * 10 - 0.75) * ((2 * Math.PI) / 3))
                  : 1.0;
              eggHatchPetGroupRef.current.scale.setScalar(Math.max(0.05, elastic));
              eggHatchPetGroupRef.current.position.set(0, 0.14 + Math.min(1, pt / 0.45) * 0.06, 0);
              if (!dragging) targetSpinRef.current = Math.sin(pt * 0.9) * 0.22;
              userSpinRef.current += (targetSpinRef.current - userSpinRef.current) * 0.1;
              eggHatchPetGroupRef.current.rotation.set(0, userSpinRef.current, 0);

              // Play joyful bounce then friendly wave!
              const acts = hatchPetActionsRef.current;
              const wantClip: AnimationClipName = pt < 1.35 ? 'happy_bounce' : 'wave';
              if (hatchPetClipStartedRef.current !== wantClip && acts[wantClip]) {
                const prevAct = acts[hatchPetClipStartedRef.current as AnimationClipName];
                if (prevAct) prevAct.fadeOut(0.22);
                acts[wantClip]!.reset().fadeIn(0.22).play();
                hatchPetClipStartedRef.current = wantClip;
              }
            }

            if (eggLampLightRef.current) {
              eggLampLightRef.current.intensity = 2.0 + Math.max(0, 3.2 - bt * 2.0);
            }
            if (cameraRef.current) {
              cameraRef.current.position.lerp(new THREE.Vector3(0, 0.78, 2.48), Math.min(1, dt * 2.6));
              cameraRef.current.lookAt(0, 0.56, 0);
            }

            if (bt >= 1.1 && !hatchCompleteFiredRef.current) {
              hatchCompleteFiredRef.current = true;
              onHatchRevealRef.current?.();
            }
          }
        }
      } else if (destRef.current === 'home') {
        // ============ GRAND 14m×11m WALKABLE 3D HOME SANCTUARY / GARDEN YARD ENGINE ============
        const isYardNow = homeZoneRef.current === 'yard';
        const baseY = isYardNow ? 0.015 : getHomeFloorY(posRef.current.x, posRef.current.z);
        const walkSpeed = 2.15;
        const phase = phaseRef.current;
        phaseTimerRef.current += dt;

        let desiredY = baseY;
        const desiredScale = new THREE.Vector3(1, 1, 1);
        let desiredBowlLift = 0;

        // Manual Joystick + WASD/Arrow free-roaming inside Home Sanctuary or Garden Yard!
        const hKeys = keysPressedRef.current;
        let hInX = dpadRef.current.x;
        let hInZ = dpadRef.current.y;
        if (hKeys.has('w') || hKeys.has('arrowup')) hInZ -= 1;
        if (hKeys.has('s') || hKeys.has('arrowdown')) hInZ += 1;
        if (hKeys.has('a') || hKeys.has('arrowleft')) hInX -= 1;
        if (hKeys.has('d') || hKeys.has('arrowright')) hInX += 1;
        const hasHomeManual = Math.abs(hInX) > 0.05 || Math.abs(hInZ) > 0.05;

        const walkToward = (
          target: THREE.Vector3,
          arrivePhase: ChoreoPhase,
          arriveClip: AnimationClipName,
          exemptTag?: string,
        ) => {
          switchClip('walk', 0.16);
          const dxEnd = target.x - posRef.current.x;
          const dzEnd = target.z - posRef.current.z;
          const distEnd = Math.hypot(dxEnd, dzEnd);
          if (distEnd < 0.24) {
            posRef.current.x = target.x;
            posRef.current.z = target.z;
            homePathQueueRef.current = [];
            homePathKeyRef.current = '';
            phaseRef.current = arrivePhase;
            phaseTimerRef.current = 0;
            switchClip(arriveClip, 0.22);
            return;
          }
          // Compute BFS shortest path around ALL furniture/garden colliders & pond water once per target!
          const pKey = `${isYardNow ? 'y' : 'r'}:${arrivePhase}:${target.x.toFixed(2)},${target.z.toFixed(2)}:${exemptTag ?? ''}`;
          if (homePathKeyRef.current !== pKey || homePathQueueRef.current.length === 0) {
            homePathKeyRef.current = pKey;
            homePathQueueRef.current = computeHomePath(posRef.current, target, exemptTag, isYardNow, activeHomeTagsRef.current);
          }
          // Advance through intermediate collision-free waypoints smoothly
          while (homePathQueueRef.current.length > 1) {
            const wp = homePathQueueRef.current[0];
            if (Math.hypot(wp.x - posRef.current.x, wp.z - posRef.current.z) < 0.28) {
              homePathQueueRef.current.shift();
            } else {
              break;
            }
          }
          const wp = homePathQueueRef.current[0] ?? target;
          const dx = wp.x - posRef.current.x;
          const dz = wp.z - posRef.current.z;
          const dist = Math.hypot(dx, dz) || 1;
          const beforeX = posRef.current.x;
          const beforeZ = posRef.current.z;
          const step = Math.min(dist, walkSpeed * dt);
          posRef.current.x += (dx / dist) * step;
          posRef.current.z += (dz / dist) * step;
          const allowExempt = exemptTag && distEnd < 1.35 ? exemptTag : undefined;
          resolveHomeCollisions(posRef.current, 0.34, allowExempt, isYardNow, activeHomeTagsRef.current);
          const moveYaw = Math.atan2(posRef.current.x - beforeX || dx, posRef.current.z - beforeZ || dz);
          yawRef.current += shortestAngleDelta(yawRef.current, moveYaw) * Math.min(1, dt * 10);
          stepVfxTimerRef.current += dt;
          if (stepVfxTimerRef.current >= 0.34) {
            stepVfxTimerRef.current = 0;
            const onRug = !isYardNow && Math.hypot(posRef.current.x, posRef.current.z - 0.15) < 2.25;
            pikuSfx.footstep(isYardNow ? 'grass' : getSurfaceForDestination('home', false, onRug), false);
          }
          if (actionsRef.current.walk) actionsRef.current.walk.timeScale = 1.35;
          desiredY = (isYardNow ? 0.015 : getHomeFloorY(posRef.current.x, posRef.current.z)) + 0.026;
        };

        if (hasHomeManual) {
          phaseRef.current = 'idle_center';
          if (ballStateRef.current.carried) {
            ballStateRef.current.carried = false;
            const faceNow = yawRef.current;
            const dropY = getHomeFloorY(posRef.current.x, posRef.current.z) + ballRadiusRef.current;
            ballStateRef.current.pos.set(
              posRef.current.x + Math.sin(faceNow) * 0.85,
              dropY + 0.08,
              posRef.current.z + Math.cos(faceNow) * 0.85,
            );
            ballStateRef.current.vel.set(Math.sin(faceNow) * 1.05, 0.85, Math.cos(faceNow) * 1.05);
            ballStateRef.current.settleTimer = 3.5;
          }
          const orb = camOrbitYawRef.current;
          const fwdX = -Math.sin(orb);
          const fwdZ = -Math.cos(orb);
          const rightX = Math.cos(orb);
          const rightZ = -Math.sin(orb);
          const vx = rightX * hInX - fwdX * hInZ;
          const vz = rightZ * hInX - fwdZ * hInZ;
          const len = Math.hypot(vx, vz) || 1;
          const mag = THREE.MathUtils.clamp(Math.hypot(hInX, hInZ), 0.25, 1.0);
          const spd = 2.45 * mag;
          posRef.current.x += (vx / len) * spd * dt;
          posRef.current.z += (vz / len) * spd * dt;
          resolveHomeCollisions(posRef.current, 0.36, undefined, isYardNow, activeHomeTagsRef.current);
          const moveYaw = Math.atan2(vx, vz);
          const turnDelta = shortestAngleDelta(yawRef.current, moveYaw);
          yawRef.current += turnDelta * Math.min(1, dt * 10.5);
          const sprinting = mag >= 0.80 && Boolean(actionsRef.current.run);
          switchClip(sprinting ? 'run' : 'walk', 0.16);
          if (sprinting && actionsRef.current.run) actionsRef.current.run.timeScale = 1.15;
          else if (actionsRef.current.walk) actionsRef.current.walk.timeScale = 1.35;
          leanPitchRef.current += (0.04 * mag - leanPitchRef.current) * Math.min(1, dt * 10);
          leanRollRef.current += (THREE.MathUtils.clamp(-turnDelta * 0.15, -0.1, 0.1) - leanRollRef.current) * Math.min(1, dt * 10);
          stepVfxTimerRef.current += dt;
          if (stepVfxTimerRef.current >= (sprinting ? 0.22 : 0.34)) {
            stepVfxTimerRef.current = 0;
            const onRug = !isYardNow && Math.hypot(posRef.current.x, posRef.current.z - 0.15) < 2.25;
            pikuSfx.footstep(isYardNow ? 'grass' : getSurfaceForDestination('home', false, onRug), sprinting);
            spawnVfx('dust', new THREE.Vector3(posRef.current.x, (isYardNow ? 0.015 : getHomeFloorY(posRef.current.x, posRef.current.z)) + 0.03, posRef.current.z), 1);
          }
          desiredY = (isYardNow ? 0.015 : getHomeFloorY(posRef.current.x, posRef.current.z)) + (sprinting ? 0.04 : 0.026);
        } else if (phase === 'walk_to_bed') {
          walkToward(BED_POS, 'sleeping_in_bed', 'sleep', 'bed');
        } else if (phase === 'sleeping_in_bed') {
          switchClip('sleep', 0.25);
          yawRef.current += shortestAngleDelta(yawRef.current, 0.52) * Math.min(1, dt * 5);
          desiredY = 0.18;
          sleepVfxTimerRef.current += dt;
          if (sleepVfxTimerRef.current >= 0.95) {
            sleepVfxTimerRef.current = 0;
            spawnVfx('zzz', new THREE.Vector3(posRef.current.x + 0.08, 0.78, posRef.current.z + 0.04), 1);
            spawnVfx('sparkle', new THREE.Vector3(posRef.current.x - 0.16, 0.65, posRef.current.z + 0.12), 1);
          }
        } else if (phase === 'walk_to_armchair') {
          walkToward(ARMCHAIR_SEAT_POS, 'sitting_armchair', 'sit', 'armchair');
        } else if (phase === 'sitting_armchair') {
          switchClip(actionsRef.current.sit ? 'sit' : 'idle', 0.22);
          yawRef.current += shortestAngleDelta(yawRef.current, -0.55) * Math.min(1, dt * 6);
          desiredY = 0.44;
        } else if (phase === 'walk_to_spot') {
          const nextPhase = homeSpotArrivePhaseRef.current;
          const arriveClip: AnimationClipName =
            nextPhase === 'celebrating'
              ? (actionsRef.current.celebrate ? 'celebrate' : 'happy_bounce')
              : nextPhase === 'playing_jump'
                ? 'happy_bounce'
                : nextPhase === 'stretching'
                  ? (actionsRef.current.stretch ? 'stretch' : 'idle')
                  : 'idle';
          const prevPhase = phaseRef.current;
          walkToward(homeSpotTargetRef.current, nextPhase, arriveClip);
          if (phaseRef.current !== prevPhase && homeSpotArriveVfxRef.current) {
            const vfx = homeSpotArriveVfxRef.current;
            spawnVfx(vfx.kind, vfx.pos, vfx.count);
            homeSpotArriveVfxRef.current = null;
            homeSpotArrivePhaseRef.current = 'idle_center';
          }
        } else if (phase === 'walk_to_bowl') {
          const eatTarget =
            activeFoodAssetUrlRef.current && activeHomeTagsRef.current.has('dining_table')
              ? DINING_EAT_POS
              : BOWL_STAND_POS;
          walkToward(eatTarget, 'eating_bowl', 'eat');
        } else if (phase === 'eating_bowl') {
          switchClip('eat', 0.2);
          const eatingAtTable = Boolean(activeFoodAssetUrlRef.current && activeHomeTagsRef.current.has('dining_table'));
          const eatLookYaw = eatingAtTable
            ? Math.atan2(3.85 - posRef.current.x, 1.45 - posRef.current.z)
            : 0.56;
          yawRef.current += shortestAngleDelta(yawRef.current, eatLookYaw) * Math.min(1, dt * 6);
          // Gentle, natural nibbling cadence while eating
          stepVfxTimerRef.current += dt;
          if (stepVfxTimerRef.current >= 1.45) {
            stepVfxTimerRef.current = 0;
            pikuSfx.snack();
            if (eatingAtTable) {
              spawnVfx('heart', new THREE.Vector3(posRef.current.x, 1.05, posRef.current.z), 2);
            }
          }
          // ONLY lift the Berry Feed Bowl when eating default berries (activeFoodAssetUrl === null)!
          // When eating a specific meal (Pancakes, Ramen, Berry Pie, Cupcake, etc.), carry ONLY that meal!
          desiredBowlLift = activeFoodAssetUrlRef.current ? 0 : 1;
          if (phaseTimerRef.current > 7.5) {
            nextAfterCenterRef.current = 'idle_center';
            phaseRef.current = 'walk_to_center';
            phaseTimerRef.current = 0;
          }
        } else if (phase === 'walk_to_center') {
          const targetPhase = nextAfterCenterRef.current;
          const arriveClip: AnimationClipName =
            targetPhase === 'playing_jump'
              ? 'happy_bounce'
              : targetPhase === 'waving'
                ? 'wave'
                : targetPhase === 'walking_loop'
                  ? 'walk'
                  : targetPhase === 'running_loop'
                    ? 'run'
                    : targetPhase === 'hopping'
                      ? 'hop'
                      : targetPhase === 'stretching'
                        ? 'stretch'
                        : targetPhase === 'celebrating'
                          ? 'celebrate'
                          : targetPhase === 'surprised_react'
                            ? 'surprised'
                            : 'idle';
          walkToward(CENTER_POS, targetPhase, arriveClip);
        } else if (phase === 'playing_jump') {
          switchClip('happy_bounce', 0.16);
          yawRef.current += shortestAngleDelta(yawRef.current, 0.42) * Math.min(1, dt * 6);
          jumpClockRef.current += dt;
          const raw = Math.sin(jumpClockRef.current * Math.PI * 2.5);
          if (raw > 0) {
            desiredY = baseY + Math.pow(raw, 0.78) * 0.32;
            desiredScale.set(1 - 0.04 * raw, 1 + 0.075 * raw, 1 - 0.04 * raw);
          } else {
            const sq = Math.abs(raw);
            desiredY = baseY;
            desiredScale.set(1 + 0.06 * sq, 1 - 0.08 * sq, 1 + 0.06 * sq);
          }
          if (phaseTimerRef.current > 2.6) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.28);
          }
        } else if (phase === 'waving') {
          switchClip('wave', 0.18);
          yawRef.current += shortestAngleDelta(yawRef.current, 0.42) * Math.min(1, dt * 6);
          if (phaseTimerRef.current > 2.8) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.28);
          }
        } else if (phase === 'walking_loop') {
          switchClip('walk', 0.18);
          yawRef.current += shortestAngleDelta(yawRef.current, 0.42) * Math.min(1, dt * 6);
          if (actionsRef.current.walk) actionsRef.current.walk.timeScale = 1.25;
          desiredY = baseY;
        } else if (phase === 'running_loop') {
          const useRun = Boolean(actionsRef.current.run);
          switchClip(useRun ? 'run' : 'walk', 0.16);
          yawRef.current += shortestAngleDelta(yawRef.current, 0.42) * Math.min(1, dt * 6);
          if (useRun && actionsRef.current.run) actionsRef.current.run.timeScale = 1.15;
          else if (actionsRef.current.walk) actionsRef.current.walk.timeScale = 1.65;
          desiredY = baseY;
        } else if (phase === 'hopping') {
          switchClip(actionsRef.current.hop ? 'hop' : 'happy_bounce', 0.14);
          yawRef.current += shortestAngleDelta(yawRef.current, 0.42) * Math.min(1, dt * 6);
          // True vertical parabolic jump: crouch anticipation -> +0.42m airborne arc -> cushioned squash landing!
          const cycle = (phaseTimerRef.current % 0.92) / 0.92;
          if (cycle < 0.16) {
            const c = Math.sin((cycle / 0.16) * Math.PI);
            desiredY = baseY;
            desiredScale.set(1 + 0.08 * c, 1 - 0.11 * c, 1 + 0.08 * c);
          } else if (cycle < 0.80) {
            const a = (cycle - 0.16) / 0.64;
            const arc = 4 * a * (1 - a); // true parabolic gravity arc 0 -> 1 -> 0
            desiredY = baseY + arc * 0.42;
            const stretch = Math.sin(a * Math.PI);
            desiredScale.set(1 - 0.055 * stretch, 1 + 0.095 * stretch, 1 - 0.055 * stretch);
          } else {
            const l = Math.sin(((cycle - 0.80) / 0.20) * Math.PI);
            desiredY = baseY;
            desiredScale.set(1 + 0.09 * l, 1 - 0.12 * l, 1 + 0.09 * l);
          }
          if (phaseTimerRef.current > 1.88) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.26);
          }
        } else if (phase === 'stretching') {
          switchClip(actionsRef.current.stretch ? 'stretch' : 'idle', 0.20);
          yawRef.current += shortestAngleDelta(yawRef.current, 0.42) * Math.min(1, dt * 6);
          if (phaseTimerRef.current > 2.2) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.28);
          }
        } else if (phase === 'celebrating') {
          switchClip(actionsRef.current.celebrate ? 'celebrate' : 'happy_bounce', 0.16);
          yawRef.current += shortestAngleDelta(yawRef.current, 0.42) * Math.min(1, dt * 6);
          if (phaseTimerRef.current > 2.8) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.26);
          }
        } else if (phase === 'surprised_react') {
          switchClip(actionsRef.current.surprised ? 'surprised' : 'wave', 0.12);
          yawRef.current += shortestAngleDelta(yawRef.current, 0.42) * Math.min(1, dt * 8);
          if (phaseTimerRef.current > 1.4) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.24);
          }
        } else if (phase === 'rolling') {
          switchClip(actionsRef.current.roll ? 'roll' : 'happy_bounce', 0.14);
          if (phaseTimerRef.current > 1.65) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.25);
          }
        } else if (phase === 'shaking') {
          switchClip(actionsRef.current.shake ? 'shake' : 'wave', 0.14);
          if (phaseTimerRef.current > 1.55) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.25);
          }
        } else if (phase === 'digging') {
          switchClip(actionsRef.current.dig ? 'dig' : 'eat', 0.16);
          stepVfxTimerRef.current += dt;
          if (stepVfxTimerRef.current >= 0.22) {
            stepVfxTimerRef.current = 0;
            spawnVfx('dust', new THREE.Vector3(posRef.current.x, 0.06, posRef.current.z + 0.18), 1);
          }
          if (phaseTimerRef.current > 2.2) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.25);
          }
        } else if (phase === 'swimming') {
          switchClip(actionsRef.current.swim ? 'swim' : 'walk', 0.16);
          desiredY = baseY + 0.08 + Math.sin(t * 5.0) * 0.03;
          if (phaseTimerRef.current > 2.4) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.25);
          }
        } else if (phase === 'gliding') {
          switchClip(actionsRef.current.glide ? 'glide' : 'happy_bounce', 0.18);
          desiredY = baseY + 0.24 + Math.sin(t * 3.8) * 0.055;
          if (phaseTimerRef.current > 2.8) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.28);
          }
        } else if (phase === 'sad_react') {
          switchClip(actionsRef.current.sad ? 'sad' : 'idle', 0.22);
          if (phaseTimerRef.current > 2.8) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.28);
          }
        } else if (phase === 'shy_react') {
          switchClip(actionsRef.current.shy ? 'shy' : 'wave', 0.18);
          if (phaseTimerRef.current > 2.4) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.26);
          }
        } else if (phase === 'angry_react') {
          switchClip(actionsRef.current.angry ? 'angry' : 'wave', 0.14);
          if (phaseTimerRef.current > 1.8) {
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
            switchClip('idle', 0.26);
          }
        } else if (phase === 'chase_ball') {
          // Smooth, playful acceleration + fixed Sprint clip + obstacle-aware chase!
          const bs = ballStateRef.current;
          const useRunClip = Boolean(actionsRef.current.run) && homeMoveSpeedRef.current > 1.05;
          switchClip(useRunClip ? 'run' : 'walk', 0.16);
          const dx = bs.pos.x - posRef.current.x;
          const dz = bs.pos.z - posRef.current.z;
          const dist = Math.hypot(dx, dz);
          const targetSpd = dist < 0.55 ? Math.max(0.55, dist * 2.4) : 2.15;
          homeMoveSpeedRef.current += (targetSpd - homeMoveSpeedRef.current) * Math.min(1, dt * 7.5);

          if (phaseTimerRef.current > 6.0) {
            bs.carried = false;
            bs.settleTimer = 2.0;
            phaseRef.current = 'idle_center';
            phaseTimerRef.current = 0;
          } else if (dist < 0.45 && bs.pos.y < 0.36) {
            homeMoveSpeedRef.current = 0;
            phaseRef.current = 'catch_ball';
            phaseTimerRef.current = 0;
            switchClip('happy_bounce', 0.14);
            pikuSfx.sparkle();
            spawnVfx('sparkle', bs.pos.clone().add(new THREE.Vector3(0, 0.18, 0)), 6);
          } else {
            const beforeX = posRef.current.x;
            const beforeZ = posRef.current.z;
            const step = Math.min(dist, homeMoveSpeedRef.current * dt);
            if (dist > 1e-4) {
              posRef.current.x += (dx / dist) * step;
              posRef.current.z += (dz / dist) * step;
              if (resolveHomeCollisions(posRef.current, 0.36, undefined, isYardNow, activeHomeTagsRef.current)) {
                const sideX = (-dz / dist) * steerBiasRef.current;
                const sideZ = (dx / dist) * steerBiasRef.current;
                posRef.current.x += sideX * homeMoveSpeedRef.current * dt * 0.9;
                posRef.current.z += sideZ * homeMoveSpeedRef.current * dt * 0.9;
                resolveHomeCollisions(posRef.current, 0.36, undefined, isYardNow, activeHomeTagsRef.current);
                if (Math.hypot(posRef.current.x - beforeX, posRef.current.z - beforeZ) < 0.005) {
                  steerBiasRef.current = -steerBiasRef.current;
                }
              }
              const moveYaw = Math.atan2(posRef.current.x - beforeX || dx, posRef.current.z - beforeZ || dz);
              const yawDelta = shortestAngleDelta(yawRef.current, moveYaw);
              yawRef.current += yawDelta * Math.min(1, dt * 10);
              leanRollRef.current += (THREE.MathUtils.clamp(-yawDelta * 0.24, -0.12, 0.12) - leanRollRef.current) * Math.min(1, dt * 10);
              leanPitchRef.current += (0.04 - leanPitchRef.current) * Math.min(1, dt * 9);
            }
            if (actionsRef.current.walk) actionsRef.current.walk.timeScale = 1.15 + homeMoveSpeedRef.current * 0.25;
            desiredY = baseY;
            stepVfxTimerRef.current += dt;
            if (stepVfxTimerRef.current >= 0.24) {
              stepVfxTimerRef.current = 0;
              spawnVfx('dust', new THREE.Vector3(posRef.current.x, 0.05, posRef.current.z), 1);
            }
          }
        } else if (phase === 'catch_ball') {
          // Cute smooth scoop-and-pounce pickup cleanly in front of paws (ZERO belly clipping!)
          const bs = ballStateRef.current;
          const u = Math.min(1, phaseTimerRef.current / 0.42);
          const stoop = u < 0.45 ? Math.sin((u / 0.45) * Math.PI) : 0;
          const hop = u >= 0.45 ? Math.sin(((u - 0.45) / 0.55) * Math.PI) : 0;
          desiredY = baseY + hop * 0.14;
          desiredScale.set(1 + stoop * 0.07 - hop * 0.04, 1 - stoop * 0.09 + hop * 0.06, 1 + stoop * 0.07 - hop * 0.04);
          leanPitchRef.current += ((stoop * 0.16 - hop * 0.06) - leanPitchRef.current) * Math.min(1, dt * 14);
          leanRollRef.current *= 0.85;
          const face = yawRef.current;
          const pawTarget = new THREE.Vector3(
            posRef.current.x + Math.sin(face) * 0.82,
            Math.max(desiredY + 0.34, getHomeFloorY(posRef.current.x, posRef.current.z) + ballRadiusRef.current) + hop * 0.06,
            posRef.current.z + Math.cos(face) * 0.82,
          );
          bs.pos.lerp(pawTarget, Math.min(1, dt * 14));
          bs.vel.set(0, 0, 0);
          bs.carried = u >= 0.45;
          if (u >= 1) {
            bs.carried = true;
            homeMoveSpeedRef.current = 0.35;
            phaseRef.current = 'return_ball';
            phaseTimerRef.current = 0;
          }
        } else if (phase === 'return_ball') {
          // Joyful trot back to center around furniture, then gently roll the ball well in front of the pet!
          const bs = ballStateRef.current;
          switchClip('walk', 0.16);
          const dx = CENTER_POS.x - posRef.current.x;
          const dz = CENTER_POS.z - posRef.current.z;
          const dist = Math.hypot(dx, dz);
          const targetSpd = dist < 0.4 ? Math.max(0.45, dist * 2.2) : 1.55;
          homeMoveSpeedRef.current += (targetSpd - homeMoveSpeedRef.current) * Math.min(1, dt * 7);

          if (dist < 0.18 || phaseTimerRef.current > 6.0) {
            homeMoveSpeedRef.current = 0;
            bs.carried = false;
            const face = yawRef.current;
            const dropX = posRef.current.x + Math.sin(face) * 0.88;
            const dropZ = posRef.current.z + Math.cos(face) * 0.88;
            bs.pos.set(dropX, getHomeFloorY(dropX, dropZ) + ballRadiusRef.current + 0.08, dropZ);
            bs.vel.set(Math.sin(face) * 0.95, 1.15, Math.cos(face) * 0.95);
            bs.squash = 0.16;
            bs.settleTimer = 4.2;
            pikuSfx.ballBounce(0.7);
            spawnVfx('heart', new THREE.Vector3(posRef.current.x, 0.90, posRef.current.z), 3);
            phaseRef.current = 'waving';
            phaseTimerRef.current = 0;
            switchClip('wave', 0.20);
          } else {
            const beforeX = posRef.current.x;
            const beforeZ = posRef.current.z;
            const step = Math.min(dist, homeMoveSpeedRef.current * dt);
            posRef.current.x += (dx / dist) * step;
            posRef.current.z += (dz / dist) * step;
            if (resolveHomeCollisions(posRef.current, 0.36, undefined, isYardNow, activeHomeTagsRef.current)) {
              const sideX = (-dz / dist) * steerBiasRef.current;
              const sideZ = (dx / dist) * steerBiasRef.current;
              posRef.current.x += sideX * homeMoveSpeedRef.current * dt * 0.9;
              posRef.current.z += sideZ * homeMoveSpeedRef.current * dt * 0.9;
              resolveHomeCollisions(posRef.current, 0.36, undefined, isYardNow, activeHomeTagsRef.current);
            }
            const moveYaw = Math.atan2(posRef.current.x - beforeX || dx, posRef.current.z - beforeZ || dz);
            const yawDelta = shortestAngleDelta(yawRef.current, moveYaw);
            yawRef.current += yawDelta * Math.min(1, dt * 9);
            leanRollRef.current += (THREE.MathUtils.clamp(-yawDelta * 0.20, -0.10, 0.10) - leanRollRef.current) * Math.min(1, dt * 9);
            leanPitchRef.current += (0.03 - leanPitchRef.current) * Math.min(1, dt * 8);
            if (actionsRef.current.walk) actionsRef.current.walk.timeScale = 1.25;
            desiredY = baseY;
          }
        } else {
          switchClip('idle', 0.25);
          yawRef.current += shortestAngleDelta(yawRef.current, 0.42) * Math.min(1, dt * 5);
          leanPitchRef.current *= 0.88;
          leanRollRef.current *= 0.88;
        }

        // Gently spin displayed 3D open-world treasures on the Trophy Shelf!
        for (const tn of trophySpinNodesRef.current) {
          tn.rotation.y += dt * 0.55;
        }

        // Animate a live Friend Host standing inside their Home Sanctuary during a mutual visit!
        if (npcsRuntimeRef.current.length > 0) {
          for (const host of npcsRuntimeRef.current) {
            if (host.mixer) host.mixer.update(dt);
            updateCharacterBlinkRig(host.blinkRig, dt, host.currentClip);
            if (host.cooldown > 0) host.cooldown -= dt;
            const faceVisitor = Math.atan2(posRef.current.x - host.pos.x, posRef.current.z - host.pos.z);
            host.yaw += shortestAngleDelta(host.yaw, faceVisitor) * Math.min(1, dt * 6);
            const distToVisitor = Math.hypot(posRef.current.x - host.pos.x, posRef.current.z - host.pos.z);
            if (distToVisitor < 1.55 && host.cooldown <= 0) {
              host.waveTimer = 2.4;
              host.cooldown = 12.0;
              spawnVfx('heart', new THREE.Vector3(host.pos.x, 1.05, host.pos.z), 4);
            }
            let hostClip: AnimationClipName = 'idle';
            if (host.waveTimer > 0) {
              host.waveTimer -= dt;
              hostClip = host.actions.wave ? 'wave' : 'idle';
            }
            if (host.currentClip !== hostClip && host.actions[hostClip]) {
              const prevAct = host.actions[host.currentClip];
              const nextAct = host.actions[hostClip]!;
              nextAct.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
              if (prevAct && prevAct !== nextAct) prevAct.crossFadeTo(nextAct, 0.24, false);
              host.currentClip = hostClip;
            }
            host.pos.y = getHomeFloorY(host.pos.x, host.pos.z);
            host.group.position.copy(host.pos);
            host.group.rotation.y = host.yaw;
          }
        }

        // Update 3D Bouncy Ball physics, spring squash-and-stretch & IRONCLAD ownership + floor grounding + zero body-clip!
        const bs = ballStateRef.current;
        const currentPhaseNow = phaseRef.current;
        const canShowBallNow = hasPlacedBallRef.current && !isYardNow;
        if (!canShowBallNow) {
          bs.carried = false;
          bs.active = false;
        } else if (bs.carried && currentPhaseNow !== 'catch_ball' && currentPhaseNow !== 'return_ball') {
          // Never allow the ball to stay attached to the pet's body when walking manually or switching actions!
          bs.carried = false;
          const face = yawRef.current;
          const dropX = posRef.current.x + Math.sin(face) * 0.86;
          const dropZ = posRef.current.z + Math.cos(face) * 0.86;
          bs.pos.set(dropX, getHomeFloorY(dropX, dropZ) + ballRadiusRef.current + 0.06, dropZ);
          bs.vel.set(Math.sin(face) * 0.95, 0.95, Math.cos(face) * 0.95);
          bs.settleTimer = 3.5;
        }
        if (ballGroupRef.current) {
          ballGroupRef.current.visible = canShowBallNow;
          if (!canShowBallNow) {
            // Keep ball strictly hidden when not owned/placed in room!
          } else if (bs.active) {
            bs.squash *= Math.max(0, 1 - dt * 11);
            if (bs.carried) {
              const face = yawRef.current;
              const carryX = posRef.current.x + Math.sin(face) * 0.82;
              const carryZ = posRef.current.z + Math.cos(face) * 0.82;
              const carryMinY = getHomeFloorY(carryX, carryZ) + ballRadiusRef.current;
              const targetCarry = new THREE.Vector3(
                carryX,
                Math.max(carryMinY + 0.06, desiredY + 0.34 + Math.abs(Math.sin(t * 10.0)) * 0.025),
                carryZ,
              );
              bs.pos.lerp(targetCarry, Math.min(1, dt * 16));
              ballGroupRef.current.position.copy(bs.pos);
              ballGroupRef.current.rotation.y += dt * 1.6;
              ballGroupRef.current.scale.setScalar(1.22);
            } else {
              if (currentPhaseNow !== 'catch_ball') {
                bs.vel.y -= 9.2 * dt;
                bs.pos.addScaledVector(bs.vel, dt);
                const ballFloorY = getHomeFloorY(bs.pos.x, bs.pos.z);
                const ballMinY = ballFloorY + ballRadiusRef.current;
                if (bs.pos.y < ballMinY) {
                  bs.pos.y = ballMinY;
                  if (Math.abs(bs.vel.y) > 0.42) {
                    const impact = Math.min(1, Math.abs(bs.vel.y) / 3.2);
                    bs.vel.y = -bs.vel.y * 0.62;
                    bs.squash = 0.24 * impact;
                    pikuSfx.ballBounce(impact);
                  } else {
                    bs.vel.y = 0;
                  }
                  bs.vel.x *= Math.max(0, 1 - dt * 2.0);
                  bs.vel.z *= Math.max(0, 1 - dt * 2.0);
                }
                if (bs.pos.x < -5.5) { bs.pos.x = -5.5; bs.vel.x = Math.abs(bs.vel.x) * 0.72; }
                if (bs.pos.x > 5.5) { bs.pos.x = 5.5; bs.vel.x = -Math.abs(bs.vel.x) * 0.72; }
                if (bs.pos.z < -4.2) { bs.pos.z = -4.2; bs.vel.z = Math.abs(bs.vel.z) * 0.72; }
                if (bs.pos.z > 4.2) { bs.pos.z = 4.2; bs.vel.z = -Math.abs(bs.vel.z) * 0.72; }
                // Bounce ball cleanly outside solid Home furniture colliders!
                const bx0 = bs.pos.x;
                const bz0 = bs.pos.z;
                if (resolveHomeCollisions(bs.pos, 0.26, undefined, false, activeHomeTagsRef.current)) {
                  const nx = bs.pos.x - bx0;
                  const nz = bs.pos.z - bz0;
                  if (Math.abs(nx) > Math.abs(nz)) bs.vel.x = Math.sign(nx || 1) * Math.max(0.4, Math.abs(bs.vel.x) * 0.65);
                  else bs.vel.z = Math.sign(nz || 1) * Math.max(0.4, Math.abs(bs.vel.z) * 0.65);
                }
                // Softly nudge ball out if the pet walks right into it so it NEVER embeds inside the pet's torso!
                const pdx = bs.pos.x - posRef.current.x;
                const pdz = bs.pos.z - posRef.current.z;
                const pDist = Math.hypot(pdx, pdz);
                if (pDist < 0.72 && currentPhaseNow !== 'chase_ball') {
                  const pushX = pDist > 0.01 ? pdx / pDist : Math.sin(yawRef.current);
                  const pushZ = pDist > 0.01 ? pdz / pDist : Math.cos(yawRef.current);
                  bs.pos.x = posRef.current.x + pushX * 0.74;
                  bs.pos.z = posRef.current.z + pushZ * 0.74;
                  bs.vel.x += pushX * 0.9;
                  bs.vel.z += pushZ * 0.9;
                }
              }
              const squashYScale = Math.max(0.76, 1 - bs.squash * 0.95);
              const renderY = Math.max(
                bs.pos.y,
                getHomeFloorY(bs.pos.x, bs.pos.z) + ballRadiusRef.current * squashYScale,
              );
              ballGroupRef.current.position.set(bs.pos.x, renderY, bs.pos.z);
              ballGroupRef.current.rotation.x += bs.vel.z * dt * 5.2;
              ballGroupRef.current.rotation.z -= bs.vel.x * dt * 5.2;
              ballGroupRef.current.scale.set(
                1.55 * (1 + bs.squash * 0.8),
                1.55 * squashYScale,
                1.55 * (1 + bs.squash * 0.8),
              );

              if (bs.settleTimer > 0) {
                bs.settleTimer -= dt;
                if (bs.settleTimer <= 0) {
                  bs.active = false;
                  BALL_HOME_REST_POS.y = getHomeFloorY(BALL_HOME_REST_POS.x, BALL_HOME_REST_POS.z) + ballRadiusRef.current;
                  bs.pos.copy(BALL_HOME_REST_POS);
                }
              }
            }
          } else {
            // Resting visibly flush on the floor (ZERO floor sinking!) ready to click or toss!
            BALL_HOME_REST_POS.y = getHomeFloorY(BALL_HOME_REST_POS.x, BALL_HOME_REST_POS.z) + ballRadiusRef.current;
            bs.pos.lerp(BALL_HOME_REST_POS, Math.min(1, dt * 6));
            bs.pos.y = Math.max(bs.pos.y, BALL_HOME_REST_POS.y);
            // If player walks onto the resting ball, gently kick it forward instead of clipping into body!
            const pdx = bs.pos.x - posRef.current.x;
            const pdz = bs.pos.z - posRef.current.z;
            const pDist = Math.hypot(pdx, pdz);
            if (pDist < 0.72) {
              const pushX = pDist > 0.01 ? pdx / pDist : Math.sin(yawRef.current);
              const pushZ = pDist > 0.01 ? pdz / pDist : Math.cos(yawRef.current);
              bs.active = true;
              bs.vel.set(pushX * 1.4, 0.85, pushZ * 1.4);
              bs.settleTimer = 3.2;
              pikuSfx.ballBounce(0.5);
            }
            ballGroupRef.current.position.copy(bs.pos);
            ballGroupRef.current.scale.setScalar(1.55);
          }
        }

        // Carry ONLY the actual 3D Meal/Treat in paws when eating a specific dish (NOT inside the Berry Bowl!)
        const hasSpecificMeal = Boolean(activeFoodAssetUrlRef.current);
        if (bowlFoodGroupRef.current) {
          const eatingSpecific = hasSpecificMeal && phase === 'eating_bowl';
          bowlFoodGroupRef.current.visible = eatingSpecific;
          if (eatingSpecific) {
            const eatingScale = Math.max(0.45, 1.0 - Math.max(0, phaseTimerRef.current - 1.5) / 8.5);
            const facing = holder.rotation.y;
            bowlFoodGroupRef.current.position.set(
              holder.position.x + Math.sin(facing) * 0.34,
              holder.position.y + 0.35 + Math.sin(t * 7.0) * 0.016,
              holder.position.z + Math.cos(facing) * 0.34,
            );
            bowlFoodGroupRef.current.rotation.y = facing;
            bowlFoodGroupRef.current.scale.setScalar(eatingScale);
          }
        }

        holder.position.x = posRef.current.x;
        holder.position.z = posRef.current.z;
        holder.position.y += (desiredY - holder.position.y) * Math.min(1, dt * 12);
        holder.rotation.set(leanPitchRef.current, yawRef.current, leanRollRef.current);
        holder.scale.lerp(desiredScale, Math.min(1, dt * 14));

        bowlLiftRef.current += (desiredBowlLift - bowlLiftRef.current) * Math.min(1, dt * 7);
        if (bowlRef.current) {
          bowlRef.current.visible = true;
          const lift = bowlLiftRef.current;
          const facing = holder.rotation.y;
          const heldPos = new THREE.Vector3(
            holder.position.x + Math.sin(facing) * 0.27,
            holder.position.y + 0.36 + Math.sin(t * 7.0) * 0.014,
            holder.position.z + Math.cos(facing) * 0.27,
          );
          bowlRef.current.position.lerpVectors(BOWL_REST_POS, heldPos, lift);
          bowlRef.current.rotation.y = 0.35 + lift * (facing - 0.35);
          bowlRef.current.scale.setScalar(1.25 * (1.0 - 0.16 * lift));
        }

        // Smooth 3D Panoramic & Follow Camera inside Grand 14m×11m Home Sanctuary (Orbit + Tilt + Zoom!)
        camOrbitYawRef.current += (targetCamOrbitYawRef.current - camOrbitYawRef.current) * Math.min(1, dt * 9);
        camPitchRef.current += (targetCamPitchRef.current - camPitchRef.current) * Math.min(1, dt * 8);
        camDistRef.current += (targetCamDistRef.current - camDistRef.current) * Math.min(1, dt * 7);

        const hOrb = camOrbitYawRef.current;
        const hPitch = camPitchRef.current;
        const hDist = camDistRef.current;
        const hHoriz = Math.cos(hPitch) * hDist;
        // Blend look target gently toward room center when zoomed wide so ALL 6 zones stay framed cleanly!
        const wideBlend = THREE.MathUtils.clamp((hDist - 6.2) / 5.5, 0, 0.72);
        const targetLookX = THREE.MathUtils.lerp(holder.position.x, 0.0, wideBlend);
        const targetLookZ = THREE.MathUtils.lerp(holder.position.z, -0.45, wideBlend);
        desiredLookAt.set(targetLookX, 0.95 + wideBlend * 0.25, targetLookZ);
        camCurrentLookRef.current.lerp(desiredLookAt, Math.min(1, dt * 8));

        desiredCamPos.set(
          camCurrentLookRef.current.x + Math.sin(hOrb) * hHoriz,
          Math.max(1.25, camCurrentLookRef.current.y + Math.sin(hPitch) * hDist),
          camCurrentLookRef.current.z + Math.cos(hOrb) * hHoriz,
        );
        camera.position.lerp(desiredCamPos, Math.min(1, dt * 8));
        camera.lookAt(camCurrentLookRef.current);

        if (keyLightRef.current) {
          keyLightRef.current.position.set(4.5, 9.8, 7.5);
          keyLightRef.current.target.position.set(0, 0.5, 0);
        }
        // Strictly NEVER render outdoor weather or drifting outdoor motes inside the pet's indoor house!
        if (weatherPointsRef.current) weatherPointsRef.current.visible = false;
        motes.visible = false;
      } else {
        // ============ 90m OPEN-WORLD PHYSICS, BRIDGE CROSSING, SITTING, COFFEE SHOP & BARISTA ENGINE ============
        const destLm = WORLD_LANDMARKS[destRef.current];
        const bridges = destLm?.bridges ?? [];
        const interactables = destLm?.interactables ?? [];
        const exploreSpeed = 2.35;
        let desiredY = 0.0;
        const desiredScale = new THREE.Vector3(1, 1, 1);
        let targetVx = 0;
        let targetVz = 0;

        // 1. Combine On-Screen D-Pad + WASD / Arrow Keys
        const keys = keysPressedRef.current;
        let inX = dpadRef.current.x;
        let inZ = dpadRef.current.y;
        if (keys.has('w') || keys.has('arrowup')) inZ -= 1;
        if (keys.has('s') || keys.has('arrowdown')) inZ += 1;
        if (keys.has('a') || keys.has('arrowleft')) inX -= 1;
        if (keys.has('d') || keys.has('arrowright')) inX += 1;

        const hasManualInput = Math.abs(inX) > 0.05 || Math.abs(inZ) > 0.05;
        if (hasManualInput && activeInteractionRef.current) {
          clearWorldInteraction();
        }

        const actInt = activeInteractionRef.current;
        const activeVeh = ridingVehicleRef.current;
        let isSeatedNow = false;
        let holdingMug = false;

        // Animate idle/parked vehicles smoothly (gentle ocean bobbing for Rowboat, gentle flame flicker for Balloon)
        for (const v of vehiclesRuntimeRef.current) {
          if (v === activeVeh) continue;
          if (v.spec.kind === 'rowboat') {
            const bob = Math.sin(t * 2.1 + v.pos.x) * 0.045;
            v.group.position.set(v.pos.x, v.spec.baseY + bob, v.pos.z);
            v.group.rotation.set(Math.sin(t * 1.6) * 0.03, v.yaw, Math.cos(t * 1.9) * 0.035, 'YXZ');
            if (v.wakeRing) v.wakeRing.visible = false;
          } else if (v.spec.kind === 'balloon') {
            const sway = Math.sin(t * 1.2 + v.pos.z) * 0.025;
            v.group.position.set(v.pos.x, v.spec.baseY + v.altitude, v.pos.z);
            v.group.rotation.set(sway * 0.5, v.yaw, sway, 'YXZ');
            if (v.burnerFlame) {
              const fs = 0.72 + Math.sin(t * 9.5) * 0.14;
              v.burnerFlame.scale.set(fs, fs * 1.15, fs);
            }
          } else {
            v.group.position.set(v.pos.x, v.spec.baseY, v.pos.z);
            v.group.rotation.set(0, v.yaw, 0, 'YXZ');
          }
        }

        if (activeVeh) {
          // ============ RIDEABLE 3D VEHICLE PHYSICS (SCOOTER / ROWBOAT / HOT-AIR BALLOON) ============
          const vKind = activeVeh.spec.kind;
          const maxSpd = activeVeh.spec.cruiseSpeed;
          const orb = camOrbitYawRef.current;
          const fwdX = -Math.sin(orb);
          const fwdZ = -Math.cos(orb);
          const rightX = Math.cos(orb);
          const rightZ = -Math.sin(orb);

          if (hasManualInput) {
            const vx = rightX * inX - fwdX * inZ;
            const vz = rightZ * inX - fwdZ * inZ;
            const len = Math.hypot(vx, vz) || 1;
            const analogMag = THREE.MathUtils.clamp(Math.hypot(inX, inZ), 0.28, 1.0);
            targetVx = (vx / len) * maxSpd * analogMag;
            targetVz = (vz / len) * maxSpd * analogMag;
          }

          const accel = vKind === 'balloon' ? 3.2 : vKind === 'rowboat' ? 4.8 : 9.2;
          velRef.current.x += (targetVx - velRef.current.x) * Math.min(1, dt * accel);
          velRef.current.y += (targetVz - velRef.current.y) * Math.min(1, dt * accel);
          const vSpeed = Math.hypot(velRef.current.x, velRef.current.y);
          activeVeh.speed = vSpeed;

          let turnDelta = 0;
          if (vSpeed > 0.14) {
            activeVeh.pos.x += velRef.current.x * dt;
            activeVeh.pos.z += velRef.current.y * dt;
            const moveYaw = Math.atan2(velRef.current.x, velRef.current.y);
            turnDelta = shortestAngleDelta(activeVeh.yaw, moveYaw);
            const turnResponsiveness = vKind === 'balloon' ? 3.6 : vKind === 'rowboat' ? 5.2 : 8.5;
            activeVeh.yaw += turnDelta * Math.min(1, dt * turnResponsiveness);
          }
          activeVeh.turnRate += (turnDelta - activeVeh.turnRate) * Math.min(1, dt * 8);

          const colliders = destLm?.colliders ?? [];
          const waterZones = destLm?.waterZones ?? [];
          let vehGroundY = activeVeh.spec.baseY;
          let vehPitch = 0;
          let vehRoll = 0;

          if (vKind === 'scooter') {
            const bInfo = evaluateBridgeElevation(activeVeh.pos, bridges, true);
            const inLane = bInfo.onBridge || isInBridgeCorridor(activeVeh.pos, bridges);
            if (!bInfo.onBridge) {
              for (let pass = 0; pass < 4; pass++) {
                if (!inLane) {
                  for (const wz of waterZones) pushOutOfWaterZone(activeVeh.pos, wz, 0.72);
                }
                for (const col of colliders) pushOutOfCollider(activeVeh.pos, col, 0.72);
                pushOutOfDynamicProps(activeVeh.pos, 0.74, activeVeh);
              }
            }
            const rScoot = Math.hypot(activeVeh.pos.x, activeVeh.pos.z);
            if (rScoot > EXPLORE_WALK_LIMIT - 2.0) {
              activeVeh.pos.multiplyScalar((EXPLORE_WALK_LIMIT - 2.0) / rScoot);
            }
            vehGroundY = evaluateBridgeElevation(activeVeh.pos, bridges, false).y;
            vehRoll = THREE.MathUtils.clamp(-activeVeh.turnRate * 0.24, -0.22, 0.22) * Math.min(1, vSpeed / 2.2);
            vehPitch = Math.min(1, vSpeed / maxSpd) * -0.025;
            // Spin scooter wheels & steer front handlebar!
            if (activeVeh.wheelFront) activeVeh.wheelFront.rotation.x += (vSpeed * dt) / 0.23;
            if (activeVeh.wheelRear) activeVeh.wheelRear.rotation.x += (vSpeed * dt) / 0.23;
            if (activeVeh.handlebar) {
              activeVeh.handlebar.rotation.y = THREE.MathUtils.clamp(activeVeh.turnRate * 0.48, -0.42, 0.42);
            }
            if (vSpeed > 1.2) {
              stepVfxTimerRef.current += dt;
              if (stepVfxTimerRef.current >= 0.18) {
                stepVfxTimerRef.current = 0;
                spawnVfx(
                  'dust',
                  new THREE.Vector3(
                    activeVeh.pos.x - Math.sin(activeVeh.yaw) * 0.78,
                    vehGroundY + 0.14,
                    activeVeh.pos.z - Math.cos(activeVeh.yaw) * 0.78,
                  ),
                  1,
                );
              }
            }
          } else if (vKind === 'rowboat') {
            // Unlock Ocean, Winding River (`stream`), AND Park Pond (`oval_pond`) for Rowboat!
            const ocean = waterZones.find((w) => w.kind === 'ocean');
            const stream = waterZones.find((w) => w.kind === 'stream');
            const pond = waterZones.find((w) => w.kind === 'oval_pond');
            if (ocean && ocean.kind === 'ocean') {
              activeVeh.pos.x = THREE.MathUtils.clamp(activeVeh.pos.x, -44, 44);
              const shoreZ = -(ocean.baseY + ocean.amp * Math.sin(activeVeh.pos.x * ocean.freq));
              const maxBoatZ = shoreZ - 0.95;
              if (activeVeh.pos.z > maxBoatZ) activeVeh.pos.z = maxBoatZ;
              if (activeVeh.pos.z < -42.0) activeVeh.pos.z = -42.0;
              // Gently keep clear of pier wooden decks so the hull doesn't clip through pilings
              for (const b of bridges) {
                const dx = activeVeh.pos.x - b.pos[0];
                const dz = activeVeh.pos.z - b.pos[1];
                const along = dx * b.dir[0] + dz * b.dir[1];
                const across = dx * -b.dir[1] + dz * b.dir[0];
                if (Math.abs(along) < b.halfLen + 1.15 && Math.abs(across) < b.halfWidth + 1.05) {
                  const pushSign = across >= 0 ? 1 : -1;
                  const push = b.halfWidth + 1.05 - Math.abs(across);
                  activeVeh.pos.x += -b.dir[1] * pushSign * push;
                  activeVeh.pos.z += b.dir[0] * pushSign * push;
                }
              }
            } else if (stream && stream.kind === 'stream') {
              // Glide smoothly up and down the winding Mosslight Forest River!
              activeVeh.pos.x = THREE.MathUtils.clamp(activeVeh.pos.x, -44, 44);
              const riverZ = -(stream.baseY + stream.amp * Math.sin(activeVeh.pos.x * stream.freq));
              const channelHalf = Math.max(0.65, stream.halfWidth - 0.65);
              activeVeh.pos.z = THREE.MathUtils.clamp(activeVeh.pos.z, riverZ - channelHalf, riverZ + channelHalf);
            } else if (pond && pond.kind === 'oval_pond') {
              // Row gently around Sunbeam Park's oval turquoise pond!
              const rx = Math.max(1.2, pond.rx - 0.95);
              const rz = Math.max(1.0, pond.rz - 0.95);
              const nx = (activeVeh.pos.x - pond.cx) / rx;
              const nz = (activeVeh.pos.z - pond.cz) / rz;
              const nd = Math.hypot(nx, nz);
              if (nd > 1.0) {
                activeVeh.pos.x = pond.cx + (nx / nd) * rx;
                activeVeh.pos.z = pond.cz + (nz / nd) * rz;
              }
            }
            const waveBob = Math.sin(t * 2.3 + activeVeh.pos.x * 0.4) * 0.055;
            vehGroundY = activeVeh.spec.baseY + waveBob;
            vehPitch = Math.sin(t * 2.0) * 0.032 - Math.min(1, vSpeed / maxSpd) * 0.045;
            vehRoll = Math.cos(t * 2.1) * 0.042 + THREE.MathUtils.clamp(-activeVeh.turnRate * 0.14, -0.14, 0.14);
            // Smooth articulated rowing strokes on Oar_Left & Oar_Right!
            activeVeh.oarPhase += dt * (vSpeed > 0.2 ? 4.8 + vSpeed * 0.65 : 1.1);
            const stroke = vSpeed > 0.2 ? Math.sin(activeVeh.oarPhase) : Math.sin(activeVeh.oarPhase) * 0.14;
            const dip = vSpeed > 0.2 ? Math.cos(activeVeh.oarPhase) * 0.22 : 0;
            if (activeVeh.oarLeft) {
              activeVeh.oarLeft.rotation.y = stroke * 0.48;
              activeVeh.oarLeft.rotation.z = dip;
            }
            if (activeVeh.oarRight) {
              activeVeh.oarRight.rotation.y = -stroke * 0.48;
              activeVeh.oarRight.rotation.z = -dip;
            }
            // Expanding translucent white ocean wake ring behind stern!
            if (activeVeh.wakeRing) {
              activeVeh.wakeRing.visible = vSpeed > 0.25;
              if (vSpeed > 0.25) {
                activeVeh.wakePhase = (activeVeh.wakePhase + dt * 1.45) % 1.0;
                const sc = 0.75 + activeVeh.wakePhase * 1.95;
                activeVeh.wakeRing.scale.set(sc, sc, 1);
                (activeVeh.wakeRing.material as THREE.MeshBasicMaterial).opacity = (1.0 - activeVeh.wakePhase) * 0.55;
                stepVfxTimerRef.current += dt;
                if (stepVfxTimerRef.current >= 0.78) {
                  stepVfxTimerRef.current = 0;
                  pikuSfx.waterSplash();
                }
              }
            }
          } else if (vKind === 'balloon') {
            // Adjust target altitude via Q/E keys or Climb/Lower HUD buttons!
            let altInput = vehicleAltDeltaRef.current;
            if (keys.has('e')) altInput += 1;
            if (keys.has('q')) altInput -= 1;
            if (altInput !== 0 && !balloonLandingRef.current) {
              activeVeh.targetAltitude = THREE.MathUtils.clamp(activeVeh.targetAltitude + altInput * dt * 3.4, 1.2, 12.5);
              if (altInput > 0) {
                stepVfxTimerRef.current += dt;
                if (stepVfxTimerRef.current >= 0.95) {
                  stepVfxTimerRef.current = 0;
                  pikuSfx.balloonBurner();
                }
              }
            }
            const altSpeed = balloonLandingRef.current ? 2.6 : 2.2;
            activeVeh.altitude += (activeVeh.targetAltitude - activeVeh.altitude) * Math.min(1, dt * altSpeed);
            if (balloonLandingRef.current && activeVeh.altitude < 0.18) {
              activeVeh.altitude = 0.0;
              // Gently nudge clear of colliders/water before hopping out on touchdown!
              for (let pass = 0; pass < 5; pass++) {
                for (const wz of waterZones) pushOutOfWaterZone(activeVeh.pos, wz, 1.2);
                for (const col of colliders) pushOutOfCollider(activeVeh.pos, col, 1.2);
              }
              activeVeh.group.position.set(activeVeh.pos.x, activeVeh.spec.baseY, activeVeh.pos.z);
              finishDismountVehicle(activeVeh);
            }
            const rBal = Math.hypot(activeVeh.pos.x, activeVeh.pos.z);
            if (rBal > EXPLORE_WALK_LIMIT - 4.0) {
              activeVeh.pos.multiplyScalar((EXPLORE_WALK_LIMIT - 4.0) / rBal);
            }
            const skyFloat = Math.sin(t * 1.45) * 0.14;
            vehGroundY = activeVeh.spec.baseY + activeVeh.altitude + (activeVeh.altitude > 0.3 ? skyFloat : 0);
            vehPitch = Math.sin(t * 1.1) * 0.028 + Math.min(1, vSpeed / maxSpd) * 0.04;
            vehRoll = Math.cos(t * 1.25) * 0.032 + THREE.MathUtils.clamp(-activeVeh.turnRate * 0.08, -0.09, 0.09);
            if (activeVeh.burnerFlame) {
              const climbing = activeVeh.targetAltitude > activeVeh.altitude + 0.25 || altInput > 0;
              const fs = (climbing ? 1.38 : 0.92) + Math.sin(t * 14.0) * 0.16;
              activeVeh.burnerFlame.scale.set(fs, fs * 1.35, fs);
            }
          }

          if (ridingVehicleRef.current === activeVeh) {
            activeVeh.group.position.set(activeVeh.pos.x, vehGroundY, activeVeh.pos.z);
            activeVeh.group.rotation.set(vehPitch, activeVeh.yaw, vehRoll, 'YXZ');

            // Position Companion cleanly INSIDE the exact vehicle seat/basket anchor!
            const [sx, sy, sz] = activeVeh.spec.seatLocal;
            const seatWorld = new THREE.Vector3(sx, sy, sz)
              .applyEuler(activeVeh.group.rotation)
              .add(activeVeh.group.position);
            posRef.current.set(seatWorld.x, 0, seatWorld.z);
            desiredY = seatWorld.y;
            yawRef.current = activeVeh.yaw;

            if (activeVeh.spec.riderPose === 'sit') {
              isSeatedNow = true;
              switchClip('sit', 0.18);
            } else {
              switchClip(vSpeed > 1.2 ? 'wave' : 'idle', 0.22);
            }
            leanPitchRef.current = vehPitch;
            leanRollRef.current = vehRoll;
            emitVehicleUi(activeVeh);
          }
        } else if (actInt && actInt.kind === 'lying_in_tent') {
          // Curled up peacefully lying inside the pitched 3D Storybook Camping Tent!
          isSeatedNow = true;
          actInt.timer += dt;
          if (actInt.seatPos) {
            posRef.current.x += (actInt.seatPos.x - posRef.current.x) * Math.min(1, dt * 8);
            posRef.current.z += (actInt.seatPos.z - posRef.current.z) * Math.min(1, dt * 8);
          }
          if (actInt.seatYaw !== undefined) {
            yawRef.current += shortestAngleDelta(yawRef.current, actInt.seatYaw) * Math.min(1, dt * 8);
          }
          desiredY = actInt.seatY ?? 0.08;
          switchClip('sleep', 0.24);
          sleepVfxTimerRef.current += dt;
          if (sleepVfxTimerRef.current >= 1.05) {
            sleepVfxTimerRef.current = 0;
            spawnVfx('zzz', new THREE.Vector3(posRef.current.x, 1.15, posRef.current.z), 1);
            spawnVfx('heart', new THREE.Vector3(posRef.current.x + 0.24, 0.92, posRef.current.z + 0.14), 1);
          }
          velRef.current.set(0, 0);
        } else if (actInt && (actInt.kind === 'sitting' || actInt.kind === 'coffee_sipping')) {
          // Cozy seated ON TOP of a bench, picnic table, wooden stool, or beach lounger using our visually QC'd Blender `sit` clip!
          isSeatedNow = true;
          actInt.timer += dt;
          if (actInt.seatPos) {
            posRef.current.x += (actInt.seatPos.x - posRef.current.x) * Math.min(1, dt * 10);
            posRef.current.z += (actInt.seatPos.z - posRef.current.z) * Math.min(1, dt * 10);
          }
          if (actInt.seatYaw !== undefined) {
            yawRef.current += shortestAngleDelta(yawRef.current, actInt.seatYaw) * Math.min(1, dt * 10);
          }
          desiredY = actInt.seatY ?? 0.47;
          holdingMug = actInt.kind === 'coffee_sipping';
          switchClip(actionsRef.current.sit ? 'sit' : 'idle', 0.22);
          velRef.current.set(0, 0);
        } else if (actInt && actInt.kind === 'coffee_order') {
          // Chatting with the Barista at the counter, receiving a fresh 3D Latte Mug, then walking to the table!
          actInt.timer += dt;
          holdingMug = actInt.timer > 0.65;
          if (actInt.spec.customerYaw !== undefined) {
            yawRef.current += shortestAngleDelta(yawRef.current, actInt.spec.customerYaw) * Math.min(1, dt * 10);
          }
          switchClip('wave', 0.16);
          if (actInt.timer > 1.55) {
            actInt.kind = 'coffee_walk_seat';
            actInt.timer = 0;
            if (actInt.seatPos) {
              exploreTargetRef.current = actInt.seatPos.clone();
            }
          }
          velRef.current.set(0, 0);
        } else if (actInt && actInt.kind === 'inspecting') {
          actInt.timer += dt;
          switchClip('wave', 0.16);
          if (actInt.timer > 2.2) {
            activeInteractionRef.current = null;
            phaseRef.current = 'idle_center';
          }
          velRef.current.set(0, 0);
        } else {
          if (actInt && actInt.kind === 'coffee_walk_seat') {
            holdingMug = true;
            if (actInt.seatPos) {
              const dSeat = Math.hypot(actInt.seatPos.x - posRef.current.x, actInt.seatPos.z - posRef.current.z);
              if (dSeat < 1.15) {
                actInt.kind = 'coffee_sipping';
                actInt.timer = 0;
                exploreTargetRef.current = null;
                if (waypointRingRef.current) waypointRingRef.current.visible = false;
              } else {
                exploreTargetRef.current = actInt.seatPos.clone();
              }
            }
          }

          if (hasManualInput) {
            exploreTargetRef.current = null;
            pendingLandmarkRef.current = null;
            if (waypointRingRef.current) waypointRingRef.current.visible = false;
            const orb = camOrbitYawRef.current;
            const fwdX = -Math.sin(orb);
            const fwdZ = -Math.cos(orb);
            const rightX = Math.cos(orb);
            const rightZ = -Math.sin(orb);
            const vx = rightX * inX - fwdX * inZ;
            const vz = rightZ * inX - fwdZ * inZ;
            const len = Math.hypot(vx, vz) || 1;
            const analogMag = THREE.MathUtils.clamp(Math.hypot(inX, inZ), 0.25, 1.0);
            targetVx = (vx / len) * exploreSpeed * analogMag;
            targetVz = (vz / len) * exploreSpeed * analogMag;
          } else {
            // 2. Autonomous Track & Explore AI when Auto-Explore is enabled!
            if (
              autoExploreRef.current &&
              !exploreTargetRef.current &&
              !actInt &&
              phaseRef.current !== 'playing_jump' &&
              phaseRef.current !== 'waving'
            ) {
              autoWaitRef.current -= dt;
              if (autoWaitRef.current <= 0) {
                let bestTarget: THREE.Vector3 | null = null;
                let bestDist = Infinity;
                pickupNodesRef.current.forEach((entry) => {
                  if (entry.collected) return;
                  const d = Math.hypot(posRef.current.x - entry.spec.pos[0], posRef.current.z - entry.spec.pos[1]);
                  if (d < bestDist) {
                    bestDist = d;
                    bestTarget = new THREE.Vector3(entry.spec.pos[0], 0, entry.spec.pos[1]);
                  }
                });
                if (!bestTarget || Math.random() < 0.35) {
                  const unmet = npcsRuntimeRef.current.find((n) => !n.met && n.cooldown <= 0);
                  if (unmet) bestTarget = unmet.pos.clone();
                }
                if (!bestTarget) {
                  const ang = Math.random() * Math.PI * 2;
                  const rad = 10.0 + Math.random() * 54.0;
                  bestTarget = new THREE.Vector3(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
                }
                exploreTargetRef.current = bestTarget;
                autoWaitRef.current = 1.4;
              }
            }

            if (exploreTargetRef.current) {
              const dx = exploreTargetRef.current.x - posRef.current.x;
              const dz = exploreTargetRef.current.z - posRef.current.z;
              const dist = Math.hypot(dx, dz);
              const arriveDist = pendingVehicleRef.current
                ? Math.max(1.45, pendingVehicleRef.current.spec.interactRadius * 0.82)
                : pendingPartnerPlaceRef.current
                  ? Math.max(1.45, pendingPartnerPlaceRef.current.spec.interactRadius * 0.72)
                  : pendingSocialPropRef.current
                    ? Math.max(1.35, pendingSocialPropRef.current.spec.interactRadius * 0.75)
                    : pendingDeployedPropRef.current
                      ? Math.max(1.45, pendingDeployedPropRef.current.radius * 0.88)
                      : pendingLandmarkRef.current
                        ? Math.max(1.45, pendingLandmarkRef.current.radius * 0.94)
                        : 0.24;
              if (dist < arriveDist) {
                exploreTargetRef.current = null;
                if (waypointRingRef.current) waypointRingRef.current.visible = false;
                if (pendingVehicleRef.current) {
                  boardVehicle(pendingVehicleRef.current);
                } else if (pendingPartnerPlaceRef.current) {
                  triggerPartnerPlaceInteraction(pendingPartnerPlaceRef.current);
                } else if (pendingSocialPropRef.current) {
                  triggerSocialPropInteraction(pendingSocialPropRef.current);
                } else if (pendingDeployedPropRef.current) {
                  startDeployedPropInteraction(pendingDeployedPropRef.current);
                } else if (pendingLandmarkRef.current) {
                  startLandmarkInteraction(pendingLandmarkRef.current);
                } else {
                  phaseRef.current = 'idle_center';
                }
              } else {
                const spd = autoExploreRef.current ? 1.85 : exploreSpeed;
                const slowFactor = Math.min(1.0, dist / 0.85);
                targetVx = (dx / dist) * spd * Math.max(0.45, slowFactor);
                targetVz = (dz / dist) * spd * Math.max(0.45, slowFactor);
              }
            }
          }

          // Smooth acceleration & braking
          const accel = targetVx !== 0 || targetVz !== 0 ? 11.0 : 14.0;
          velRef.current.x += (targetVx - velRef.current.x) * Math.min(1, dt * accel);
          velRef.current.y += (targetVz - velRef.current.y) * Math.min(1, dt * accel);
          const speed = Math.hypot(velRef.current.x, velRef.current.y);
          const moving = speed > 0.10;

          let turnDelta = 0;
          if (moving) {
            posRef.current.x += velRef.current.x * dt;
            posRef.current.z += velRef.current.y * dt;
            const moveYaw = Math.atan2(velRef.current.x, velRef.current.y);
            turnDelta = shortestAngleDelta(yawRef.current, moveYaw);
            yawRef.current += turnDelta * Math.min(1, dt * 10.5);
            phaseRef.current = 'walking_loop';
          }

          // Bridge & Ocean Pier Elevation + Authoritative Solid OBB/Circle + Water Boundary Collision Resolution!
          const bridgeInfo = evaluateBridgeElevation(posRef.current, bridges, true);
          const inBridgeLane = bridgeInfo.onBridge || isInBridgeCorridor(posRef.current, bridges);
          const colliders = destLm?.colliders ?? [];
          const waterZones = destLm?.waterZones ?? [];
          // Use ONLY exact OBB/circle colliders when authored (prevents inflated AABB invisible walls around rotated buildings & archways!)
          const fallbackBoxes = colliders.length === 0 ? obstaclesRef.current : [];
          const beforeX = posRef.current.x;
          const beforeZ = posRef.current.z;
          let hitSolid = false;
          const petRadius = 0.36;
          if (!bridgeInfo.onBridge) {
            for (let pass = 0; pass < 4; pass++) {
              if (!inBridgeLane) {
                for (const wz of waterZones) {
                  if (pushOutOfWaterZone(posRef.current, wz, petRadius)) {
                    hitSolid = true;
                  }
                }
              }
              for (const col of colliders) {
                if (pushOutOfCollider(posRef.current, col, petRadius)) {
                  hitSolid = true;
                }
              }
              for (const box of fallbackBoxes) {
                if (pushOutOfBox(posRef.current, box, petRadius)) {
                  hitSolid = true;
                }
              }
              if (pushOutOfDynamicProps(posRef.current, petRadius, null)) {
                hitSolid = true;
              }
              for (const npc of npcsRuntimeRef.current) {
                const dx = posRef.current.x - npc.pos.x;
                const dz = posRef.current.z - npc.pos.z;
                const d = Math.hypot(dx, dz);
                const minD = 0.68;
                if (d < minD && d > 1e-4) {
                  posRef.current.x += (dx / d) * (minD - d);
                  posRef.current.z += (dz / d) * (minD - d);
                  hitSolid = true;
                }
              }
            }
          }

          if (hitSolid && exploreTargetRef.current && moving) {
            const movedDist = Math.hypot(posRef.current.x - beforeX, posRef.current.z - beforeZ);
            const dxT = exploreTargetRef.current.x - posRef.current.x;
            const dzT = exploreTargetRef.current.z - posRef.current.z;
            const lenT = Math.hypot(dxT, dzT) || 1;
            const sideX = (-dzT / lenT) * steerBiasRef.current;
            const sideZ = (dxT / lenT) * steerBiasRef.current;
            posRef.current.x += sideX * exploreSpeed * dt * 0.85;
            posRef.current.z += sideZ * exploreSpeed * dt * 0.85;
            if (!inBridgeLane) {
              for (const wz of waterZones) {
                pushOutOfWaterZone(posRef.current, wz, petRadius);
              }
            }
            for (const col of colliders) {
              pushOutOfCollider(posRef.current, col, petRadius);
            }
            for (const box of fallbackBoxes) {
              pushOutOfBox(posRef.current, box, petRadius);
            }
            pushOutOfDynamicProps(posRef.current, petRadius, null);
            if (movedDist < 0.005) {
              steerBiasRef.current = -steerBiasRef.current;
            }
          }

          clampDestinationWalkBounds(posRef.current, destRef.current);

          const bridgeGroundY = evaluateBridgeElevation(posRef.current, bridges, false).y;
          let sampledSurfaceY = 0;
          if (walkableSurfacesRef.current.length > 0) {
            groundRayOriginRef.current.set(posRef.current.x, 1.5, posRef.current.z);
            groundRaycasterRef.current.set(groundRayOriginRef.current, groundRayDownRef.current);
            groundRaycasterRef.current.far = 2.0;
            const gHits = groundRaycasterRef.current.intersectObjects(walkableSurfacesRef.current, false);
            for (const gh of gHits) {
              if (gh.point.y >= 0 && gh.point.y <= 0.45 && gh.point.y > sampledSurfaceY) {
                sampledSurfaceY = gh.point.y;
              }
            }
          }
          const groundY = Math.max(bridgeGroundY, sampledSurfaceY, 0.015);
          phaseTimerRef.current += dt;
          const speedRatio = Math.min(1.0, speed / exploreSpeed);
          if (moving) {
            const sprinting = speedRatio >= 0.80 && Boolean(actionsRef.current.run);
            switchClip(sprinting ? 'run' : 'walk', 0.16);
            if (sprinting && actionsRef.current.run) {
              actionsRef.current.run.timeScale = THREE.MathUtils.clamp(0.95 + speedRatio * 0.35, 0.95, 1.32);
            } else if (actionsRef.current.walk) {
              actionsRef.current.walk.timeScale = THREE.MathUtils.clamp(0.92 + speedRatio * 0.68, 0.92, 1.6);
            }
            stepVfxTimerRef.current += dt;
            if (stepVfxTimerRef.current >= (sprinting ? 0.22 : 0.34)) {
              stepVfxTimerRef.current = 0;
              pikuSfx.footstep(getSurfaceForDestination(destRef.current, bridgeInfo.onBridge), sprinting);
              spawnVfx('dust', new THREE.Vector3(posRef.current.x, groundY + 0.05, posRef.current.z), 1);
            }
            desiredY = groundY + (sprinting ? 0.045 : 0.028);
          } else if (phaseRef.current === 'celebrating') {
            switchClip(actionsRef.current.celebrate ? 'celebrate' : 'happy_bounce', 0.16);
            desiredY = groundY;
            if (phaseTimerRef.current > 2.2) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.25);
            }
          } else if (phaseRef.current === 'hopping') {
            switchClip(actionsRef.current.hop ? 'hop' : 'happy_bounce', 0.14);
            const cycle = (phaseTimerRef.current % 0.92) / 0.92;
            if (cycle < 0.16) {
              const c = Math.sin((cycle / 0.16) * Math.PI);
              desiredY = groundY;
              desiredScale.set(1 + 0.08 * c, 1 - 0.11 * c, 1 + 0.08 * c);
            } else if (cycle < 0.80) {
              const a = (cycle - 0.16) / 0.64;
              const arc = 4 * a * (1 - a);
              desiredY = groundY + arc * 0.44;
              const stretch = Math.sin(a * Math.PI);
              desiredScale.set(1 - 0.055 * stretch, 1 + 0.095 * stretch, 1 - 0.055 * stretch);
            } else {
              const l = Math.sin(((cycle - 0.80) / 0.20) * Math.PI);
              desiredY = groundY;
              desiredScale.set(1 + 0.09 * l, 1 - 0.12 * l, 1 + 0.09 * l);
            }
            if (phaseTimerRef.current > 1.88) {
              phaseRef.current = 'idle_center';
              phaseTimerRef.current = 0;
              switchClip('idle', 0.25);
            }
          } else if (phaseRef.current === 'stretching') {
            switchClip(actionsRef.current.stretch ? 'stretch' : 'idle', 0.18);
            desiredY = groundY;
            if (phaseTimerRef.current > 2.2) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.25);
            }
          } else if (phaseRef.current === 'surprised_react') {
            switchClip(actionsRef.current.surprised ? 'surprised' : 'wave', 0.12);
            desiredY = groundY;
            if (phaseTimerRef.current > 1.4) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.24);
            }
          } else if (phaseRef.current === 'playing_jump') {
            switchClip('happy_bounce', 0.16);
            jumpClockRef.current += dt;
            const raw = Math.sin(jumpClockRef.current * Math.PI * 2.5);
            if (raw > 0) {
              desiredY = groundY + Math.pow(raw, 0.78) * 0.34;
              desiredScale.set(1 - 0.04 * raw, 1 + 0.075 * raw, 1 - 0.04 * raw);
            } else {
              const sq = Math.abs(raw);
              desiredY = groundY;
              desiredScale.set(1 + 0.06 * sq, 1 - 0.08 * sq, 1 + 0.06 * sq);
            }
            if (phaseTimerRef.current > 2.0) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.25);
            }
          } else if (phaseRef.current === 'waving') {
            switchClip('wave', 0.16);
            desiredY = groundY;
            if (phaseTimerRef.current > 2.4) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.25);
            }
          } else if (phaseRef.current === 'running_loop') {
            switchClip(actionsRef.current.run ? 'run' : 'walk', 0.14);
            if (actionsRef.current.run) actionsRef.current.run.timeScale = 1.15;
            desiredY = groundY;
            stepVfxTimerRef.current += dt;
            if (stepVfxTimerRef.current >= 0.24) {
              stepVfxTimerRef.current = 0;
              spawnVfx('dust', new THREE.Vector3(posRef.current.x, groundY + 0.05, posRef.current.z), 1);
            }
            if (phaseTimerRef.current > 2.6) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.25);
            }
          } else if (phaseRef.current === 'rolling') {
            switchClip(actionsRef.current.roll ? 'roll' : 'happy_bounce', 0.14);
            const rBounce = Math.abs(Math.sin(phaseTimerRef.current * 4.5));
            desiredY = groundY + rBounce * 0.14;
            stepVfxTimerRef.current += dt;
            if (stepVfxTimerRef.current >= 0.30) {
              stepVfxTimerRef.current = 0;
              spawnVfx('dust', new THREE.Vector3(posRef.current.x, groundY + 0.05, posRef.current.z), 1);
            }
            if (phaseTimerRef.current > 2.2) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.24);
            }
          } else if (phaseRef.current === 'shaking') {
            switchClip(actionsRef.current.shake ? 'shake' : 'wave', 0.14);
            desiredY = groundY;
            if (phaseTimerRef.current > 2.0) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.24);
            }
          } else if (phaseRef.current === 'digging') {
            switchClip(actionsRef.current.dig ? 'dig' : 'eat', 0.14);
            desiredY = groundY;
            stepVfxTimerRef.current += dt;
            if (stepVfxTimerRef.current >= 0.22) {
              stepVfxTimerRef.current = 0;
              spawnVfx('dust', new THREE.Vector3(posRef.current.x, groundY + 0.06, posRef.current.z), 1);
            }
            if (phaseTimerRef.current > 2.4) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.24);
            }
          } else if (phaseRef.current === 'swimming') {
            switchClip(actionsRef.current.swim ? 'swim' : 'walk', 0.16);
            desiredY = groundY + 0.08 + Math.sin(phaseTimerRef.current * 4.0) * 0.05;
            if (phaseTimerRef.current > 2.4) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.24);
            }
          } else if (phaseRef.current === 'gliding') {
            switchClip(actionsRef.current.glide ? 'glide' : 'happy_bounce', 0.18);
            const lift = Math.min(1, phaseTimerRef.current / 0.35) * Math.min(1, Math.max(0, (2.6 - phaseTimerRef.current) / 0.35));
            desiredY = groundY + lift * (0.34 + Math.sin(phaseTimerRef.current * 4.2) * 0.08);
            if (phaseTimerRef.current > 2.6) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.24);
            }
          } else if (phaseRef.current === 'sad_react') {
            switchClip(actionsRef.current.sad ? 'sad' : 'idle', 0.20);
            desiredY = groundY;
            if (phaseTimerRef.current > 2.4) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.24);
            }
          } else if (phaseRef.current === 'shy_react') {
            switchClip(actionsRef.current.shy ? 'shy' : 'idle', 0.18);
            desiredY = groundY;
            if (phaseTimerRef.current > 2.4) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.24);
            }
          } else if (phaseRef.current === 'angry_react') {
            switchClip(actionsRef.current.angry ? 'angry' : 'wave', 0.14);
            desiredY = groundY;
            if (phaseTimerRef.current > 2.2) {
              phaseRef.current = 'idle_center';
              switchClip('idle', 0.24);
            }
          } else if (phaseRef.current === 'walking_loop') {
            phaseRef.current = 'idle_center';
            switchClip('idle', 0.22);
            if (actionsRef.current.walk) actionsRef.current.walk.timeScale = 1.0;
            desiredY = groundY;
          } else {
            switchClip('idle', 0.24);
            if (actionsRef.current.walk) actionsRef.current.walk.timeScale = 1.0;
            desiredY = groundY;
          }

          const targetPitch = moving ? 0.065 * speedRatio : 0.0;
          const targetRoll = moving ? THREE.MathUtils.clamp(-turnDelta * 0.16, -0.10, 0.10) : 0.0;
          leanPitchRef.current += (targetPitch - leanPitchRef.current) * Math.min(1, dt * 10);
          leanRollRef.current += (targetRoll - leanRollRef.current) * Math.min(1, dt * 10);
        }

        // Keep upright posture cleanly level when seated on a bench/chair (vehicles apply their own natural banking/wave tilt!)
        if (isSeatedNow && !ridingVehicleRef.current) {
          leanPitchRef.current += (0 - leanPitchRef.current) * Math.min(1, dt * 12);
          leanRollRef.current += (0 - leanRollRef.current) * Math.min(1, dt * 12);
        }

        holder.position.x = posRef.current.x;
        holder.position.z = posRef.current.z;
        holder.position.y += (desiredY - holder.position.y) * Math.min(1, dt * 14);
        holder.rotation.set(leanPitchRef.current, yawRef.current, leanRollRef.current, 'YXZ');
        holder.scale.lerp(desiredScale, Math.min(1, dt * 14));

        // Position held 3D Latte Mug OR Starlight Berry Popsicle cleanly in companion's paws!
        const isPopsicleOrder = actInt?.spec?.iconKey === 'popsicle_stand';
        if (heldMugRef.current) {
          heldMugRef.current.visible = holdingMug && !isPopsicleOrder;
          if (holdingMug && !isPopsicleOrder) {
            const f = yawRef.current;
            const sipWave = Math.sin(t * 3.4);
            const sipRaise = actInt?.kind === 'coffee_sipping' ? Math.max(0, sipWave) * 0.085 : Math.sin(t * 7.0) * 0.012;
            const mugBaseY = isSeatedNow ? 0.27 : 0.34;
            heldMugRef.current.position.set(
              holder.position.x + Math.sin(f) * 0.26,
              holder.position.y + mugBaseY + sipRaise,
              holder.position.z + Math.cos(f) * 0.26,
            );
            heldMugRef.current.rotation.y = f + 0.4;
          }
        }
        if (heldPopsicleRef.current) {
          heldPopsicleRef.current.visible = holdingMug && isPopsicleOrder;
          if (holdingMug && isPopsicleOrder) {
            const f = yawRef.current;
            const lickWave = Math.sin(t * 3.8);
            const lickRaise = actInt?.kind === 'coffee_sipping' ? Math.max(0, lickWave) * 0.08 : Math.sin(t * 7.0) * 0.012;
            const popBaseY = isSeatedNow ? 0.31 : 0.38;
            heldPopsicleRef.current.position.set(
              holder.position.x + Math.sin(f) * 0.26,
              holder.position.y + popBaseY + lickRaise,
              holder.position.z + Math.cos(f) * 0.26,
            );
            heldPopsicleRef.current.rotation.set(0.18, f, 0.14);
          }
        }

        if (waypointRingRef.current && waypointRingRef.current.visible) {
          const ps = 0.92 + Math.sin(t * 7.5) * 0.16;
          waypointRingRef.current.scale.set(ps, ps, 1);
        }

        // 3. Animate Coffee / Treat Shop NPC Baristas (wave warmly when companion walks near!)
        for (const bar of baristasRuntimeRef.current) {
          if (bar.mixer) bar.mixer.update(dt);
          updateCharacterBlinkRig(bar.blinkRig, dt, bar.currentClip);
          const dBar = Math.hypot(posRef.current.x - bar.spec.pos[0], posRef.current.z - bar.spec.pos[1]);
          if (dBar < 4.0 && bar.waveTimer <= 0) {
            bar.waveTimer = 2.6;
          }
          let barClip: AnimationClipName = 'idle';
          if (bar.waveTimer > 0) {
            bar.waveTimer -= dt;
            barClip = 'wave';
          }
          if (bar.currentClip !== barClip) {
            const nextA = bar.actions[barClip] ?? bar.actions.idle;
            const prevA = bar.actions[bar.currentClip];
            if (nextA) {
              if (prevA && prevA !== nextA) prevA.fadeOut(0.22);
              nextA.reset().fadeIn(0.22).play();
              bar.currentClip = barClip;
            }
          }
        }

        // 3c. Animate deployed 3D Adventure Kit props, Brass Lantern glow, Radar Arrow & Shovel dig timer!
        if (deployedPopAnimsRef.current.length > 0) {
          for (let i = deployedPopAnimsRef.current.length - 1; i >= 0; i--) {
            const anim = deployedPopAnimsRef.current[i];
            anim.age += dt;
            const p = Math.min(1, anim.age / 0.48);
            const overshoot = p < 0.72 ? (p / 0.72) * 1.12 : 1.12 - ((p - 0.72) / 0.28) * 0.12;
            anim.obj.scale.setScalar(anim.targetScale * Math.max(0.04, overshoot));
            if (p >= 1) {
              anim.obj.scale.setScalar(anim.targetScale);
              deployedPopAnimsRef.current.splice(i, 1);
            }
          }
        }
        if (kitLanternLightRef.current) {
          if (kitLanternTimerRef.current > 0) {
            kitLanternTimerRef.current = Math.max(0, kitLanternTimerRef.current - dt);
            kitLanternLightRef.current.position.set(posRef.current.x, posRef.current.y + 1.35, posRef.current.z);
            kitLanternLightRef.current.intensity = (2.8 + Math.sin(t * 7.2) * 0.45) * Math.min(1, kitLanternTimerRef.current * 0.8);
          } else {
            kitLanternLightRef.current.intensity = 0;
          }
        }
        if (kitRadarGroupRef.current) {
          if (kitRadarTimerRef.current > 0 && kitRadarTargetRef.current) {
            kitRadarTimerRef.current = Math.max(0, kitRadarTimerRef.current - dt);
            kitRadarGroupRef.current.visible = true;
            kitRadarGroupRef.current.position.set(posRef.current.x, posRef.current.y + 0.08, posRef.current.z);
            const angToTarget = Math.atan2(
              kitRadarTargetRef.current.x - posRef.current.x,
              kitRadarTargetRef.current.z - posRef.current.z,
            );
            kitRadarGroupRef.current.rotation.y = angToTarget;
            const pulse = 1.0 + Math.sin(t * 6.5) * 0.1;
            kitRadarGroupRef.current.scale.set(pulse, 1, pulse);
          } else {
            kitRadarGroupRef.current.visible = false;
          }
        }
        if (kitDigTimerRef.current > 0) {
          kitDigTimerRef.current = Math.max(0, kitDigTimerRef.current - dt);
          if (currentClipRef.current !== 'dig') {
            switchClip('dig', 0.16);
          }
          if (Math.random() < dt * 7) {
            spawnVfx('dust', new THREE.Vector3(posRef.current.x, posRef.current.y + 0.08, posRef.current.z), 1);
          }
        }

        // 3b. Animate real running 3D Fountain water jets, cascading spray droplets & expanding basin ripples!
        for (const ffx of fountainFxRuntimeRef.current) {
          const s = ffx.scale;
          ffx.ripples.forEach((rm, ri) => {
            const phase = (t * 0.65 + ri * 0.5) % 1.0;
            const rScale = 0.32 + phase * 0.92;
            rm.scale.set(rScale, rScale, 1);
            (rm.material as THREE.MeshBasicMaterial).opacity = (1.0 - phase) * 0.68;
          });
          ffx.arcs.forEach((am, ai) => {
            const pulse = 0.88 + Math.sin(t * 9.5 + ai * 1.1) * 0.14;
            am.scale.set(pulse, 1.0, pulse);
          });
          const posArr = ffx.drops.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < posArr.count; i++) {
            const ang = ffx.dropSeeds[i * 3];
            const phaseOff = ffx.dropSeeds[i * 3 + 1];
            const tier = ffx.dropSeeds[i * 3 + 2];
            const u = (t * (tier > 0.5 ? 0.95 : 0.78) + phaseOff) % 1.0;
            if (tier > 0.5) {
              // Upper finial spray arcing smoothly into Tier-2 bowl
              const r = (0.05 + u * 0.72) * s;
              const y = (3.55 + Math.sin(u * Math.PI) * 0.68 - u * 0.45) * s;
              posArr.setXYZ(i, Math.cos(ang) * r, y, Math.sin(ang) * r);
            } else {
              // Lower tier cascade spilling gracefully into the main turquoise pool
              const r = (1.28 + u * 0.96) * s;
              const y = (2.10 + Math.sin(u * Math.PI) * 0.24 - u * 1.38) * s;
              posArr.setXYZ(i, Math.cos(ang) * r, y, Math.sin(ang) * r);
            }
          }
          posArr.needsUpdate = true;
        }

        // 4. Animate real 3D Blender items & build prioritized context-aware Interact target!
        let nearestTarget: NearbyWorldTarget = { kind: null, label: 'Track Nearest', emoji: '🧭' };
        let nearestDist = Infinity;
        let closestFarDist = Infinity;

        if (ridingVehicleRef.current) {
          const rv = ridingVehicleRef.current;
          nearestTarget = {
            kind: 'dismount',
            id: rv.spec.id,
            label:
              rv.spec.kind === 'balloon'
                ? balloonLandingRef.current
                  ? 'Landing Gently...'
                  : 'Land & Hop Out'
                : rv.spec.kind === 'rowboat'
                  ? 'Dock & Hop Out'
                  : 'Hop Off Scooter',
            emoji: rv.spec.kind === 'balloon' ? '🪂' : rv.spec.kind === 'rowboat' ? '⚓' : '🚶',
          };
          nearestDist = 0;
        } else if (isSeatedNow) {
          nearestTarget = {
            kind: 'stand_up',
            label:
              actInt?.kind === 'lying_in_tent'
                ? 'Exit Camping Tent'
                : actInt?.kind === 'coffee_sipping'
                  ? `Stand Up (Sipping ${actInt.spec.drinkName ?? 'Coffee'})`
                  : 'Stand Up',
            emoji: '🧍',
          };
          nearestDist = 0;
        } else {
          // Check nearby Rideable 3D Vehicles first (Scooter, Wooden Rowboat, Hot-Air Balloon!)
          for (const veh of vehiclesRuntimeRef.current) {
            const d = Math.hypot(posRef.current.x - veh.pos.x, posRef.current.z - veh.pos.z);
            if (d <= veh.spec.interactRadius && d < nearestDist) {
              nearestDist = d;
              const verb = veh.spec.kind === 'balloon' ? 'Fly' : veh.spec.kind === 'rowboat' ? 'Board' : 'Ride';
              nearestTarget = {
                kind: 'vehicle',
                id: veh.spec.id,
                label: `${verb} ${veh.spec.name}`,
                emoji: veh.spec.emoji,
              };
            }
          }
          pickupNodesRef.current.forEach((entry) => {
            if (entry.collected) return;
            entry.modelWrap.position.y = 0.16 + Math.sin(t * 3.0 + entry.spec.pos[0]) * 0.06;
            entry.modelWrap.rotation.y += dt * 1.35;
            const d = Math.hypot(posRef.current.x - entry.spec.pos[0], posRef.current.z - entry.spec.pos[1]);
            if (d < closestFarDist) closestFarDist = d;
            if (d < 1.05) {
              triggerCollectPickup(entry);
            } else if (d < 2.35 && d < nearestDist) {
              nearestDist = d;
              nearestTarget = { kind: 'pickup', id: entry.spec.id, label: `Pick Up ${entry.spec.name}`, emoji: entry.spec.emoji };
            }
          });

          // Animate pulsing golden sparkle rings on undug 3D X-marked Buried Treasure Mounds!
          for (const ds of digSpotsRuntimeRef.current) {
            if (ds.dug) continue;
            const ps = 0.92 + Math.sin(t * 4.2 + ds.spec.pos[0]) * 0.14;
            ds.ring.scale.set(ps, ps, 1);
            (ds.ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 4.2 + ds.spec.pos[1]) * 0.25;
            const d = Math.hypot(posRef.current.x - ds.spec.pos[0], posRef.current.z - ds.spec.pos[1]);
            if (d < closestFarDist) closestFarDist = d;
            if (d <= 2.85 && d < nearestDist) {
              nearestDist = d;
              nearestTarget = { kind: 'dig_spot', id: ds.spec.id, label: 'Dig Buried Spot', emoji: '⛏️' };
            }
          }

          // Check nearby Deployed Kit Props (Camping Tent, Picnic Blanket, Beach Umbrella!)
          for (const dp of deployedPropsRuntimeRef.current) {
            const d = Math.hypot(posRef.current.x - dp.pos.x, posRef.current.z - dp.pos.z);
            if (d <= dp.radius && d < nearestDist) {
              nearestDist = d;
              nearestTarget = {
                kind: 'landmark',
                id: `deployed_${dp.toolId}`,
                label: dp.label,
                emoji: dp.emoji,
              };
            }
          }

          // Check nearby 3D Partner Pavilions (Box Post Office, Pinecone Library, Deepgram Radio, Fly.io Skyport, WorkOS Gatehouse)
          for (const pp of partnerPlaceRuntimeRef.current) {
            const d = Math.hypot(posRef.current.x - pp.pos.x, posRef.current.z - pp.pos.z);
            if (d <= pp.spec.interactRadius && d < nearestDist) {
              nearestDist = d;
              nearestTarget = {
                kind: 'partner_place',
                id: pp.spec.id,
                label: `Visit ${pp.spec.placeName}`,
                emoji: '🏛️',
              };
            }
          }

          // Check nearby Social World Props (Photo Booth, Campfire Ring, Community Noticeboard)
          for (const sp of socialPropsRuntimeRef.current) {
            const d = Math.hypot(posRef.current.x - sp.pos.x, posRef.current.z - sp.pos.z);
            if (d <= sp.spec.interactRadius && d < nearestDist) {
              nearestDist = d;
              nearestTarget = {
                kind: 'social_prop',
                id: sp.spec.id,
                label: sp.spec.actionLabel,
                emoji: sp.spec.emoji,
              };
            }
          }

          // Check nearby interactive world landmarks (Coffee Shops, Benches/Tables/Loungers, Locked Houses, Giant Mushrooms, Trees, Signposts!)
          for (const lmSpec of interactables) {
            const d = Math.hypot(posRef.current.x - lmSpec.pos[0], posRef.current.z - lmSpec.pos[1]);
            if (d <= lmSpec.radius && d < nearestDist) {
              nearestDist = d;
              nearestTarget = {
                kind: 'landmark',
                id: lmSpec.id,
                landmarkKind: lmSpec.kind,
                label: lmSpec.label,
                emoji: lmSpec.emoji,
              };
            }
          }
        }

        // Report live player pose to external multiplayer heartbeat ref (zero React re-renders)
        if (playerPoseOutRef.current) {
          playerPoseOutRef.current.current = {
            x: Math.round(posRef.current.x * 100) / 100,
            z: Math.round(posRef.current.z * 100) / 100,
            yaw: Math.round(yawRef.current * 100) / 100,
            animationClip: currentClipRef.current,
          };
        }

        // 5. Animate roaming / live-synced real Companion players & check nearby encounter!
        for (const npc of npcsRuntimeRef.current) {
          if (npc.mixer) npc.mixer.update(dt);
          updateCharacterBlinkRig(npc.blinkRig, dt, npc.currentClip);
          if (npc.cooldown > 0) npc.cooldown -= dt;

          const livePeer = npc.spec.companionId
            ? livePeersRef.current.find((p) => p.companionId === npc.spec.companionId && p.isOnline)
            : undefined;

          const distToPlayer = Math.hypot(posRef.current.x - npc.pos.x, posRef.current.z - npc.pos.z);
          if (distToPlayer < closestFarDist) closestFarDist = distToPlayer;
          if (!isSeatedNow && distToPlayer < 1.35 && npc.cooldown <= 0) {
            triggerGreetNpc(npc, false);
          } else if (!isSeatedNow && distToPlayer < 2.6 && distToPlayer < nearestDist) {
            nearestDist = distToPlayer;
            nearestTarget = {
              kind: 'npc',
              id: npc.spec.id,
              label: livePeer ? `Meet ${npc.spec.name} (Online)` : `Say Hi to ${npc.spec.name}`,
              emoji: '👋',
            };
          }

          let npcClip: AnimationClipName = 'idle';
          if (npc.waveTimer > 0) {
            npc.waveTimer -= dt;
            npcClip = 'wave';
            const facePlayer = Math.atan2(posRef.current.x - npc.pos.x, posRef.current.z - npc.pos.z);
            npc.yaw += shortestAngleDelta(npc.yaw, facePlayer) * Math.min(1, dt * 8);
          } else if (livePeer) {
            // If the remote player hasn't moved away from the default entrance yet, keep them at their spread-out scenic spot
            // so newly arrived players never stack on top of each other or on top of you!
            const peerAtOrigin = Math.hypot(livePeer.x, livePeer.z) < 2.2;
            const targetX = peerAtOrigin ? npc.homePos.x : THREE.MathUtils.clamp(livePeer.x, -88.0, 88.0);
            const targetZ = peerAtOrigin ? npc.homePos.z : THREE.MathUtils.clamp(livePeer.z, -88.0, 88.0);
            npc.targetPos.set(targetX, 0, targetZ);
            const dx = npc.targetPos.x - npc.pos.x;
            const dz = npc.targetPos.z - npc.pos.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.14) {
              npcClip = d > 3.2 ? 'run' : 'walk';
              const step = Math.min(d, (d > 3.2 ? 4.4 : 2.6) * dt);
              npc.pos.x += (dx / d) * step;
              npc.pos.z += (dz / d) * step;
              const moveYaw = Math.atan2(dx, dz);
              npc.yaw += shortestAngleDelta(npc.yaw, moveYaw) * Math.min(1, dt * 8);
            } else {
              const synced = (livePeer.animationClip || 'idle') as AnimationClipName;
              npcClip = npc.actions[synced] ? synced : 'idle';
              npc.yaw += shortestAngleDelta(npc.yaw, livePeer.yaw) * Math.min(1, dt * 7);
            }
          } else {
            const dx = npc.targetPos.x - npc.pos.x;
            const dz = npc.targetPos.z - npc.pos.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.14) {
              npc.waitTimer -= dt;
              if (npc.waitTimer <= 0) {
                const ang = Math.random() * Math.PI * 2;
                const rad = 2.0 + Math.random() * 7.5;
                npc.targetPos.set(
                  THREE.MathUtils.clamp(npc.homePos.x + Math.cos(ang) * rad, -74.0, 74.0),
                  0,
                  THREE.MathUtils.clamp(npc.homePos.z + Math.sin(ang) * rad, -74.0, 74.0),
                );
                npc.waitTimer = 2.2 + Math.random() * 2.6;
              }
            } else {
              npcClip = 'walk';
              const step = Math.min(d, 0.72 * dt);
              npc.pos.x += (dx / d) * step;
              npc.pos.z += (dz / d) * step;
              if (!isInBridgeCorridor(npc.pos, bridges)) {
                for (const wz of destLm?.waterZones ?? []) {
                  pushOutOfWaterZone(npc.pos, wz, 0.45);
                }
              }
              for (const col of destLm?.colliders ?? []) {
                pushOutOfCollider(npc.pos, col, 0.38);
              }
              for (const box of obstaclesRef.current) {
                pushOutOfBox(npc.pos, box, 0.36);
              }
              const moveYaw = Math.atan2(dx, dz);
              npc.yaw += shortestAngleDelta(npc.yaw, moveYaw) * Math.min(1, dt * 6);
            }
          }

          // Prevent peers from overlapping or bleeding into other peers or the local player
          const MIN_PEER_GAP = 1.9;
          for (const other of npcsRuntimeRef.current) {
            if (other === npc) continue;
            const sx = npc.pos.x - other.pos.x;
            const sz = npc.pos.z - other.pos.z;
            const sd = Math.hypot(sx, sz);
            if (sd < MIN_PEER_GAP) {
              const ang = sd > 0.01 ? Math.atan2(sz, sx) : (npc.spec.id.charCodeAt(0) % 7) * 0.9;
              const push = (MIN_PEER_GAP - sd) * 0.52;
              npc.pos.x += Math.cos(ang) * push;
              npc.pos.z += Math.sin(ang) * push;
            }
          }
          const MIN_PLAYER_GAP = 1.35;
          const px = npc.pos.x - posRef.current.x;
          const pz = npc.pos.z - posRef.current.z;
          const pd = Math.hypot(px, pz);
          if (pd < MIN_PLAYER_GAP && pd > 0.001) {
            const push = (MIN_PLAYER_GAP - pd) * 0.45;
            npc.pos.x += (px / pd) * push;
            npc.pos.z += (pz / pd) * push;
          }

          if (npc.currentClip !== npcClip) {
            const nextA = npc.actions[npcClip] ?? npc.actions.idle;
            const prevA = npc.actions[npc.currentClip];
            if (nextA) {
              if (prevA && prevA !== nextA) prevA.fadeOut(0.22);
              nextA.reset().fadeIn(0.22).play();
              npc.currentClip = npcClip;
            }
          }
          const npcBridgeY = evaluateBridgeElevation(npc.pos, bridges, false).y;
          let npcSurfY = 0;
          if (walkableSurfacesRef.current.length > 0) {
            groundRayOriginRef.current.set(npc.pos.x, 1.5, npc.pos.z);
            groundRaycasterRef.current.set(groundRayOriginRef.current, groundRayDownRef.current);
            groundRaycasterRef.current.far = 2.0;
            const nHits = groundRaycasterRef.current.intersectObjects(walkableSurfacesRef.current, false);
            for (const nh of nHits) {
              if (nh.point.y >= 0 && nh.point.y <= 0.45 && nh.point.y > npcSurfY) {
                npcSurfY = nh.point.y;
              }
            }
          }
          const npcGroundY = Math.max(npcBridgeY, npcSurfY, 0.015) + (npcClip === 'walk' ? 0.025 : 0);
          npc.group.position.set(npc.pos.x, npcGroundY, npc.pos.z);
          npc.group.rotation.y = npc.yaw;
        }

        if (!nearestTarget.kind && Number.isFinite(closestFarDist)) {
          nearestTarget.label = `Track Nearest (${Math.round(closestFarDist)}m)`;
        }

        const nKey = `${nearestTarget.kind ?? 'none'}:${nearestTarget.id ?? ''}:${nearestTarget.label}`;
        if (lastNearbyIdRef.current !== nKey) {
          lastNearbyIdRef.current = nKey;
          onNearbyRef.current?.(nearestTarget);
        }

        // 6. Cinematic Spring-Damped 3rd-Person Adventure Camera (Orbit + Pitch + Zoom + Look-Ahead + Vehicle & Cozy Sit Framing!)
        const activeRide = ridingVehicleRef.current;
        const isCozyMoment = !activeRide && (isSeatedNow || actInt?.kind === 'coffee_order');
        const effectiveTargetDist =
          activeRide?.spec.kind === 'balloon'
            ? Math.max(targetCamDistRef.current, 10.2)
            : activeRide?.spec.kind === 'rowboat'
              ? Math.max(targetCamDistRef.current, 6.2)
              : activeRide?.spec.kind === 'scooter'
                ? Math.max(targetCamDistRef.current, 5.8)
                : isCozyMoment
                  ? Math.min(targetCamDistRef.current, 3.65)
                  : targetCamDistRef.current;
        const effectiveTargetPitch =
          activeRide?.spec.kind === 'balloon'
            ? 0.24
            : isCozyMoment
              ? 0.27
              : targetCamPitchRef.current;

        camOrbitYawRef.current += (targetCamOrbitYawRef.current - camOrbitYawRef.current) * Math.min(1, dt * 10);
        camPitchRef.current += (effectiveTargetPitch - camPitchRef.current) * Math.min(1, dt * 8);
        camDistRef.current += (effectiveTargetDist - camDistRef.current) * Math.min(1, dt * 7);

        // Smooth gentle look-ahead in movement direction so you see more of the scenic 90m open world ahead!
        camLookAheadRef.current.x += (velRef.current.x * 0.28 - camLookAheadRef.current.x) * Math.min(1, dt * 4.5);
        camLookAheadRef.current.y += (velRef.current.y * 0.28 - camLookAheadRef.current.y) * Math.min(1, dt * 4.5);

        const orb = camOrbitYawRef.current;
        const pitch = camPitchRef.current;
        const dist = camDistRef.current;
        const horiz = Math.cos(pitch) * dist;
        const lookYOff = activeRide?.spec.kind === 'balloon' ? 2.15 : 0.72;
        const camHeight = Math.max(0.75, holder.position.y + lookYOff + Math.sin(pitch) * dist);

        desiredLookAt.set(
          holder.position.x + camLookAheadRef.current.x,
          holder.position.y + lookYOff,
          holder.position.z + camLookAheadRef.current.y,
        );
        camCurrentLookRef.current.lerp(desiredLookAt, Math.min(1, dt * 9.0));

        desiredCamPos.set(
          camCurrentLookRef.current.x + Math.sin(orb) * horiz,
          camHeight,
          camCurrentLookRef.current.z + Math.cos(orb) * horiz,
        );
        camera.position.lerp(desiredCamPos, Math.min(1, dt * 8.5));
        camera.lookAt(camCurrentLookRef.current);

        // Animate Shared Campfire Ring flickering flames, warm light & rising golden embers!
        for (const sp of socialPropsRuntimeRef.current) {
          if (sp.spec.kind === 'campfire') {
            if (sp.flameOuter) {
              const f1 = 0.92 + Math.sin(t * 11.5 + sp.pos.x) * 0.14;
              const f2 = 0.94 + Math.cos(t * 14.0 + sp.pos.z) * 0.16;
              sp.flameOuter.scale.set(f1, f2 * 1.08, f1);
              sp.flameOuter.rotation.y = Math.sin(t * 5.2) * 0.22;
            }
            if (sp.flameInner) {
              const fi = 0.88 + Math.sin(t * 16.5) * 0.18;
              sp.flameInner.scale.set(fi, fi * 1.15, fi);
            }
            if (sp.fireLight) {
              sp.fireLight.intensity = 1.9 + Math.sin(t * 13.0) * 0.35 + Math.cos(t * 7.5) * 0.2;
            }
            sp.emberTimer += dt;
            if (sp.emberTimer >= 0.42) {
              sp.emberTimer = 0;
              spawnVfx(
                'sparkle',
                new THREE.Vector3(sp.pos.x + (Math.random() - 0.5) * 0.35, 0.75, sp.pos.z + (Math.random() - 0.5) * 0.35),
                1,
              );
            }
          }
        }

        // Gently pulse Partner Pavilion welcome ring & float Skyport Balloon
        for (const pp of partnerPlaceRuntimeRef.current) {
          if (pp.beaconRing) {
            const s = 1.0 + Math.sin(t * 2.6) * 0.05;
            pp.beaconRing.scale.set(s, s, 1);
          }
          if (pp.floatingNode) {
            pp.floatingNode.position.y = (pp.floatingNode.userData.baseY ?? pp.floatingNode.position.y) + Math.sin(t * 1.9) * 0.06;
          }
        }

        // Animate Ambient Biome Weather VFX (Blossom Petals, Fireflies, Seafoam, Steam, Rain, Snow, Autumn Leaves)
        const wPts = weatherPointsRef.current;
        const wSeeds = weatherSeedsRef.current;
        if (wPts && wSeeds) {
          const wMode = weatherModeRef.current;
          const dId = destRef.current;
          const resolvedKind: 'petal' | 'firefly' | 'seafoam' | 'steam' | 'rain' | 'snow' | 'leaf' =
            wMode === 'rain'
              ? 'rain'
              : wMode === 'snow'
                ? 'snow'
                : wMode === 'autumn'
                  ? 'leaf'
                  : dId === 'forest'
                    ? 'firefly'
                    : dId === 'beach'
                      ? 'seafoam'
                      : dId === 'cafe'
                        ? 'steam'
                        : dId === 'park'
                          ? 'petal'
                          : 'firefly';

          wPts.visible =
            dId !== 'bakery_interior' &&
            dId !== 'crystal_cave' &&
            (wMode !== 'sunny' || dId === 'park' || dId === 'beach' || dId === 'forest' || dId === 'hotsprings');
          const wMat = wPts.material as THREE.PointsMaterial;
          if (activeWeatherKindRef.current !== resolvedKind) {
            activeWeatherKindRef.current = resolvedKind;
            if (!weatherTexCacheRef.current[resolvedKind]) {
              weatherTexCacheRef.current[resolvedKind] = createWeatherSpriteTexture(resolvedKind);
            }
            wMat.map = weatherTexCacheRef.current[resolvedKind];
            wMat.size =
              resolvedKind === 'rain'
                ? 0.56
                : resolvedKind === 'steam'
                  ? 0.96
                  : resolvedKind === 'leaf'
                    ? 0.48
                    : resolvedKind === 'petal'
                      ? 0.38
                      : resolvedKind === 'snow'
                        ? 0.36
                        : 0.34;
            wMat.opacity =
              resolvedKind === 'steam'
                ? 0.46
                : resolvedKind === 'rain'
                  ? 0.78
                  : resolvedKind === 'firefly'
                    ? 0.95
                    : 0.88;
            wMat.needsUpdate = true;
          }

          if (wPts.visible) {
            const pArr = wPts.geometry.attributes.position as THREE.BufferAttribute;
            const cx = holder.position.x;
            const cy = holder.position.y;
            const cz = holder.position.z;
            for (let i = 0; i < pArr.count; i++) {
              let x = pArr.getX(i);
              let y = pArr.getY(i);
              let z = pArr.getZ(i);
              const ph = wSeeds[i * 4];
              const spd = wSeeds[i * 4 + 1];
              const drift = wSeeds[i * 4 + 2];

              if (resolvedKind === 'rain') {
                y -= dt * 11.5 * spd;
                x -= dt * 1.4;
              } else if (resolvedKind === 'snow') {
                y -= dt * 1.45 * spd;
                x += Math.sin(t * 1.4 + ph) * dt * 0.95;
                z += Math.cos(t * 1.2 + ph) * dt * 0.75;
              } else if (resolvedKind === 'leaf') {
                y -= dt * 1.65 * spd;
                x += Math.sin(t * 2.1 + ph) * dt * 1.85 + dt * 0.75;
                z += Math.cos(t * 1.7 + ph) * dt * 1.25;
              } else if (resolvedKind === 'petal') {
                y -= dt * 0.95 * spd;
                x += Math.sin(t * 1.6 + ph) * dt * 1.15 + dt * 0.45;
                z += Math.cos(t * 1.3 + ph) * dt * 0.85;
              } else if (resolvedKind === 'steam') {
                y += dt * 0.55 * spd;
                x += Math.sin(t * 0.9 + ph) * dt * 0.35;
              } else if (resolvedKind === 'seafoam') {
                y += Math.sin(t * 2.2 + ph) * dt * 0.32;
                x += dt * 0.65 * spd;
                z += Math.cos(t * 1.5 + ph) * dt * 0.4;
              } else {
                y += Math.sin(t * 1.9 + ph) * dt * 0.42;
                x += Math.cos(t * 1.1 + ph) * dt * 0.55 * drift;
                z += Math.sin(t * 1.3 + ph) * dt * 0.55 * drift;
              }

              if (x < cx - 16) x += 32;
              else if (x > cx + 16) x -= 32;
              if (z < cz - 16) z += 32;
              else if (z > cz + 16) z -= 32;
              const minY = Math.max(0.25, cy - 2.0);
              const maxY = cy + 11.5;
              if (y < minY) y = maxY;
              else if (y > maxY) y = minY;

              pArr.setXYZ(i, x, y, z);
            }
            pArr.needsUpdate = true;
          }
        }

        if (keyLightRef.current) {
          keyLightRef.current.position.set(holder.position.x + 6.5, 11.5, holder.position.z + 7.5);
          keyLightRef.current.target.position.set(holder.position.x, holder.position.y, holder.position.z);
        }
        motes.visible = true;
      }

      const posAttr = motes.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + dt * 0.08;
        if (y > 2.4) y = 0.3;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      // Animate live 3D VFX Sprite Particles (Hearts, Sleep Zzz, Golden Sparkles, Dust Puffs)
      if (vfxGroupRef.current && vfxListRef.current.length > 0) {
        const list = vfxListRef.current;
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i];
          p.age += dt;
          if (p.age >= p.life) {
            vfxGroupRef.current.remove(p.sprite);
            (p.sprite.material as THREE.SpriteMaterial).dispose();
            list.splice(i, 1);
            continue;
          }
          const u = p.age / p.life;
          p.sprite.position.addScaledVector(p.vel, dt);
          if (p.kind === 'heart' || p.kind === 'zzz' || p.kind === 'bubble') {
            p.sprite.position.x += Math.sin(t * (p.kind === 'bubble' ? 2.6 : 4.0) + p.swayPhase) * 0.16 * dt;
          } else if (p.kind === 'sparkle') {
            p.vel.y -= 1.8 * dt;
          }
          const popScale = u < 0.2 ? 0.35 + (u / 0.2) * 0.65 : 1.0 + u * 0.25;
          p.sprite.scale.setScalar(p.baseScale * popScale);
          (p.sprite.material as THREE.SpriteMaterial).opacity = u > 0.6 ? Math.max(0, 1 - (u - 0.6) / 0.4) : 0.95;
        }
      }

      const curRestKind: 'tent' | 'bed' | null =
        activeInteractionRef.current?.kind === 'lying_in_tent'
          ? 'tent'
          : phaseRef.current === 'sleeping_in_bed'
            ? 'bed'
            : null;
      if (curRestKind !== lastRestKindRef.current) {
        lastRestKindRef.current = curRestKind;
        onRestStateChangeRef.current?.({ active: curRestKind !== null, kind: curRestKind });
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      loadedRoomKeyRef.current = '';
      loadedEnvUrlRef.current = '';
      loadedWorldPopKeyRef.current = '';
      loadedBaristaDestRef.current = '';
      loadedFountainDestRef.current = '';
      loadedVehiclesDestRef.current = '';
      vehiclesRuntimeRef.current = [];
      ridingVehicleRef.current = null;
      pendingVehicleRef.current = null;
      balloonLandingRef.current = false;
      loadedSocialDestRef.current = '';
      socialPropsRuntimeRef.current = [];
      pendingSocialPropRef.current = null;
      loadedPartnerDestRef.current = '';
      partnerPlaceRuntimeRef.current = [];
      pendingPartnerPlaceRef.current = null;
      npcsRuntimeRef.current = [];
      baristasRuntimeRef.current = [];
      fountainFxRuntimeRef.current = [];
      pickupNodesRef.current.clear();
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('touchmove', onCanvasTouchMove);
      renderer.domElement.removeEventListener('gesturestart', onSafariGesture);
      renderer.domElement.removeEventListener('gesturechange', onSafariGesture);
      disposeStudioEnv();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Respond to Camera Preset / Re-center button in BOTH Home Sanctuary & Explore Open Worlds!
  useEffect(() => {
    if (cameraPresetKey === 0 || mode !== 'companion') return;
    if (destinationId === 'home') {
      if (cameraPreset === 'closeup') {
        targetCamDistRef.current = 4.2;
        targetCamPitchRef.current = 0.28;
      } else if (cameraPreset === 'scenic') {
        targetCamDistRef.current = 11.4;
        targetCamPitchRef.current = 0.44;
      } else {
        targetCamDistRef.current = 7.2;
        targetCamPitchRef.current = 0.38;
      }
      targetCamOrbitYawRef.current = 0.0;
      return;
    }
    if (cameraPreset === 'closeup') {
      targetCamDistRef.current = 3.85;
      targetCamPitchRef.current = 0.26;
    } else if (cameraPreset === 'scenic') {
      targetCamDistRef.current = 9.2;
      targetCamPitchRef.current = 0.56;
    } else {
      targetCamDistRef.current = 5.4;
      targetCamPitchRef.current = 0.36;
    }
    // Gently swing camera behind the companion's facing direction!
    targetCamOrbitYawRef.current = yawRef.current + Math.PI;
  }, [cameraPreset, cameraPresetKey, mode, destinationId]);

  // Respond to external Dismount / Land & Hop Out trigger from HUD button
  useEffect(() => {
    if (dismountVehicleKey === 0) return;
    const veh = ridingVehicleRef.current;
    if (!veh) return;
    if (veh.spec.kind === 'balloon' && veh.altitude > 0.45) {
      balloonLandingRef.current = true;
      veh.targetAltitude = 0.0;
      pikuSfx.tap();
      onVehicleStateRef.current?.({
        id: veh.spec.id,
        kind: veh.spec.kind,
        name: veh.spec.name,
        emoji: veh.spec.emoji,
        altitude: Math.round(veh.altitude * 10) / 10,
        landing: true,
      });
    } else {
      ridingVehicleRef.current = null;
      balloonLandingRef.current = false;
      velRef.current.set(0, 0);
      if (veh.spec.kind === 'rowboat') {
        const destLm = WORLD_LANDMARKS[destRef.current];
        const stream = destLm?.waterZones.find((w) => w.kind === 'stream');
        if (stream && stream.kind === 'stream') {
          const riverZ = -(stream.baseY + stream.amp * Math.sin(veh.pos.x * stream.freq));
          posRef.current.set(veh.pos.x, 0, riverZ + stream.halfWidth + 1.45);
        } else if (veh.spec.dismountPos) {
          posRef.current.set(veh.spec.dismountPos[0], 0, veh.spec.dismountPos[1]);
        }
      } else {
        posRef.current.set(veh.pos.x + Math.cos(veh.yaw) * 1.48, 0, veh.pos.z - Math.sin(veh.yaw) * 1.48);
      }
      phaseRef.current = 'idle_center';
      switchClip('idle', 0.22);
      pikuSfx.tap();
      lastVehicleUiKeyRef.current = '';
      onVehicleStateRef.current?.(null);
    }
  }, [dismountVehicleKey]);

  // Respond to smart context-aware Interact / Ride / Dismount / Sit / Stand Up / Order Coffee / Inspect / Track Nearest button!
  useEffect(() => {
    if (interactTriggerKey === 0 || mode !== 'companion' || destinationId === 'home') return;

    // 0a. If currently riding a 3D vehicle, dismount or begin gentle balloon landing!
    if (ridingVehicleRef.current) {
      const veh = ridingVehicleRef.current;
      if (veh.spec.kind === 'balloon' && veh.altitude > 0.45) {
        balloonLandingRef.current = true;
        veh.targetAltitude = 0.0;
        pikuSfx.tap();
        onVehicleStateRef.current?.({
          id: veh.spec.id,
          kind: veh.spec.kind,
          name: veh.spec.name,
          emoji: veh.spec.emoji,
          altitude: Math.round(veh.altitude * 10) / 10,
          landing: true,
        });
      } else {
        ridingVehicleRef.current = null;
        balloonLandingRef.current = false;
        velRef.current.set(0, 0);
        if (veh.spec.kind === 'rowboat' && veh.spec.dismountPos) {
          posRef.current.set(veh.spec.dismountPos[0], 0, veh.spec.dismountPos[1]);
        } else {
          posRef.current.set(veh.pos.x + Math.cos(veh.yaw) * 1.48, 0, veh.pos.z - Math.sin(veh.yaw) * 1.48);
        }
        phaseRef.current = 'idle_center';
        switchClip('idle', 0.22);
        pikuSfx.tap();
        lastVehicleUiKeyRef.current = '';
        onVehicleStateRef.current?.(null);
      }
      return;
    }

    // 0a. Check nearest 3D Partner Pavilion first if right beside its front counter
    for (const pp of partnerPlaceRuntimeRef.current) {
      const d = Math.hypot(posRef.current.x - pp.pos.x, posRef.current.z - pp.pos.z);
      if (d <= pp.spec.interactRadius) {
        activeInteractionRef.current = null;
        pendingLandmarkRef.current = null;
        pendingPartnerPlaceRef.current = null;
        exploreTargetRef.current = null;
        if (waypointRingRef.current) waypointRingRef.current.visible = false;
        velRef.current.set(0, 0);
        yawRef.current = Math.atan2(pp.pos.x - posRef.current.x, pp.pos.z - posRef.current.z);
        phaseRef.current = 'celebrating';
        phaseTimerRef.current = 0;
        switchClip(actionsRef.current.wave ? 'wave' : 'idle', 0.14);
        pikuSfx.tap();
        spawnVfx('sparkle', new THREE.Vector3(pp.pos.x, 1.35, pp.pos.z), 10);
        onPartnerPlaceRef.current?.(pp.spec);
        return;
      }
    }

    // 0b. Compare nearest Rideable Vehicle vs nearest Social World Prop so clicking ALWAYS matches the displayed button label!
    let bestVeh: (typeof vehiclesRuntimeRef.current)[number] | null = null;
    let bestVehD = Infinity;
    for (const v of vehiclesRuntimeRef.current) {
      const d = Math.hypot(posRef.current.x - v.pos.x, posRef.current.z - v.pos.z);
      if (d <= v.spec.interactRadius && d < bestVehD) {
        bestVehD = d;
        bestVeh = v;
      }
    }
    let bestSoc: (typeof socialPropsRuntimeRef.current)[number] | null = null;
    let bestSocD = Infinity;
    for (const sp of socialPropsRuntimeRef.current) {
      const d = Math.hypot(posRef.current.x - sp.pos.x, posRef.current.z - sp.pos.z);
      if (d <= sp.spec.interactRadius && d < bestSocD) {
        bestSocD = d;
        bestSoc = sp;
      }
    }

    if (bestVeh && (!bestSoc || bestVehD <= bestSocD)) {
      activeInteractionRef.current = null;
      pendingLandmarkRef.current = null;
      pendingVehicleRef.current = null;
      exploreTargetRef.current = null;
      if (waypointRingRef.current) waypointRingRef.current.visible = false;
      velRef.current.set(0, 0);
      ridingVehicleRef.current = bestVeh;
      balloonLandingRef.current = false;
      if (bestVeh.spec.kind === 'balloon') {
        bestVeh.targetAltitude = Math.max(bestVeh.altitude, 6.2);
        pikuSfx.balloonBurner();
      } else if (bestVeh.spec.kind === 'rowboat') {
        pikuSfx.waterSplash();
      } else {
        pikuSfx.scooterStart();
      }
      yawRef.current = bestVeh.yaw;
      spawnVfx('sparkle', new THREE.Vector3(bestVeh.pos.x, bestVeh.spec.baseY + bestVeh.altitude + 0.9, bestVeh.pos.z), 10);
      lastVehicleUiKeyRef.current = '';
      onVehicleStateRef.current?.({
        id: bestVeh.spec.id,
        kind: bestVeh.spec.kind,
        name: bestVeh.spec.name,
        emoji: bestVeh.spec.emoji,
        altitude: Math.round(bestVeh.altitude * 10) / 10,
        landing: false,
      });
      return;
    }

    if (bestSoc) {
      activeInteractionRef.current = null;
      pendingLandmarkRef.current = null;
      pendingSocialPropRef.current = null;
      exploreTargetRef.current = null;
      if (waypointRingRef.current) waypointRingRef.current.visible = false;
      velRef.current.set(0, 0);

      if (bestSoc.spec.kind === 'campfire' && bestSoc.spec.poseLocal) {
        const [lx, ly, lz] = bestSoc.spec.poseLocal;
        const seatWorld = new THREE.Vector3(lx, 0, lz)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), bestSoc.yaw)
          .add(bestSoc.pos);
        const seatYaw = bestSoc.yaw + (bestSoc.spec.poseYawOffset ?? Math.PI);
        activeInteractionRef.current = {
          kind: 'sitting',
          spec: {
            id: bestSoc.spec.id,
            kind: 'seat',
            label: bestSoc.spec.name,
            emoji: bestSoc.spec.emoji,
            pos: [seatWorld.x, seatWorld.z],
            radius: bestSoc.spec.interactRadius,
            text: `Toasting warm marshmallows by the ${bestSoc.spec.name}!`,
            seatY: ly,
            seatYaw,
          },
          timer: 0,
          seatPos: seatWorld,
          seatY: ly,
          seatYaw,
        };
        pikuSfx.campfire();
        spawnVfx('heart', new THREE.Vector3(seatWorld.x, 1.05, seatWorld.z), 5);
        spawnVfx('sparkle', new THREE.Vector3(bestSoc.pos.x, 0.95, bestSoc.pos.z), 8);
        onSocialPropRef.current?.({ spec: bestSoc.spec });
      } else if (bestSoc.spec.kind === 'photobooth') {
        const [lx, , lz] = bestSoc.spec.poseLocal ?? [0, 0, 1.55];
        const poseWorld = new THREE.Vector3(lx, 0, lz)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), bestSoc.yaw)
          .add(bestSoc.pos);
        posRef.current.set(poseWorld.x, 0, poseWorld.z);
        yawRef.current = bestSoc.yaw;
        if (holderRef.current) {
          holderRef.current.position.set(poseWorld.x, 0, poseWorld.z);
          holderRef.current.rotation.set(0, bestSoc.yaw, 0, 'YXZ');
        }
        phaseRef.current = 'celebrating';
        phaseTimerRef.current = 0;
        switchClip(actionsRef.current.celebrate ? 'celebrate' : 'wave', 0.12);
        pikuSfx.cameraShutter();
        spawnVfx('sparkle', new THREE.Vector3(poseWorld.x, 1.05, poseWorld.z), 12);
        let snapshotDataUrl: string | undefined;
        try {
          if (rendererRef.current && sceneRef.current && cameraRef.current) {
            const cam = cameraRef.current;
            const prevPos = cam.position.clone();
            const prevQuat = cam.quaternion.clone();
            const camFront = new THREE.Vector3(0, 1.45, 4.15)
              .applyAxisAngle(new THREE.Vector3(0, 1, 0), bestSoc.yaw)
              .add(bestSoc.pos);
            cam.position.copy(camFront);
            cam.lookAt(poseWorld.x, 1.08, poseWorld.z);
            rendererRef.current.render(sceneRef.current, cam);
            snapshotDataUrl = rendererRef.current.domElement.toDataURL('image/png');
            cam.position.copy(prevPos);
            cam.quaternion.copy(prevQuat);
          }
        } catch {
          // ignore
        }
        onSocialPropRef.current?.({ spec: bestSoc.spec, snapshotDataUrl });
      } else {
        yawRef.current = Math.atan2(bestSoc.pos.x - posRef.current.x, bestSoc.pos.z - posRef.current.z);
        phaseRef.current = 'waving';
        phaseTimerRef.current = 0;
        switchClip('wave', 0.16);
        pikuSfx.tap();
        spawnVfx('sparkle', new THREE.Vector3(bestSoc.pos.x, 1.65, bestSoc.pos.z), 6);
        onSocialPropRef.current?.({ spec: bestSoc.spec });
      }
      return;
    }

    // 0c. If currently seated, lying inside a tent, or sipping coffee, stand right back up!
    if (
      activeInteractionRef.current &&
      (activeInteractionRef.current.kind === 'sitting' ||
        activeInteractionRef.current.kind === 'lying_in_tent' ||
        activeInteractionRef.current.kind === 'coffee_sipping')
    ) {
      if (activeInteractionRef.current.kind === 'lying_in_tent' && activeInteractionRef.current.seatPos) {
        const exitYaw = activeInteractionRef.current.seatYaw ?? yawRef.current;
        posRef.current.set(
          activeInteractionRef.current.seatPos.x + Math.sin(exitYaw) * 1.45,
          0,
          activeInteractionRef.current.seatPos.z + Math.cos(exitYaw) * 1.45,
        );
        yawRef.current = exitYaw;
      }
      activeInteractionRef.current = null;
      if (heldMugRef.current) heldMugRef.current.visible = false;
      if (heldPopsicleRef.current) heldPopsicleRef.current.visible = false;
      phaseRef.current = 'idle_center';
      switchClip('idle', 0.22);
      pikuSfx.cloth();
      return;
    }

    // 0d. If close to a Deployed Kit Prop (Camping Tent, Picnic Blanket, Beach Umbrella), lie inside or sit!
    let bestDep: (typeof deployedPropsRuntimeRef.current)[number] | null = null;
    let bestDepD = Infinity;
    for (const dp of deployedPropsRuntimeRef.current) {
      const d = Math.hypot(posRef.current.x - dp.pos.x, posRef.current.z - dp.pos.z);
      if (d <= dp.radius && d < bestDepD) {
        bestDepD = d;
        bestDep = dp;
      }
    }
    if (bestDep) {
      pendingLandmarkRef.current = null;
      pendingDeployedPropRef.current = null;
      exploreTargetRef.current = null;
      if (waypointRingRef.current) waypointRingRef.current.visible = false;
      velRef.current.set(0, 0);
      if (bestDep.kind === 'tent') {
        activeInteractionRef.current = {
          kind: 'lying_in_tent',
          spec: {
            id: `deployed_${bestDep.toolId}`,
            kind: 'seat',
            label: bestDep.label,
            emoji: bestDep.emoji,
            pos: [bestDep.pos.x, bestDep.pos.z],
            radius: bestDep.radius,
            text: 'Curled up nice and cozy inside the Storybook Camping Tent~',
            seatY: 0.08,
            seatYaw: bestDep.yaw,
          },
          timer: 0,
          seatPos: bestDep.pos.clone(),
          seatY: 0.08,
          seatYaw: bestDep.yaw,
        };
        pikuSfx.lullaby();
        spawnVfx('zzz', new THREE.Vector3(bestDep.pos.x, 1.05, bestDep.pos.z), 3);
      } else {
        const seatY = bestDep.kind === 'blanket' ? 0.06 : 0.08;
        const offsetX = bestDep.kind === 'umbrella' ? Math.sin(bestDep.yaw) * 0.55 : 0;
        const offsetZ = bestDep.kind === 'umbrella' ? Math.cos(bestDep.yaw) * 0.55 : 0;
        const seatWorld = new THREE.Vector3(bestDep.pos.x + offsetX, 0, bestDep.pos.z + offsetZ);
        activeInteractionRef.current = {
          kind: 'sitting',
          spec: {
            id: `deployed_${bestDep.toolId}`,
            kind: 'seat',
            label: bestDep.label,
            emoji: bestDep.emoji,
            pos: [seatWorld.x, seatWorld.z],
            radius: bestDep.radius,
            text:
              bestDep.kind === 'blanket'
                ? 'Relaxing on the cozy Quilted Picnic Blanket!'
                : 'Lounging in the cool shade under the Striped Beach Umbrella!',
            seatY,
            seatYaw: bestDep.yaw,
          },
          timer: 0,
          seatPos: seatWorld,
          seatY,
          seatYaw: bestDep.yaw,
        };
        pikuSfx.cloth();
        spawnVfx('heart', new THREE.Vector3(seatWorld.x, 0.95, seatWorld.z), 4);
      }
      onLandmarkRef.current?.(activeInteractionRef.current.spec);
      return;
    }

    // 1. If close to a real 3D item (< 2.35m), pick it up immediately!
    let bestPick: LivePickupRuntime | null = null;
    let bestPickD = Infinity;
    pickupNodesRef.current.forEach((entry) => {
      if (entry.collected) return;
      const d = Math.hypot(posRef.current.x - entry.spec.pos[0], posRef.current.z - entry.spec.pos[1]);
      if (d < bestPickD) {
        bestPickD = d;
        bestPick = entry;
      }
    });
    if (bestPick && bestPickD < 2.35) {
      triggerCollectPickup(bestPick);
      return;
    }

    // 1b. If standing right beside an undug 3D X-marked Buried Treasure Mound (<= 2.85m), dig it up!
    const nearDig = digSpotsRuntimeRef.current.find(
      (ds) => !ds.dug && Math.hypot(posRef.current.x - ds.spec.pos[0], posRef.current.z - ds.spec.pos[1]) <= 2.85,
    );
    if (nearDig) {
      nearDig.dug = true;
      nearDig.mound.visible = false;
      nearDig.ring.visible = false;
      nearDig.hole.visible = true;
      kitDigTimerRef.current = 2.0;
      pikuSfx.dig();
      spawnVfx('dust', new THREE.Vector3(nearDig.spec.pos[0], 0.14, nearDig.spec.pos[1]), 12);
      spawnVfx('sparkle', new THREE.Vector3(nearDig.spec.pos[0], 0.58, nearDig.spec.pos[1]), 14);
      onKitToolResultRef.current?.({
        toolId: 'beach_shovel',
        bonusPickup: nearDig.spec,
        message: `Dug up a buried ${nearDig.spec.emoji} ${nearDig.spec.name} from the X-marked mound!`,
      });
      return;
    }

    // 2. If close to an interactive world landmark (Coffee Shop, Bench/Table/Lounger, Locked House, Mushroom, Tree, Signpost!), interact!
    const lm = WORLD_LANDMARKS[destinationId];
    let bestLm: WorldInteractableSpec | null = null;
    let bestLmD = Infinity;
    if (lm) {
      for (const spec of lm.interactables) {
        const d = Math.hypot(posRef.current.x - spec.pos[0], posRef.current.z - spec.pos[1]);
        if (d <= spec.radius && d < bestLmD) {
          bestLmD = d;
          bestLm = spec;
        }
      }
    }
    if (bestLm) {
      pendingLandmarkRef.current = null;
      exploreTargetRef.current = null;
      if (waypointRingRef.current) waypointRingRef.current.visible = false;
      velRef.current.set(0, 0);

      if (bestLm.kind === 'seat') {
        activeInteractionRef.current = {
          kind: 'sitting',
          spec: bestLm,
          timer: 0,
          seatPos: new THREE.Vector3(bestLm.pos[0], 0, bestLm.pos[1]),
          seatY: bestLm.seatY ?? 0.46,
          seatYaw: bestLm.seatYaw ?? yawRef.current,
        };
        pikuSfx.cloth();
        if (heldMugRef.current) heldMugRef.current.visible = false;
        if (heldPopsicleRef.current) heldPopsicleRef.current.visible = false;
        onLandmarkRef.current?.(bestLm);
      } else if (bestLm.kind === 'coffee_shop') {
        const bar = baristasRuntimeRef.current.find((b) => b.spec.id === bestLm!.baristaId);
        if (bar) bar.waveTimer = 4.5;
        activeInteractionRef.current = {
          kind: 'coffee_order',
          spec: bestLm,
          timer: 0,
          seatPos: bestLm.seatPos
            ? new THREE.Vector3(bestLm.seatPos[0], 0, bestLm.seatPos[1])
            : new THREE.Vector3(bestLm.pos[0], 0, bestLm.pos[1]),
          seatY: bestLm.seatY ?? 0.50,
          seatYaw: bestLm.seatYaw ?? yawRef.current,
        };
        if (bestLm.customerYaw !== undefined) yawRef.current = bestLm.customerYaw;
        phaseRef.current = 'waving';
        phaseTimerRef.current = 0;
        switchClip('wave', 0.16);
        onLandmarkRef.current?.(bestLm);
      } else {
        if (bestLm.baristaId) {
          const bar = baristasRuntimeRef.current.find((b) => b.spec.id === bestLm!.baristaId);
          if (bar) bar.waveTimer = 4.2;
        }
        const faceYaw = Math.atan2(bestLm.pos[0] - posRef.current.x, bestLm.pos[1] - posRef.current.z);
        if (Math.hypot(bestLm.pos[0] - posRef.current.x, bestLm.pos[1] - posRef.current.z) > 0.2) {
          yawRef.current = faceYaw;
        }
        activeInteractionRef.current = { kind: 'inspecting', spec: bestLm, timer: 0 };
        phaseRef.current = 'waving';
        phaseTimerRef.current = 0;
        switchClip('wave', 0.16);
        onLandmarkRef.current?.(bestLm);
      }
      return;
    }

    // 3. If close to a roaming random companion (< 2.55m), greet them immediately!
    let bestNpc: LiveNpcRuntime | null = null;
    let bestNpcD = Infinity;
    for (const npc of npcsRuntimeRef.current) {
      const d = Math.hypot(posRef.current.x - npc.pos.x, posRef.current.z - npc.pos.z);
      if (d < bestNpcD) {
        bestNpcD = d;
        bestNpc = npc;
      }
    }
    if (bestNpc && bestNpcD < 2.55) {
      triggerGreetNpc(bestNpc, true);
      return;
    }

    // 4. Otherwise, track & walk smoothly toward the nearest uncollected item or roaming companion!
    if (bestPick && (!bestNpc || bestPickD <= bestNpcD)) {
      const p = (bestPick as LivePickupRuntime).spec;
      exploreTargetRef.current = new THREE.Vector3(p.pos[0], 0, p.pos[1]);
      if (waypointRingRef.current) {
        waypointRingRef.current.position.set(p.pos[0], 0.04, p.pos[1]);
        waypointRingRef.current.visible = true;
      }
    } else if (bestNpc) {
      const dir = posRef.current.clone().sub(bestNpc.pos).normalize().multiplyScalar(1.05);
      exploreTargetRef.current = bestNpc.pos.clone().add(dir);
      exploreTargetRef.current.y = 0;
      if (waypointRingRef.current) {
        waypointRingRef.current.position.set(exploreTargetRef.current.x, 0.04, exploreTargetRef.current.z);
        waypointRingRef.current.visible = true;
      }
    }
  }, [interactTriggerKey]);

  // 2. Load Home Room OR Massive 90m Open World + Baristas + Atmospheric Fog + Horizon + Random NPCs + Real 3D Items!
  useEffect(() => {
    const inRoom = mode === 'companion' && destinationId === 'home';
    const inDest = mode === 'companion' && destinationId !== 'home';
    const roomCfg = getHomeRoomConfig(roomSpeciesSlug || speciesSlug);
    const destTheme = DEST_THEME[destinationId] ?? DEST_THEME.home;
    const hasEnvModel = inDest && Boolean(destTheme.envModelUrl);

    const isIndoorDest = destinationId === 'bakery_interior';
    if (sceneRef.current) {
      sceneRef.current.fog = inDest && !isIndoorDest ? new THREE.FogExp2(destTheme.skyMid, 0.0022) : null;
    }
    if (horizonMeshRef.current) {
      horizonMeshRef.current.visible = inDest && !isIndoorDest;
      (horizonMeshRef.current.material as THREE.MeshStandardMaterial).color.set(
        HORIZON_GROUND_COLORS[destinationId] ?? destTheme.floorColor,
      );
    }

    if (domeMatRef.current) {
      if (inRoom && homeZone === 'yard') {
        domeMatRef.current.uniforms.uTop.value.set('#5AB8FF');
        domeMatRef.current.uniforms.uMid.value.set('#BEEAFF');
        domeMatRef.current.uniforms.uBot.value.set('#EDF8E4');
      } else if (inRoom) {
        domeMatRef.current.uniforms.uTop.value.set(roomCfg.skyTop);
        domeMatRef.current.uniforms.uMid.value.set(roomCfg.skyMid);
        domeMatRef.current.uniforms.uBot.value.set(roomCfg.skyBot);
      } else {
        domeMatRef.current.uniforms.uTop.value.set(destTheme.skyTop);
        domeMatRef.current.uniforms.uMid.value.set(destTheme.skyMid);
        domeMatRef.current.uniforms.uBot.value.set(destTheme.skyBot);
      }
    }
    if (floorMatRef.current) {
      floorMatRef.current.color.set(destTheme.floorColor);
    }
    if (hemiRef.current) {
      if (inRoom) {
        hemiRef.current.groundColor.set(roomCfg.hemiGround);
      } else if (destTheme.hemiGround) {
        hemiRef.current.groundColor.set(destTheme.hemiGround);
      }
    }

    const inIndoorHome = inRoom && homeZone === 'room';
    if (outdoorFloorRef.current) outdoorFloorRef.current.visible = mode !== 'egg' && !inRoom && !hasEnvModel;
    if (eggNestGroupRef.current) eggNestGroupRef.current.visible = mode === 'egg';
    if (eggCrackGroupRef.current && mode !== 'egg') eggCrackGroupRef.current.visible = false;
    if (roomGroupRef.current) roomGroupRef.current.visible = inRoom;
    if (furnGroupRef.current) furnGroupRef.current.visible = inIndoorHome;
    if (diningFoodGroupRef.current) diningFoodGroupRef.current.visible = inIndoorHome;
    if (photoWallGroupRef.current) photoWallGroupRef.current.visible = inIndoorHome;
    if (bowlRef.current) bowlRef.current.visible = inIndoorHome;
    if (trophyShelfGroupRef.current && !inIndoorHome) trophyShelfGroupRef.current.visible = false;
    if (bowlFoodGroupRef.current && !inIndoorHome) bowlFoodGroupRef.current.visible = false;
    const placedSetNow = new Set(roomPlacements.map((p) => p.item_definition_id));
    const hasPlacedBall = placedSetNow.has('toy_bouncy_ball');
    if (ballGroupRef.current && (!inRoom || !hasPlacedBall)) {
      ballGroupRef.current.visible = false;
      ballStateRef.current.active = false;
    } else if (ballGroupRef.current && inRoom && hasPlacedBall) {
      ballGroupRef.current.visible = true;
    }
    if (envGroupRef.current) envGroupRef.current.visible = hasEnvModel;
    if (npcGroupRef.current) {
      npcGroupRef.current.visible = inDest || (inRoom && (Boolean(visitingHost) || homeVisitors.length > 0));
    }
    if (baristaGroupRef.current) baristaGroupRef.current.visible = inDest;
    if (fountainFxGroupRef.current) fountainFxGroupRef.current.visible = inDest;
    if (pickupGroupRef.current) pickupGroupRef.current.visible = inDest;
    if (digSpotsGroupRef.current) digSpotsGroupRef.current.visible = inDest;
    if (vehiclesGroupRef.current) vehiclesGroupRef.current.visible = inDest;
    if (socialPropsGroupRef.current) socialPropsGroupRef.current.visible = inDest;
    if (partnerPlaceGroupRef.current) partnerPlaceGroupRef.current.visible = inDest;
    if (weatherPointsRef.current && !inDest) weatherPointsRef.current.visible = false;
    const spawnDestKey = `${mode}|${destinationId}|${homeZone}`;
    const didChangeDestination = lastSpawnedDestKeyRef.current !== spawnDestKey;
    lastSpawnedDestKeyRef.current = spawnDestKey;

    if (!inDest) {
      loadedVehiclesDestRef.current = '';
      loadedSocialDestRef.current = '';
      loadedPartnerDestRef.current = '';
      walkableSurfacesRef.current = [];
    }

    // ONLY reset player position, camera, active vehicle, and deployed kit props when actually changing
    // destinations or room zones. Picking up items, visiting partner houses, or peers arriving MUST NOT
    // teleport the player back to the starting location!
    if (didChangeDestination) {
      ridingVehicleRef.current = null;
      pendingVehicleRef.current = null;
      pendingSocialPropRef.current = null;
      pendingPartnerPlaceRef.current = null;
      balloonLandingRef.current = false;
      if (lastVehicleUiKeyRef.current !== '') {
        lastVehicleUiKeyRef.current = '';
        onVehicleStateRef.current?.(null);
      }
      if (deployedKitGroupRef.current) {
        while (deployedKitGroupRef.current.children.length > 0) {
          deployedKitGroupRef.current.remove(deployedKitGroupRef.current.children[0]);
        }
        deployedPopAnimsRef.current = [];
        deployedPropsRuntimeRef.current = [];
        pendingDeployedPropRef.current = null;
        deployedKitGroupRef.current.visible = inDest;
      }
      kitLanternTimerRef.current = 0;
      kitRadarTimerRef.current = 0;
      kitDigTimerRef.current = 0;
      if (kitLanternLightRef.current) kitLanternLightRef.current.intensity = 0;
      if (kitRadarGroupRef.current) kitRadarGroupRef.current.visible = false;
      if (heldMugRef.current) heldMugRef.current.visible = false;
      if (heldPopsicleRef.current) heldPopsicleRef.current.visible = false;
      if (waypointRingRef.current && !inDest) waypointRingRef.current.visible = false;

      exploreTargetRef.current = null;
      activeInteractionRef.current = null;
      pendingLandmarkRef.current = null;
      if (inDest) {
        posRef.current.set(0, 0, 1.2);
        yawRef.current = 0.0;
        camOrbitYawRef.current = 0.06;
        targetCamOrbitYawRef.current = 0.06;
        camPitchRef.current = 0.36;
        targetCamPitchRef.current = 0.36;
        camDistRef.current = 5.4;
        targetCamDistRef.current = 5.4;
        camCurrentLookRef.current.set(0, 0.72, 1.2);
        camLookAheadRef.current.set(0, 0);
        if (phaseRef.current === 'walk_to_bed' || phaseRef.current === 'sleeping_in_bed' || phaseRef.current === 'walk_to_bowl') {
          phaseRef.current = 'idle_center';
          switchClip('idle', 0.2);
        }
      } else if (inRoom) {
        posRef.current.copy(CENTER_POS);
        yawRef.current = 0.12;
        camOrbitYawRef.current = 0.0;
        targetCamOrbitYawRef.current = 0.0;
        camPitchRef.current = 0.44;
        targetCamPitchRef.current = 0.44;
        camDistRef.current = 12.2;
        targetCamDistRef.current = 12.2;
        camCurrentLookRef.current.set(0.0, 1.05, -0.45);
        if (keyLightRef.current) {
          keyLightRef.current.position.set(4.5, 9.8, 7.5);
          keyLightRef.current.target.position.set(0, 0.5, 0);
        }
        // Preload the visible 3D Bouncy Ball on the Play Mat right when entering Home!
        if (!ballLoadedRef.current && ballGroupRef.current) {
          ballLoadedRef.current = true;
          createCachedGltfLoader().load('/models/PIKU_TOY_BOUNCY_BALL_V01.glb', (gltf) => {
            if (!ballGroupRef.current) return;
            const obj = gltf.scene;
            applyTactileObjectRealism(obj, 'bouncy_ball_toy');
            // Center the ball mesh around local (0,0,0) so rolling rotation NEVER plunges it into the floor!
            const unitR = centerRollingMesh(obj);
            ballRadiusRef.current = Math.max(0.24, unitR * 1.55 + 0.018);
            BALL_HOME_REST_POS.y = getHomeFloorY(BALL_HOME_REST_POS.x, BALL_HOME_REST_POS.z) + ballRadiusRef.current;
            ballStateRef.current.pos.y = BALL_HOME_REST_POS.y;
            ballGroupRef.current.position.y = BALL_HOME_REST_POS.y;
            ballGroupRef.current.add(obj);
          });
        }
      }
    } else {
      if (deployedKitGroupRef.current) deployedKitGroupRef.current.visible = inDest;
    }

    if (didChangeDestination && cameraRef.current) {
      const cam = cameraRef.current;
      if (mode === 'egg') {
        cam.fov = 35;
        cam.position.set(0, 0.72, 2.38);
        cam.lookAt(0, 0.44, 0);
      } else if (inRoom) {
        cam.fov = 46;
        cam.position.set(0.0, 5.8, 9.8);
        cam.lookAt(0.0, 1.05, -0.45);
      } else {
        cam.fov = 46;
        cam.position.set(0.32, 2.65, 6.25);
        cam.lookAt(0, 0.72, 1.2);
      }
      cam.updateProjectionMatrix();
    }

    const roomGroup = roomGroupRef.current;
    const bowlGroup = bowlRef.current;
    const envGroup = envGroupRef.current;
    const npcGroup = npcGroupRef.current;
    const baristaGroup = baristaGroupRef.current;
    const pickupGroup = pickupGroupRef.current;
    const effectiveSeason = resolveEffectiveSeason(activeSeason);
    const roomKey = `${homeZone}|${effectiveSeason.id}|${roomCfg.roomModelUrl}|${roomCfg.bedModelUrl}|${roomCfg.rugModelUrl}|${roomPlacements.map((p) => `${p.room_id ?? ''}:${p.item_definition_id}`).sort().join(',')}`;
    let cancelled = false;
    if (photoWallGroupRef.current) {
      photoWallGroupRef.current.visible = inRoom && homeZone === 'room';
    }

    if (inRoom && roomGroup && (loadedRoomKeyRef.current !== roomKey || roomGroup.children.length === 0)) {
      loadedRoomKeyRef.current = roomKey;
      while (roomGroup.children.length > 0) roomGroup.remove(roomGroup.children[0]);
      if (bowlGroup) {
        while (bowlGroup.children.length > 0) bowlGroup.remove(bowlGroup.children[0]);
      }

      const loader = createCachedGltfLoader();
      const loadPiece = (
        target: THREE.Group,
        url: string,
        pos: [number, number, number],
        rotY = 0,
        interactTag?: HomeInteractKind,
        scale = 1.0,
        onLoaded?: (obj: THREE.Object3D) => void,
      ) => {
        loader.load(url, (gltf) => {
          if (cancelled) return;
          const obj = gltf.scene;
          if (interactTag) obj.userData.homeInteract = interactTag;
          applyTactileObjectRealism(obj, `${url} ${interactTag ?? ''}`);
          obj.position.set(...pos);
          obj.rotation.y = rotY;
          if (scale !== 1.0) obj.scale.setScalar(scale);
          target.add(obj);
          onLoaded?.(obj);
        });
      };

      if (homeZone === 'yard') {
        loadPiece(roomGroup, '/models/PIKU_HOME_YARD_V01.glb', [0, 0, 0], 0, undefined, 1.0);
        // Live Calendar Holiday Yard Landmarks (Christmas Finale through Jan 3 + Starlight New Year Jan 1-8)
        const nowMs = Date.now();
        const xmasActive = nowMs >= Date.parse('2026-12-24T00:00:00.000Z') && nowMs < Date.parse('2027-01-04T00:00:00.000Z');
        const newYearActive = nowMs >= Date.parse('2027-01-01T00:00:00.000Z') && nowMs < Date.parse('2027-01-09T00:00:00.000Z');
        if (xmasActive) {
          loadPiece(roomGroup, '/models/PIKU_SEASON_WINTER_V01.glb', [3.2, 0, -2.5], -0.4, undefined, 0.88, (o) =>
            groundObjectToY(o, 0.0, false),
          );
        }
        if (newYearActive) {
          loadPiece(roomGroup, '/models/PIKU_FEST_NEW_YEAR_BELL_V01.glb', [-3.2, 0, -2.5], 0.35, undefined, 0.72, (o) =>
            groundObjectToY(o, 0.0, false),
          );
        }
      } else {
      loadPiece(roomGroup, roomCfg.roomModelUrl, [0, 0, 0], 0, undefined, 1.0, (roomObj) => {
        // Immediately apply active Wallpaper & Floor Style palette once the 14m×11m room loads!
        const th = HOME_DECOR_THEMES.find((t) => t.id === homeDecorThemeId) ?? HOME_DECOR_THEMES[0];
        const wCol = new THREE.Color(th.wallTint);
        const wnCol = new THREE.Color(th.wainscotTint);
        const fCol = new THREE.Color(th.floorTint);
        roomObj.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const nm = (m.name || '').toLowerCase();
          const mat = m.material as THREE.MeshStandardMaterial;
          if (!mat || !mat.isMeshStandardMaterial) return;
          const mnm = (mat.name || '').toLowerCase();
          if (nm.includes('wainscot') || mnm.includes('wainscot')) mat.color.copy(wnCol);
          else if (nm.includes('wall') || mnm.includes('wall') || mnm.includes('plaster')) mat.color.copy(wCol);
          else if (nm.includes('floor') || mnm.includes('floor') || nm.includes('plank')) mat.color.copy(fCol);
        });
      });
      const placementBySlot = new Map<string, string>();
      for (const p of roomPlacements) {
        if (p.room_id) placementBySlot.set(p.room_id, p.item_definition_id);
      }
      const bedOverride =
        placementBySlot.get('slot_bed') ||
        (placedSetNow.has('item_royal_bed') ? 'item_royal_bed' : undefined);
      const rugOverride =
        placementBySlot.get('slot_rug') ||
        (placedSetNow.has('item_starlight_rug')
          ? 'item_starlight_rug'
          : placedSetNow.has('item_woven_rug')
            ? 'item_woven_rug'
            : undefined);
      const bedUrl = bedOverride && FURNITURE_MODEL_MAP[bedOverride] ? FURNITURE_MODEL_MAP[bedOverride].url : roomCfg.bedModelUrl;
      const rugUrl = rugOverride && FURNITURE_MODEL_MAP[rugOverride] ? FURNITURE_MODEL_MAP[rugOverride].url : roomCfg.rugModelUrl;
      loadPiece(roomGroup, bedUrl, [BED_POS.x, 0, BED_POS.z], 0.52, 'bed', 1.55, (o) => groundObjectToY(o, 0.012, false));
      const ownsRug = placedSetNow.has('item_woven_rug') || placedSetNow.has('item_starlight_rug') || Boolean(rugOverride);
      if (ownsRug) {
        loadPiece(roomGroup, rugUrl, [0.0, 0.008, 0.3], 0, undefined, 2.2);
      }
      if (bowlGroup) {
        loadPiece(bowlGroup, roomCfg.bowlModelUrl, [0, 0, 0], 0, 'bowl', 1.25, (o) => groundObjectToY(o, 0.012, false));
      }
      }
    }

    const envKeyWithSeason = destTheme.envModelUrl ? `${destTheme.envModelUrl}|${effectiveSeason.id}` : '';
    if (
      hasEnvModel &&
      envGroup &&
      destTheme.envModelUrl &&
      (loadedEnvUrlRef.current !== envKeyWithSeason || envGroup.children.length === 0)
    ) {
      const targetUrl = destTheme.envModelUrl;
      loadedEnvUrlRef.current = envKeyWithSeason;
      while (envGroup.children.length > 0) envGroup.remove(envGroup.children[0]);

      const loader = createCachedGltfLoader();
      loader.load(
        targetUrl,
        (gltf) => {
          if (cancelled) return;
          const obj = gltf.scene;
          applyTactileObjectRealism(obj, targetUrl);
          obj.position.set(0, 0, 0);
          envGroup.add(obj);
          // Live Calendar Holiday World Props in outdoor open worlds (Festive Tree during Christmas, Golden Wishing Bell during New Year!)
          const isOutdoorWorld = destinationId !== 'bakery_interior' && destinationId !== 'crystal_cave';
          if (isOutdoorWorld) {
            const nowMs = Date.now();
            const xmasActive = nowMs >= Date.parse('2026-12-24T00:00:00.000Z') && nowMs < Date.parse('2027-01-04T00:00:00.000Z');
            const newYearActive = nowMs >= Date.parse('2027-01-01T00:00:00.000Z') && nowMs < Date.parse('2027-01-09T00:00:00.000Z');
            if (xmasActive) {
              loader.load('/models/PIKU_SEASON_WINTER_V01.glb', (sGltf) => {
                if (cancelled) return;
                const sObj = sGltf.scene;
                applyTactileObjectRealism(sObj, 'holiday_winter_tree');
                sObj.position.set(6.2, 0, -4.8);
                sObj.scale.setScalar(0.95);
                groundObjectToY(sObj, 0.0, false);
                envGroup.add(sObj);
              });
            }
            if (newYearActive) {
              loader.load('/models/PIKU_FEST_NEW_YEAR_BELL_V01.glb', (nyGltf) => {
                if (cancelled) return;
                const nyObj = nyGltf.scene;
                applyTactileObjectRealism(nyObj, 'holiday_new_year_gold_bell');
                nyObj.position.set(-6.0, 0, -4.8);
                nyObj.scale.setScalar(0.85);
                groundObjectToY(nyObj, 0.0, false);
                envGroup.add(nyObj);
              });
            }
          }
          // Collect low walkable terrain, stepping stones, cobble paths, plazas & boardwalks for live surface height!
          walkableSurfacesRef.current = extractWalkableSurfaces(obj);
          // Build exact solid 2D footprint colliders; when authored OBB/circle colliders exist, use them exclusively so NO invisible AABB walls block items!
          const boxes = extractEnvObstacles(obj);
          obstaclesRef.current = boxes;
          const destCols = WORLD_LANDMARKS[destinationId]?.colliders ?? [];
          const destWater = WORLD_LANDMARKS[destinationId]?.waterZones ?? [];
          const pickFallback = destCols.length === 0 ? boxes : [];
          pickupNodesRef.current.forEach((entry) => {
            const p = new THREE.Vector3(entry.spec.pos[0], 0, entry.spec.pos[1]);
            for (let pass = 0; pass < 6; pass++) {
              for (const wz of destWater) {
                pushOutOfWaterZone(p, wz, 1.35);
              }
              for (const col of destCols) {
                pushOutOfCollider(p, col, 1.15);
              }
              for (const box of pickFallback) {
                pushOutOfBox(p, box, 1.0);
              }
              clampDestinationWalkBounds(p, destinationId);
            }
            let surfY = 0;
            if (walkableSurfacesRef.current.length > 0) {
              groundRayOriginRef.current.set(p.x, 1.5, p.z);
              groundRaycasterRef.current.set(groundRayOriginRef.current, groundRayDownRef.current);
              groundRaycasterRef.current.far = 2.0;
              const pHits = groundRaycasterRef.current.intersectObjects(walkableSurfacesRef.current, false);
              for (const ph of pHits) {
                if (ph.point.y >= 0 && ph.point.y <= 0.45 && ph.point.y > surfY) surfY = ph.point.y;
              }
            }
            entry.spec.pos[0] = p.x;
            entry.spec.pos[1] = p.z;
            entry.group.position.set(p.x, surfY, p.z);
          });
        },
        undefined,
        (err) => console.warn('Failed to load destination GLB:', targetUrl, err),
      );
    }

    // Load Rideable 3D Storybook Vehicles for this destination (Pastel Scooter, Wooden Rowboat, Hot-Air Balloon!)
    const vGroup = vehiclesGroupRef.current;
    if (inDest && vGroup && loadedVehiclesDestRef.current !== destinationId) {
      while (vGroup.children.length > 0) vGroup.remove(vGroup.children[0]);
      vehiclesRuntimeRef.current = [];
      const vSpecs = getVehiclesForDestination(destinationId);
      const destColsV = WORLD_LANDMARKS[destinationId]?.colliders ?? [];
      const destWaterV = WORLD_LANDMARKS[destinationId]?.waterZones ?? [];
      if (vSpecs.length === 0) {
        loadedVehiclesDestRef.current = destinationId;
      }
      const vLoader = createCachedGltfLoader();
      let vLoadedCount = 0;
      for (const vSpec of vSpecs) {
        vLoader.load(
          vSpec.modelUrl,
          (gltf) => {
            if (cancelled) return;
            const root = new THREE.Group();
            root.userData = { vehicleId: vSpec.id };
            const model = gltf.scene;
            let wheelFront: THREE.Object3D | undefined;
            let wheelRear: THREE.Object3D | undefined;
            let handlebar: THREE.Object3D | undefined;
            let oarLeft: THREE.Object3D | undefined;
            let oarRight: THREE.Object3D | undefined;
            let burnerFlame: THREE.Object3D | undefined;
            applyTactileObjectRealism(model, `${vSpec.kind} ${vSpec.modelUrl}`);
            model.traverse((n) => {
              if ((n as THREE.Mesh).isMesh) {
                n.castShadow = true;
                n.receiveShadow = true;
              }
              if (n.name === 'Wheel_Front') wheelFront = n;
              else if (n.name === 'Wheel_Rear') wheelRear = n;
              else if (n.name === 'Handlebar_Steer') handlebar = n;
              else if (n.name === 'Oar_Left') oarLeft = n;
              else if (n.name === 'Oar_Right') oarRight = n;
              else if (n.name === 'Balloon_Flame') burnerFlame = n;
            });
            root.add(model);

            let wakeRing: THREE.Mesh | undefined;
            if (vSpec.kind === 'rowboat') {
              const wMat = new THREE.MeshBasicMaterial({
                color: '#E9FBFF',
                transparent: true,
                opacity: 0.45,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              wakeRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 24), wMat);
              wakeRing.rotation.x = -Math.PI / 2;
              wakeRing.position.set(0, 0.08, -1.25);
              wakeRing.visible = false;
              root.add(wakeRing);
            }

            const startPos = new THREE.Vector3(vSpec.pos[0], 0, vSpec.pos[1]);
            if (vSpec.kind !== 'rowboat') {
              for (let pass = 0; pass < 4; pass++) {
                for (const wz of destWaterV) pushOutOfWaterZone(startPos, wz, 1.15);
                for (const col of destColsV) pushOutOfCollider(startPos, col, 1.15);
              }
            }
            root.position.set(startPos.x, vSpec.baseY, startPos.z);
            root.rotation.y = vSpec.yaw;
            vGroup.add(root);

            vehiclesRuntimeRef.current.push({
              spec: vSpec,
              group: root,
              pos: startPos,
              yaw: vSpec.yaw,
              altitude: 0,
              targetAltitude: 0,
              speed: 0,
              turnRate: 0,
              oarPhase: 0,
              wakePhase: 0,
              wheelFront,
              wheelRear,
              handlebar,
              oarLeft,
              oarRight,
              burnerFlame,
              wakeRing,
            });
            vLoadedCount++;
            if (vLoadedCount >= vSpecs.length) {
              loadedVehiclesDestRef.current = destinationId;
            }
          },
          undefined,
          (err) => console.warn('Failed to load vehicle GLB:', vSpec.modelUrl, err),
        );
      }
    }

      // Load Interactive Hand-Painted 2.5D Social World Props (Photo Booth, Shared Campfire Ring, Community Noticeboard!)
      const spGroup = socialPropsGroupRef.current;
      if (inDest && spGroup && loadedSocialDestRef.current !== destinationId) {
        while (spGroup.children.length > 0) spGroup.remove(spGroup.children[0]);
        socialPropsRuntimeRef.current = [];
        const spSpecs = getSocialPropsForDestination(destinationId);
        const destColsS = WORLD_LANDMARKS[destinationId]?.colliders ?? [];
        const destWaterS = WORLD_LANDMARKS[destinationId]?.waterZones ?? [];
        if (spSpecs.length === 0) {
          loadedSocialDestRef.current = destinationId;
        }
        const sLoader = createCachedGltfLoader();
        let sLoadedCount = 0;
        for (const spSpec of spSpecs) {
          sLoader.load(
            spSpec.modelUrl,
            (gltf) => {
              if (cancelled) return;
              const root = new THREE.Group();
              root.userData = { socialPropId: spSpec.id };
              const model = gltf.scene;
              let flameOuter: THREE.Object3D | undefined;
              let flameInner: THREE.Object3D | undefined;
              applyTactileObjectRealism(model, `${spSpec.kind} ${spSpec.modelUrl}`);
              model.traverse((n) => {
                if (n.name === 'Campfire_Flame_Outer') flameOuter = n;
                else if (n.name === 'Campfire_Flame_Inner') flameInner = n;
              });
              root.add(model);

              let fireLight: THREE.PointLight | undefined;
              if (spSpec.kind === 'campfire') {
                fireLight = new THREE.PointLight('#FF8A33', 2.0, 12, 1.45);
                fireLight.position.set(0, 1.05, 0);
                root.add(fireLight);
              }

              const startPos = new THREE.Vector3(spSpec.pos[0], 0, spSpec.pos[1]);
              for (let pass = 0; pass < 4; pass++) {
                for (const wz of destWaterS) pushOutOfWaterZone(startPos, wz, 1.35);
                for (const col of destColsS) pushOutOfCollider(startPos, col, 1.35);
              }
              root.position.set(startPos.x, 0, startPos.z);
              root.rotation.y = spSpec.yaw;
              spGroup.add(root);

              socialPropsRuntimeRef.current.push({
                spec: spSpec,
                group: root,
                pos: startPos,
                yaw: spSpec.yaw,
                flameOuter,
                flameInner,
                fireLight,
                emberTimer: Math.random() * 0.4,
              });
              sLoadedCount++;
              if (sLoadedCount >= spSpecs.length) {
                loadedSocialDestRef.current = destinationId;
              }
            },
            undefined,
            (err) => console.warn('Failed to load social prop GLB:', spSpec.modelUrl, err),
          );
        }
      }

      // Load World's Bespoke 3D Partner Pavilion (Box Post Office, Pinecone Library, Deepgram Radio, Fly.io Skyport, WorkOS Gatehouse)
      const ppGroup = partnerPlaceGroupRef.current;
      if (inDest && ppGroup && loadedPartnerDestRef.current !== destinationId) {
        while (ppGroup.children.length > 0) ppGroup.remove(ppGroup.children[0]);
        partnerPlaceRuntimeRef.current = [];
        const ppSpec = getPartnerPlaceForDestination(destinationId);
        if (!ppSpec) {
          loadedPartnerDestRef.current = destinationId;
        } else {
          const destColsP = WORLD_LANDMARKS[destinationId]?.colliders ?? [];
          const destWaterP = WORLD_LANDMARKS[destinationId]?.waterZones ?? [];
          const pLoader = createCachedGltfLoader();
          pLoader.load(
            ppSpec.buildingModelUrl,
            (gltf) => {
              if (cancelled) return;
              const root = new THREE.Group();
              root.userData = { partnerPlaceId: ppSpec.id };
              const model = gltf.scene;
              let floatingNode: THREE.Object3D | undefined;
              applyTactileObjectRealism(model, `${ppSpec.id} ${ppSpec.buildingModelUrl}`);
              model.traverse((n) => {
                if (n.name === 'SkyportBalloon_Root') {
                  floatingNode = n;
                  n.userData.baseY = n.position.y;
                }
              });
              model.scale.setScalar(1.08);
              groundObjectToY(model, 0.0, false);
              root.add(model);

              // Subtle welcoming floor halo right in front of the entrance counter so players spot it effortlessly
              const welcomeRing = new THREE.Mesh(
                new THREE.RingGeometry(0.62, 0.80, 32),
                new THREE.MeshBasicMaterial({
                  color: ppSpec.accentColor,
                  side: THREE.DoubleSide,
                  transparent: true,
                  opacity: 0.52,
                }),
              );
              welcomeRing.rotation.x = -Math.PI / 2;
              welcomeRing.position.set(0, 0.04, ppSpec.colliderRadius + 0.85);
              root.add(welcomeRing);

              const startPos = new THREE.Vector3(ppSpec.buildingPos[0], 0, ppSpec.buildingPos[1]);
              for (let pass = 0; pass < 4; pass++) {
                for (const wz of destWaterP) pushOutOfWaterZone(startPos, wz, ppSpec.colliderRadius + 0.8);
                for (const col of destColsP) pushOutOfCollider(startPos, col, ppSpec.colliderRadius + 0.5);
              }
              root.position.set(startPos.x, 0, startPos.z);
              root.rotation.y = ppSpec.buildingYaw;
              ppGroup.add(root);

              partnerPlaceRuntimeRef.current.push({
                spec: ppSpec,
                group: root,
                pos: startPos,
                yaw: ppSpec.buildingYaw,
                beaconRing: welcomeRing,
                floatingNode,
              });
              loadedPartnerDestRef.current = destinationId;
            },
            undefined,
            (err) => console.warn('Failed to load Partner Pavilion GLB:', ppSpec.buildingModelUrl, err),
          );
        }
      }

    // Spawn Real 3D Blender World Items + Random Roaming Companions for this Explore visit!
    if (inDest && npcGroup && pickupGroup && loadedWorldPopKeyRef.current !== worldSessionKey) {
      loadedWorldPopKeyRef.current = worldSessionKey;
      while (npcGroup.children.length > 0) npcGroup.remove(npcGroup.children[0]);
      while (pickupGroup.children.length > 0) pickupGroup.remove(pickupGroup.children[0]);
      npcsRuntimeRef.current = [];
      pickupNodesRef.current.clear();

      const loader = createCachedGltfLoader();

      // Load real 3D Blender collectible items (.glb), nudging cleanly outside any OBB colliders & water so 100% are reachable!
      const destColsInit = WORLD_LANDMARKS[destinationId]?.colliders ?? [];
      const destWaterInit = WORLD_LANDMARKS[destinationId]?.waterZones ?? [];
      const initFallback = destColsInit.length === 0 ? obstaclesRef.current : [];
      for (const pSpec of worldPickups) {
        if (destColsInit.length > 0 || destWaterInit.length > 0 || initFallback.length > 0) {
          const p = new THREE.Vector3(pSpec.pos[0], 0, pSpec.pos[1]);
          for (let pass = 0; pass < 6; pass++) {
            for (const wz of destWaterInit) {
              pushOutOfWaterZone(p, wz, 1.35);
            }
            for (const col of destColsInit) {
              pushOutOfCollider(p, col, 1.15);
            }
            for (const box of initFallback) {
              pushOutOfBox(p, box, 1.0);
            }
            clampDestinationWalkBounds(p, destinationId);
          }
          pSpec.pos[0] = p.x;
          pSpec.pos[1] = p.z;
        }
        const outer = new THREE.Group();
        outer.userData = { pickupId: pSpec.id };
        outer.position.set(pSpec.pos[0], 0, pSpec.pos[1]);

        const isRarePickup = pSpec.rarity === 'rare';
        const halo = new THREE.Mesh(
          new THREE.RingGeometry(isRarePickup ? 0.16 : 0.24, isRarePickup ? 0.22 : 0.34, 28),
          new THREE.MeshBasicMaterial({
            color: pSpec.color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: isRarePickup ? 0.24 : 0.68,
          }),
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.035;
        outer.add(halo);

        const modelWrap = new THREE.Group();
        modelWrap.position.y = isRarePickup ? 0.10 : 0.14;
        outer.add(modelWrap);

        const already = collectedSetRef.current.has(pSpec.id);
        outer.visible = !already;
        pickupGroup.add(outer);

        const runtimeEntry: LivePickupRuntime = { spec: pSpec, group: outer, modelWrap, collected: already };
        pickupNodesRef.current.set(pSpec.id, runtimeEntry);

        loader.load(
          pSpec.modelUrl,
          (gltf) => {
            if (cancelled) return;
            const obj = gltf.scene;
            applyTactileObjectRealism(obj, `${pSpec.itemId} ${pSpec.modelUrl}`);
            obj.scale.setScalar(isRarePickup ? 1.28 : 1.65);
            groundObjectToY(obj, 0.04, false);
            modelWrap.add(obj);
          },
          undefined,
          (err) => console.warn('Failed to load real item GLB:', pSpec.modelUrl, err),
        );
      }

      // Build 3D X-marked Buried Treasure Mounds on dry ground (each can only be dug ONCE!)
      if (digSpotsGroupRef.current) {
        const dGrp = digSpotsGroupRef.current;
        while (dGrp.children.length > 0) dGrp.remove(dGrp.children[0]);
        digSpotsRuntimeRef.current = [];

        const isBeach = destinationId === 'beach';
        const moundMat = new THREE.MeshStandardMaterial({
          color: isBeach ? '#E8C589' : '#8C623D',
          roughness: 0.92,
        });
        const crackMat = new THREE.MeshStandardMaterial({
          color: isBeach ? '#7B5628' : '#3C2412',
          roughness: 0.95,
        });
        const holeDarkMat = new THREE.MeshStandardMaterial({
          color: isBeach ? '#5E421E' : '#2C1A0C',
          roughness: 0.96,
        });

        for (const dSpec of worldDigSpots) {
          const root = new THREE.Group();
          root.position.set(dSpec.pos[0], 0.01, dSpec.pos[1]);

          // Undug mound with crisp criss-cross X star crack on top!
          const mound = new THREE.Group();
          const hill = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), moundMat);
          hill.scale.set(1.0, 0.34, 1.0);
          hill.receiveShadow = true;
          hill.castShadow = true;
          mound.add(hill);

          const xBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.055, 0.085), crackMat);
          xBar1.position.set(0, 0.175, 0);
          xBar1.rotation.y = Math.PI / 4;
          mound.add(xBar1);

          const xBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.055, 0.085), crackMat);
          xBar2.position.set(0, 0.175, 0);
          xBar2.rotation.y = -Math.PI / 4;
          mound.add(xBar2);

          // Tiny glinting buried treasure corner peeking out!
          const glint = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.08, 0),
            new THREE.MeshStandardMaterial({ color: '#FFD859', emissive: '#D49212', emissiveIntensity: 0.55, roughness: 0.25 }),
          );
          glint.position.set(0.06, 0.22, -0.05);
          mound.add(glint);
          root.add(mound);

          // Soft golden ground shimmer ring so players can spot buried spots while exploring
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.58, 0.72, 24),
            new THREE.MeshBasicMaterial({ color: '#FFE066', side: THREE.DoubleSide, transparent: true, opacity: 0.65 }),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.03;
          root.add(ring);

          // Dug-out hollow pit + kicked-up dirt rim (hidden until dug!)
          const hole = new THREE.Group();
          hole.visible = false;
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.11, 10, 20), moundMat);
          rim.rotation.x = Math.PI / 2;
          rim.position.y = 0.05;
          hole.add(rim);
          const pit = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), holeDarkMat);
          pit.rotation.x = -Math.PI / 2;
          pit.position.y = 0.035;
          hole.add(pit);
          root.add(hole);

          dGrp.add(root);
          digSpotsRuntimeRef.current.push({
            spec: dSpec,
            mound,
            hole,
            ring,
            dug: collectedSetRef.current.has(dSpec.id),
          });
          if (collectedSetRef.current.has(dSpec.id)) {
            mound.visible = false;
            ring.visible = false;
            hole.visible = true;
          }
        }
      }

      // Load random roaming 3D PIKU companions!
      for (const nSpec of worldNpcs) {
        loader.load(
          nSpec.modelUrl,
          (gltf) => {
            if (cancelled) return;
            const wrap = new THREE.Group();
            wrap.userData = { npcId: nSpec.id };
            const model = gltf.scene;
            stripStudioFloor(model);
            applyPixarCharacterLook(model);
            const blinkRig = createCharacterBlinkRig(model);
            groundCharacterModel(model, 0.016);
            wrap.add(model);
            const nameplate = createPetNameplateSprite(nSpec.name, nSpec.petHandle || (nSpec.ownerName ? `@${nSpec.ownerName}` : undefined), nSpec.isFriend);
            nameplate.position.set(0, getNpcHeadY(model), 0);
            wrap.add(nameplate);
            wrap.position.set(nSpec.pos[0], 0, nSpec.pos[1]);
            npcGroup.add(wrap);

            let mixer: THREE.AnimationMixer | null = null;
            const actions: Partial<Record<AnimationClipName, THREE.AnimationAction>> = {};
            if (gltf.animations.length > 0) {
              mixer = new THREE.AnimationMixer(model);
              for (const clip of gltf.animations) {
                const nm = clip.name.toLowerCase() as AnimationClipName;
                const act = mixer.clipAction(clip);
                act.setLoop(THREE.LoopRepeat, Infinity);
                actions[nm] = act;
              }
              (actions.idle ?? Object.values(actions)[0])?.play();
            }

            npcsRuntimeRef.current.push({
              spec: nSpec,
              group: wrap,
              mixer,
              actions,
              blinkRig,
              currentClip: 'idle',
              homePos: new THREE.Vector3(nSpec.pos[0], 0, nSpec.pos[1]),
              pos: new THREE.Vector3(nSpec.pos[0], 0, nSpec.pos[1]),
              targetPos: new THREE.Vector3(nSpec.pos[0], 0, nSpec.pos[1]),
              yaw: Math.atan2(-nSpec.pos[0], -nSpec.pos[1]),
              waitTimer: 1.4 + Math.random() * 2.0,
              waveTimer: 0,
              cooldown: 0,
              met: false,
            });
          },
          undefined,
          (err) => console.warn('Failed to load NPC GLB:', nSpec.modelUrl, err),
        );
      }
    }

    // Spawn permanent friendly 3D NPC Barista Pets behind every Coffee / Juice / Cocoa Shop counter!
    if (inDest && baristaGroup && loadedBaristaDestRef.current !== destinationId) {
      loadedBaristaDestRef.current = destinationId;
      while (baristaGroup.children.length > 0) baristaGroup.remove(baristaGroup.children[0]);
      baristasRuntimeRef.current = [];
      const barSpecs = WORLD_LANDMARKS[destinationId]?.baristas ?? [];
      const barLoader = createCachedGltfLoader();
      for (const bSpec of barSpecs) {
        const sp = getSpecies(bSpec.speciesSlug);
        const fullOpt = sp.outfitStates.find((o) => o.id === 'full');
        const url = fullOpt ? fullOpt.modelUrl : sp.baseModelUrl;
        barLoader.load(
          url,
          (gltf) => {
            if (cancelled) return;
            const wrap = new THREE.Group();
            wrap.userData = { baristaId: bSpec.id };
            const model = gltf.scene;
            stripStudioFloor(model);
            applyPixarCharacterLook(model);
            const blinkRig = createCharacterBlinkRig(model);
            groundCharacterModel(model, 0.016);
            wrap.add(model);
            // Stand cleanly on the wooden barista step-deck right behind the open 0.72m coffee counter - 100% visible!
            wrap.position.set(bSpec.pos[0], bSpec.y ?? 0.25, bSpec.pos[1]);
            wrap.rotation.y = bSpec.yaw;
            baristaGroup.add(wrap);

            let mixer: THREE.AnimationMixer | null = null;
            const actions: Partial<Record<AnimationClipName, THREE.AnimationAction>> = {};
            if (gltf.animations.length > 0) {
              mixer = new THREE.AnimationMixer(model);
              for (const clip of gltf.animations) {
                const nm = clip.name.toLowerCase() as AnimationClipName;
                const act = mixer.clipAction(clip);
                act.setLoop(THREE.LoopRepeat, Infinity);
                actions[nm] = act;
              }
              (actions.idle ?? Object.values(actions)[0])?.play();
            }
            baristasRuntimeRef.current.push({
              spec: bSpec,
              group: wrap,
              mixer,
              actions,
              blinkRig,
              currentClip: 'idle',
              waveTimer: 0,
            });
          },
          undefined,
          (err) => console.warn('Failed to load Barista NPC GLB:', url, err),
        );
      }
    }

    // Spawn real animated 3D Running Water Jets, Spray Droplets & Basin Ripples for every Fountain in this world!
    const ffxGroup = fountainFxGroupRef.current;
    if (inDest && ffxGroup && loadedFountainDestRef.current !== destinationId) {
      loadedFountainDestRef.current = destinationId;
      while (ffxGroup.children.length > 0) ffxGroup.remove(ffxGroup.children[0]);
      fountainFxRuntimeRef.current = [];
      const fSpecs = WORLD_LANDMARKS[destinationId]?.fountains ?? [];
      for (const fs of fSpecs) {
        const s = fs.scale;
        const wrap = new THREE.Group();
        wrap.position.set(fs.pos[0], 0, fs.pos[1]);
        ffxGroup.add(wrap);

        const arcMat = new THREE.MeshBasicMaterial({
          color: '#7CEEFF',
          transparent: true,
          opacity: 0.72,
        });
        const arcs: THREE.Mesh[] = [];
        // 4 Graceful upper jets arcing from golden crown finial into Tier-2 bowl
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(Math.cos(a) * 0.08 * s, 3.55 * s, Math.sin(a) * 0.08 * s),
            new THREE.Vector3(Math.cos(a) * 0.42 * s, 4.18 * s, Math.sin(a) * 0.42 * s),
            new THREE.Vector3(Math.cos(a) * 0.68 * s, 3.12 * s, Math.sin(a) * 0.68 * s),
          );
          const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.042 * s, 6, false), arcMat);
          wrap.add(tube);
          arcs.push(tube);
        }
        // 6 Cascading lower arcs spilling from Tier-1 bowl into the main stone basin
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.25;
          const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(Math.cos(a) * 1.24 * s, 2.08 * s, Math.sin(a) * 1.24 * s),
            new THREE.Vector3(Math.cos(a) * 1.88 * s, 1.98 * s, Math.sin(a) * 1.88 * s),
            new THREE.Vector3(Math.cos(a) * 2.15 * s, 0.74 * s, Math.sin(a) * 2.15 * s),
          );
          const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.055 * s, 6, false), arcMat);
          wrap.add(tube);
          arcs.push(tube);
        }

        // 2 Expanding shimmering concentric water ripple rings on the turquoise pool surface
        const ripples: THREE.Mesh[] = [];
        for (let ri = 0; ri < 2; ri++) {
          const ringMesh = new THREE.Mesh(
            new THREE.RingGeometry(1.75 * s, 1.92 * s, 32),
            new THREE.MeshBasicMaterial({ color: '#E2FBFF', side: THREE.DoubleSide, transparent: true, opacity: 0.6 }),
          );
          ringMesh.rotation.x = -Math.PI / 2;
          ringMesh.position.y = 0.87 * s;
          wrap.add(ringMesh);
          ripples.push(ringMesh);
        }

        // 48 Animated sparkling water spray droplets dancing continuously from crown & basins!
        const dropCount = 48;
        const dropPos = new Float32Array(dropCount * 3);
        const dropSeeds = new Float32Array(dropCount * 3);
        for (let i = 0; i < dropCount; i++) {
          dropSeeds[i * 3] = Math.random() * Math.PI * 2;
          dropSeeds[i * 3 + 1] = Math.random();
          dropSeeds[i * 3 + 2] = i < 20 ? 1.0 : 0.0;
        }
        const dropGeo = new THREE.BufferGeometry();
        dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
        const drops = new THREE.Points(
          dropGeo,
          new THREE.PointsMaterial({ color: '#ECFDFF', size: 0.14 * s, transparent: true, opacity: 0.92 }),
        );
        wrap.add(drops);

        fountainFxRuntimeRef.current.push({ ripples, arcs, drops, dropSeeds, scale: s });
      }
    }

    return () => {
      cancelled = true;
      if (roomGroup && roomGroup.children.length === 0) loadedRoomKeyRef.current = '';
      if (envGroup && envGroup.children.length === 0) loadedEnvUrlRef.current = '';
    };
  }, [destinationId, mode, speciesSlug, roomSpeciesSlug, worldSessionKey, placementKey, ownedKey, homeZone, activeSeason]);

  // 2b. Spawn or clear the live 3D Friend Host (when visiting) OR live Guests visiting YOUR home!
  const homeVisitorsKey = homeVisitors.map((v) => `${v.id}:${v.modelUrl}`).join('|');
  useEffect(() => {
    const npcGroup = npcGroupRef.current;
    if (!npcGroup || mode !== 'companion' || destinationId !== 'home') return;

    while (npcGroup.children.length > 0) npcGroup.remove(npcGroup.children[0]);
    npcsRuntimeRef.current = [];
    const specsToSpawn: Array<{ spec: WorldNpcSpec; x: number; z: number }> = visitingHost
      ? [{ spec: visitingHost, x: 1.05, z: -0.35 }]
      : homeVisitors.map((v, idx) => ({
          spec: v,
          x: v.pos?.[0] ?? (-1.15 + idx * 1.45),
          z: v.pos?.[1] ?? (1.15 + idx * 0.35),
        }));

    if (specsToSpawn.length === 0) {
      npcGroup.visible = false;
      return;
    }

    npcGroup.visible = true;
    if (visitingHost) {
      // Place visitor slightly in front of the center rug facing the host warmly
      posRef.current.set(-0.95, 0, 1.15);
      yawRef.current = Math.atan2(1.05 - -0.95, -0.35 - 1.15);
      phaseRef.current = 'waving';
      phaseTimerRef.current = 0;
    }

    let cancelled = false;
    const loader = createCachedGltfLoader();
    for (const item of specsToSpawn) {
      const { spec, x: npcX, z: npcZ } = item;
      loader.load(
        spec.modelUrl,
        (gltf) => {
          if (cancelled || !npcGroupRef.current) return;
          const wrap = new THREE.Group();
          wrap.userData = { npcId: spec.id };
          const model = gltf.scene;
          stripStudioFloor(model);
          applyPixarCharacterLook(model);
          const blinkRig = createCharacterBlinkRig(model);
          groundCharacterModel(model, 0.016);
          wrap.add(model);
          const homeNameplate = createPetNameplateSprite(
            spec.name,
            spec.petHandle || (spec.ownerName ? `@${spec.ownerName}` : undefined),
            spec.isFriend ?? true,
          );
          homeNameplate.position.set(0, getNpcHeadY(model), 0);
          wrap.add(homeNameplate);
          const npcY = getHomeFloorY(npcX, npcZ);
          const initYaw = Math.atan2(posRef.current.x - npcX, posRef.current.z - npcZ);
          wrap.position.set(npcX, npcY, npcZ);
          wrap.rotation.y = initYaw;
          npcGroupRef.current.add(wrap);

          let mixer: THREE.AnimationMixer | null = null;
          const actions: Partial<Record<AnimationClipName, THREE.AnimationAction>> = {};
          if (gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(model);
            for (const clip of gltf.animations) {
              const nm = clip.name.toLowerCase() as AnimationClipName;
              const act = mixer.clipAction(clip);
              act.setLoop(THREE.LoopRepeat, Infinity);
              actions[nm] = act;
            }
            (actions.wave ?? actions.idle ?? Object.values(actions)[0])?.play();
          }

          npcsRuntimeRef.current.push({
            spec,
            group: wrap,
            mixer,
            actions,
            blinkRig,
            currentClip: actions.wave ? 'wave' : 'idle',
            homePos: new THREE.Vector3(npcX, 0, npcZ),
            pos: new THREE.Vector3(npcX, 0, npcZ),
            targetPos: new THREE.Vector3(npcX, 0, npcZ),
            yaw: initYaw,
            waitTimer: 2.0,
            waveTimer: 2.8,
            cooldown: 8.0,
            met: true,
          });
        },
        undefined,
        (err) => console.warn('Failed to load Home Companion GLB:', spec.modelUrl, err),
      );
    }

    return () => {
      cancelled = true;
    };
  }, [mode, destinationId, homeZone, roomSpeciesSlug, placementKey, visitingHost?.id, visitingHost?.modelUrl, homeVisitorsKey]);

  // Keep collectible visibility synced with collectedPickupIds prop
  useEffect(() => {
    const set = new Set(collectedPickupIds);
    pickupNodesRef.current.forEach((entry) => {
      entry.collected = set.has(entry.spec.id);
      entry.group.visible = !entry.collected;
    });
  }, [collectedKey]);

  // 3. Render EACH SPECIES' SUBSTANTIALLY DISTINCT Furnishing Set + Shared Toys & 3 Hearty 3D Meals!
  useEffect(() => {
    const furnGroup = furnGroupRef.current;
    if (!furnGroup) return;

    while (furnGroup.children.length > 0) {
      furnGroup.remove(furnGroup.children[0]);
    }
    if (mode !== 'companion' || destinationId !== 'home') return;

    let cancelled = false;
    const loader = createCachedGltfLoader();
    const roomCfg = getHomeRoomConfig(roomSpeciesSlug || speciesSlug);

    // Fresh-start rule: Display Pedestal renders once owned OR when displaying a chosen creation/treasure, and is 100% interactable!
    if (homeZone === 'yard') {
      return () => {
        cancelled = true;
      };
    }

    const placedSet = new Set(roomPlacements.map((p) => p.item_definition_id));
    const ownedSet = new Set(ownedItemIds);
    const showPedestal = placedSet.has('item_display_pedestal') || Boolean(displayPedestalItemId);
    const pedPos: [number, number, number] = [-3.95, 0, -0.65];
    if (showPedestal) {
      loader.load('/models/PIKU_FURN_DISPLAY_PEDESTAL_V01.glb', (gltf) => {
        if (cancelled) return;
        const ped = gltf.scene;
        ped.userData.homeInteract = 'pedestal';
        applyTactileObjectRealism(ped, 'wood_velvet_pedestal');
        ped.traverse((n) => {
          n.userData.homeInteract = 'pedestal';
        });
        ped.position.set(...pedPos);
        ped.scale.setScalar(1.05);
        furnGroup.add(ped);
        groundObjectToY(ped, 0.01, false);
      });

      if (displayPedestalItemId) {
        const itemUrl = resolvePedestalModelUrl(displayPedestalItemId);
        loader.load(itemUrl, (gltf) => {
          if (cancelled) return;
          const wrap = new THREE.Group();
          wrap.userData.homeInteract = 'pedestal';
          const showcase = gltf.scene;
          applyTactileObjectRealism(showcase, `${displayPedestalItemId} ${itemUrl}`);
          showcase.traverse((n) => {
            n.userData.homeInteract = 'pedestal';
          });
          const box = new THREE.Box3().setFromObject(showcase);
          const sz = new THREE.Vector3();
          const ctr = new THREE.Vector3();
          box.getSize(sz);
          box.getCenter(ctr);
          const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
          const targetSize = 0.56;
          const s = targetSize / maxDim;
          showcase.scale.setScalar(s);
          showcase.position.set(-ctr.x * s, -box.min.y * s, -ctr.z * s);
          wrap.add(showcase);
          wrap.position.set(pedPos[0], 1.04, pedPos[2]);
          furnGroup.add(wrap);
          trophySpinNodesRef.current.push(wrap);
        });
      }
    }

    const hasLampAny = placedSet.has('item_warm_lamp') || placedSet.has('item_moonstone_lamp');
    if (hasLampAny) {
      const pt = new THREE.PointLight('#FFCA6B', homeLampOnRef.current ? 3.6 : 0.0, 7.5, 1.4);
      pt.position.set(-5.85, 1.55, -4.35);
      homeLampLightRef.current = pt;
      furnGroup.add(pt);
    }

    // 3B. Load Default Wall Clock + ALL actively placed Furniture & Toys directly from their standalone 3D GLBs!
    // Bed & Rug are already rendered in roomGroup (slot_bed / slot_rug), so skip only those 3 here.
    const skipHandledInRoomGroup = new Set([
      'item_woven_rug',
      'item_royal_bed',
      'item_starlight_rug',
    ]);

    const placedIds = new Set([
      ...HOME_ALWAYS_SHOWCASE_IDS,
      ...roomPlacements.map((p) => p.item_definition_id),
    ]);

    for (const itemId of placedIds) {
      if (skipHandledInRoomGroup.has(itemId)) continue;
      const spec = FURNITURE_MODEL_MAP[itemId];
      if (!spec) continue;
      loader.load(spec.url, (gltf) => {
        if (cancelled) return;
        const obj = gltf.scene;
        obj.userData.homeInteract = spec.interact;
        applyTactileObjectRealism(obj, `${itemId} ${spec.url}`);
        obj.traverse((n) => {
          n.userData.homeInteract = spec.interact;
        });
        obj.position.set(...spec.pos);
        obj.rotation.y = spec.rotY;
        if (spec.scale && spec.scale !== 1.0) obj.scale.setScalar(spec.scale);
        if (spec.pos[1] < 0.4) {
          groundObjectToY(obj, Math.max(spec.pos[1], 0.012), false);
        }
        furnGroup.add(obj);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [placementKey, ownedKey, mode, destinationId, speciesSlug, roomSpeciesSlug, homeZone, displayPedestalItemId]);

  // 3C. Dynamically plate ALL owned bought & crafted 3D foods right on top of the Dining Table!
  // Isolated into its own group + effect so buying or eating a meal updates the tabletop immediately
  // without flickering or reloading the rest of the room furniture.
  useEffect(() => {
    const foodGroup = diningFoodGroupRef.current;
    if (!foodGroup) return;

    while (foodGroup.children.length > 0) {
      foodGroup.remove(foodGroup.children[0]);
    }
    if (mode !== 'companion' || destinationId !== 'home' || homeZone === 'yard') return;

    const placedSet = new Set(roomPlacements.map((p) => p.item_definition_id));
    if (!placedSet.has('item_dining_table')) return;

    const validFoods = ownedDiningFoods.filter((f) => f.quantity > 0 && Boolean(f.assetUrl));
    if (validFoods.length === 0) return;

    // Pass 1: plate 1 serving of every distinct owned food type first (up to 10 slots).
    // Pass 2: if spare table slots remain, plate extra servings of multi-quantity foods (up to 3 per type).
    const platedList: OwnedDiningFood[] = [];
    for (const f of validFoods) {
      if (platedList.length >= DINING_TABLE_SLOTS.length) break;
      platedList.push(f);
    }
    let extraRound = 2;
    while (platedList.length < DINING_TABLE_SLOTS.length && extraRound <= 3) {
      let addedAny = false;
      for (const f of validFoods) {
        if (platedList.length >= DINING_TABLE_SLOTS.length) break;
        if (f.quantity >= extraRound) {
          platedList.push(f);
          addedAny = true;
        }
      }
      if (!addedAny) break;
      extraRound++;
    }

    let cancelled = false;
    const loader = createCachedGltfLoader();
    const hitGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.36, 12);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    platedList.forEach((food, idx) => {
      const slot = DINING_TABLE_SLOTS[idx];
      if (!slot) return;
      loader.load(
        food.assetUrl,
        (gltf) => {
          if (cancelled || !diningFoodGroupRef.current) return;
          const wrap = new THREE.Group();
          wrap.position.set(slot.pos[0], slot.pos[1], slot.pos[2]);
          wrap.rotation.y = slot.rotY;
          wrap.userData = {
            homeInteract: 'dining_food' as HomeInteractKind,
            foodInstanceId: food.instanceId,
            foodItemId: food.itemDefinitionId,
            foodName: food.name,
            foodAssetUrl: food.assetUrl,
          };

          const meshRoot = gltf.scene;
          applyTactileObjectRealism(meshRoot, `food ${food.itemDefinitionId} ${food.assetUrl}`);
          meshRoot.traverse((n) => {
            n.userData.homeInteract = 'dining_food';
            n.userData.foodInstanceId = food.instanceId;
            n.userData.foodItemId = food.itemDefinitionId;
            n.userData.foodName = food.name;
            n.userData.foodAssetUrl = food.assetUrl;
          });

          // Normalize every food GLB cleanly and rest its lowest point flush on the tabletop surface!
          const box = new THREE.Box3().setFromObject(meshRoot);
          const sz = new THREE.Vector3();
          const ctr = new THREE.Vector3();
          box.getSize(sz);
          box.getCenter(ctr);
          const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
          const targetSize = WIDE_DINING_FOOD_IDS.has(food.itemDefinitionId) ? 0.42 : 0.36;
          const s = targetSize / maxDim;
          meshRoot.scale.setScalar(s);
          meshRoot.position.set(-ctr.x * s, -box.min.y * s, -ctr.z * s);
          wrap.add(meshRoot);

          // Invisible padded click volume so even slender treats (apples, smoothies) tap effortlessly!
          const hitMesh = new THREE.Mesh(hitGeo, hitMat);
          hitMesh.position.set(0, 0.18, 0);
          hitMesh.userData = { ...wrap.userData };
          wrap.add(hitMesh);

          diningFoodGroupRef.current.add(wrap);
        },
        undefined,
        (err) => console.warn('Failed to load dining table food GLB:', food.assetUrl, err),
      );
    });

    return () => {
      cancelled = true;
      hitGeo.dispose();
      hitMat.dispose();
    };
  }, [placementKey, diningFoodsKey, mode, destinationId, homeZone]);

  // 3c. Companion Growth Stage scale + Radiant golden aura & Expressive Emotion VFX
  useEffect(() => {
    const holder = holderRef.current;
    if (!holder || mode !== 'companion') return;
    const stageScale =
      growthStage === 'radiant'
        ? 1.12
        : growthStage === 'grown'
          ? 1.07
          : growthStage === 'sprout'
            ? 1.0
            : 0.92;
    holder.scale.setScalar(stageScale);

    if (emotionPrimary === 'excited' || emotionPrimary === 'proud' || growthStage === 'radiant') {
      spawnVfx('sparkle', new THREE.Vector3(posRef.current.x, 1.0, posRef.current.z), 4);
    } else if (emotionPrimary === 'affectionate' || emotionPrimary === 'happy') {
      spawnVfx('heart', new THREE.Vector3(posRef.current.x, 1.0, posRef.current.z), 2);
    }
  }, [growthStage, emotionPrimary, mode]);

  // 4. Load or hot-swap companion/egg GLB
  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;

    let cancelled = false;
    setLoading(true);
    const loader = createCachedGltfLoader();

    loader.load(
      modelUrl,
      (gltf) => {
        if (cancelled) return;
        while (holder.children.length > 0) {
          holder.remove(holder.children[0]);
        }
        if (mixerRef.current) {
          mixerRef.current.stopAllAction();
          mixerRef.current = null;
        }
        actionsRef.current = {};

        const model = gltf.scene;
        stripStudioFloor(model);
        const sitBones: {
          thighL?: THREE.Bone;
          thighR?: THREE.Bone;
          shinL?: THREE.Bone;
          shinR?: THREE.Bone;
        } = {};
        if (mode !== 'egg') {
          applyPixarCharacterLook(model);
          mainBlinkRigRef.current = createCharacterBlinkRig(model);
        } else {
          mainBlinkRigRef.current = null;
          applyTactileObjectRealism(model, `egg_ceramic ${modelUrl}`);
        }
        model.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) {
            const bn = obj.name.toLowerCase();
            if (bn === 'thigh_l') sitBones.thighL = obj as THREE.Bone;
            else if (bn === 'thigh_r') sitBones.thighR = obj as THREE.Bone;
            else if (bn === 'shin_l') sitBones.shinL = obj as THREE.Bone;
            else if (bn === 'shin_r') sitBones.shinR = obj as THREE.Bone;
          }
        });
        sitBonesRef.current = sitBones;

        if (mode === 'egg') {
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxH = Math.max(size.y, 0.001);
          const s = 0.72 / maxH;
          model.scale.setScalar(s);
          model.position.set(-center.x * s, -box.min.y * s, -center.z * s);
        } else {
          // Ground EVERY rigged companion & wardrobe variant cleanly so feet/shoes kiss y = 0 without sinking!
          groundCharacterModel(model, 0.016);
        }

        holder.add(model);

        if (gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(model);
          mixerRef.current = mixer;
          const map: Partial<Record<AnimationClipName, THREE.AnimationAction>> = {};
          for (const clip of gltf.animations) {
            const name = clip.name.toLowerCase() as AnimationClipName;
            const act = mixer.clipAction(clip);
            act.setLoop(THREE.LoopRepeat, Infinity);
            map[name] = act;
          }
          actionsRef.current = map;
          const startClip: AnimationClipName =
            phaseRef.current === 'sleeping_in_bed'
              ? 'sleep'
              : phaseRef.current === 'eating_bowl'
                ? 'eat'
                : phaseRef.current === 'waving'
                  ? 'wave'
                  : phaseRef.current === 'playing_jump'
                    ? 'happy_bounce'
                    : 'idle';
          const start = map[startClip] ?? map.idle ?? Object.values(map)[0];
          if (start) {
            start.play();
            currentClipRef.current = startClip;
          }
        }
        setLoading(false);
      },
      undefined,
      (err) => {
        console.warn('Failed to load GLB:', modelUrl, err);
        if (!cancelled) setLoading(false);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [modelUrl, mode]);

  // 5. Respond to high-level Sanctuary choreography triggers!
  useEffect(() => {
    if (mode !== 'companion') return;
    const inRoom = destRef.current === 'home';
    phaseTimerRef.current = 0;

    if (choreography === 'nap') {
      if (phaseRef.current !== 'sleeping_in_bed') {
        phaseRef.current = inRoom ? 'walk_to_bed' : 'sleeping_in_bed';
      }
    } else if (choreography === 'eat') {
      phaseRef.current = inRoom ? 'walk_to_bowl' : 'eating_bowl';
    } else if (choreography === 'play') {
      const distCenter = posRef.current.distanceTo(CENTER_POS);
      if (inRoom && distCenter > 0.25) {
        nextAfterCenterRef.current = 'playing_jump';
        phaseRef.current = 'walk_to_center';
      } else {
        phaseRef.current = 'playing_jump';
        switchClip('happy_bounce', 0.16);
      }
    } else if (choreography === 'comfort' || choreography === 'wave') {
      if (choreography === 'comfort') {
        spawnVfx('heart', new THREE.Vector3(posRef.current.x, 0.92, posRef.current.z), 5);
      }
      const distCenter = posRef.current.distanceTo(CENTER_POS);
      if (inRoom && distCenter > 0.25) {
        nextAfterCenterRef.current = 'waving';
        phaseRef.current = 'walk_to_center';
      } else {
        phaseRef.current = 'waving';
        switchClip('wave', 0.18);
      }
    } else if (choreography === 'walk') {
      const distCenter = posRef.current.distanceTo(CENTER_POS);
      if (inRoom && distCenter > 0.25) {
        nextAfterCenterRef.current = 'walking_loop';
        phaseRef.current = 'walk_to_center';
      } else {
        phaseRef.current = 'walking_loop';
        switchClip('walk', 0.18);
      }
    } else if (choreography === 'run') {
      phaseRef.current = 'running_loop';
      switchClip(actionsRef.current.run ? 'run' : 'walk', 0.16);
    } else if (choreography === 'hop') {
      phaseRef.current = 'hopping';
      switchClip(actionsRef.current.hop ? 'hop' : 'happy_bounce', 0.16);
    } else if (choreography === 'stretch') {
      phaseRef.current = 'stretching';
      switchClip(actionsRef.current.stretch ? 'stretch' : 'idle', 0.18);
    } else if (choreography === 'celebrate') {
      phaseRef.current = 'celebrating';
      switchClip(actionsRef.current.celebrate ? 'celebrate' : 'happy_bounce', 0.16);
      spawnVfx('sparkle', new THREE.Vector3(posRef.current.x, 0.85, posRef.current.z), 6);
    } else if (choreography === 'surprised') {
      phaseRef.current = 'surprised_react';
      switchClip(actionsRef.current.surprised ? 'surprised' : 'wave', 0.12);
    } else if (choreography === 'roll') {
      phaseRef.current = 'rolling';
      switchClip(actionsRef.current.roll ? 'roll' : 'happy_bounce', 0.14);
    } else if (choreography === 'shake') {
      phaseRef.current = 'shaking';
      switchClip(actionsRef.current.shake ? 'shake' : 'wave', 0.14);
    } else if (choreography === 'dig') {
      phaseRef.current = 'digging';
      switchClip(actionsRef.current.dig ? 'dig' : 'eat', 0.16);
    } else if (choreography === 'swim') {
      phaseRef.current = 'swimming';
      switchClip(actionsRef.current.swim ? 'swim' : 'walk', 0.16);
    } else if (choreography === 'glide') {
      phaseRef.current = 'gliding';
      switchClip(actionsRef.current.glide ? 'glide' : 'happy_bounce', 0.18);
    } else if (choreography === 'sad') {
      phaseRef.current = 'sad_react';
      switchClip(actionsRef.current.sad ? 'sad' : 'idle', 0.22);
    } else if (choreography === 'shy') {
      phaseRef.current = 'shy_react';
      spawnVfx('heart', new THREE.Vector3(posRef.current.x, 0.88, posRef.current.z), 3);
      switchClip(actionsRef.current.shy ? 'shy' : 'wave', 0.18);
    } else if (choreography === 'angry') {
      phaseRef.current = 'angry_react';
      switchClip(actionsRef.current.angry ? 'angry' : 'wave', 0.14);
    } else {
      const distCenter = posRef.current.distanceTo(CENTER_POS);
      if (inRoom && distCenter > 0.25) {
        nextAfterCenterRef.current = 'idle_center';
        phaseRef.current = 'walk_to_center';
      } else {
        phaseRef.current = 'idle_center';
        switchClip('idle', 0.25);
      }
    }
  }, [choreography, choreographyKey, mode]);

  // 6. Trigger egg wobble when cared for
  useEffect(() => {
    if (wobbleTriggerKey > 0) {
      wobbleEnergyRef.current = 1.0;
    }
  }, [wobbleTriggerKey]);

  // 7. Load 3D Incubation Nest, Progressive Cracks & Tintable Broken Shell Halves when in egg mode
  useEffect(() => {
    if (mode !== 'egg') return;
    let cancelled = false;
    const loader = createCachedGltfLoader();

    if (!eggNestLoadedRef.current && eggNestGroupRef.current) {
      eggNestLoadedRef.current = true;
      loader.load('/models/PIKU_EGG_INCUBATION_NEST_V01.glb', (gltf) => {
        if (cancelled || !eggNestGroupRef.current) return;
        const nest = gltf.scene;
        applyTactileObjectRealism(nest, 'woven_nest_fabric');
        eggNestGroupRef.current.add(nest);
      });
    }

    if (!eggCrackLoadedRef.current && eggCrackGroupRef.current) {
      eggCrackLoadedRef.current = true;
      loader.load('/models/PIKU_EGG_CRACK_SHELL_V01.glb', (gltf) => {
        if (cancelled || !eggCrackGroupRef.current) return;
        const root = gltf.scene;
        const stages: { s1?: THREE.Object3D; s2?: THREE.Object3D; s3?: THREE.Object3D } = {};
        root.traverse((o) => {
          if (o.name === 'CrackStage1') stages.s1 = o;
          else if (o.name === 'CrackStage2') stages.s2 = o;
          else if (o.name === 'CrackStage3') stages.s3 = o;
          if ((o as THREE.Mesh).isMesh) {
            const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat && mat.isMeshStandardMaterial) {
              mat.emissive = new THREE.Color('#FFC83D');
              mat.emissiveIntensity = 1.8;
            }
          }
        });
        eggCrackStagesRef.current = stages;
        eggCrackGroupRef.current.add(root);
      });
    }

    const applyShellTint = (root: THREE.Object3D) => {
      const hex = EGG_SHELL_TINT_BY_SPECIES[speciesSlug] ?? '#F8C9DC';
      const tint = new THREE.Color(hex);
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const sm = m as THREE.MeshStandardMaterial;
          if (sm && sm.name && sm.name.includes('Outer')) {
            sm.color.copy(tint);
          }
        }
      });
    };

    if (!eggBrokenLoadedRef.current && eggBrokenGroupRef.current) {
      eggBrokenLoadedRef.current = true;
      loader.load('/models/PIKU_EGG_BROKEN_HALVES_V01.glb', (gltf) => {
        if (cancelled || !eggBrokenGroupRef.current) return;
        const root = gltf.scene;
        const parts: typeof eggBrokenPartsRef.current = { shards: [] };
        root.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
          if (o.name === 'ShellBottom') {
            parts.shellBottom = o;
          } else if (o.name === 'ShellTop') {
            parts.shellTop = o;
            parts.shellTopInitPos = o.position.clone();
          } else if (o.name.startsWith('Shard_')) {
            const idx = Number(o.name.replace('Shard_', '')) || 0;
            const ang = (idx / 8) * Math.PI * 2 + 0.25;
            parts.shards.push({
              obj: o,
              initPos: o.position.clone(),
              initRot: o.rotation.clone(),
              vel: new THREE.Vector3(Math.cos(ang) * (1.15 + (idx % 3) * 0.3), 1.45 + (idx % 3) * 0.35, Math.sin(ang) * (1.15 + (idx % 3) * 0.3)),
              spin: new THREE.Vector3(4.2 + idx * 0.5, 3.1 - idx * 0.3, 5.0),
            });
          }
        });
        applyShellTint(root);
        eggBrokenPartsRef.current = parts;
        eggBrokenGroupRef.current.add(root);
      });
    } else if (eggBrokenGroupRef.current) {
      applyShellTint(eggBrokenGroupRef.current);
    }

    return () => {
      cancelled = true;
    };
  }, [mode, speciesSlug]);

  // 8. Preload baby companion model for live Hatch Reveal & reset sequence timers on trigger
  useEffect(() => {
    if (mode !== 'egg') return;
    if (hatchSequence === 'idle') {
      hatchClockRef.current = 0;
      hatchCompleteFiredRef.current = false;
      hatchPetClipStartedRef.current = '';
      if (eggBrokenPartsRef.current.shellTop && eggBrokenPartsRef.current.shellTopInitPos) {
        eggBrokenPartsRef.current.shellTop.position.copy(eggBrokenPartsRef.current.shellTopInitPos);
        eggBrokenPartsRef.current.shellTop.rotation.set(0, 0, 0);
        eggBrokenPartsRef.current.shellTop.scale.setScalar(1);
      }
      for (const sh of eggBrokenPartsRef.current.shards) {
        sh.obj.position.copy(sh.initPos);
        sh.obj.rotation.copy(sh.initRot);
        sh.obj.scale.setScalar(1);
      }
    } else if (hatchSequence === 'hatching') {
      hatchClockRef.current = 0;
      hatchCompleteFiredRef.current = false;
      hatchPetClipStartedRef.current = '';
    } else if (hatchSequence === 'revealed') {
      // Ensure the hatched baby companion is immediately visible if jumping directly into revealed state
      if (hatchClockRef.current < 1.6) {
        hatchClockRef.current = 1.6;
      }
    }
  }, [mode, hatchSequence]);

  useEffect(() => {
    if (mode !== 'egg' || !hatchCompanionModelUrl || !eggHatchPetGroupRef.current) return;
    const holderPet = eggHatchPetGroupRef.current;
    if (hatchPetLoadedUrlRef.current === hatchCompanionModelUrl && holderPet.children.length > 0) return;

    let cancelled = false;
    while (holderPet.children.length > 0) holderPet.remove(holderPet.children[0]);
    if (hatchPetMixerRef.current) {
      hatchPetMixerRef.current.stopAllAction();
      hatchPetMixerRef.current = null;
    }
    hatchBlinkRigRef.current = null;
    hatchPetActionsRef.current = {};
    hatchPetClipStartedRef.current = '';

    const loader = createCachedGltfLoader();
    loader.load(hatchCompanionModelUrl, (gltf) => {
      if (cancelled) return;
      const pet = gltf.scene;
      stripStudioFloor(pet);
      applyPixarCharacterLook(pet);
      hatchBlinkRigRef.current = createCharacterBlinkRig(pet);
      const box = new THREE.Box3().setFromObject(pet);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const s = 0.88 / Math.max(size.y, 0.001);
      pet.scale.setScalar(s);
      pet.position.set(-center.x * s, -box.min.y * s, -center.z * s);
      holderPet.add(pet);
      hatchPetLoadedUrlRef.current = hatchCompanionModelUrl;

      if (gltf.animations.length > 0) {
        const mx = new THREE.AnimationMixer(pet);
        hatchPetMixerRef.current = mx;
        const acts: Partial<Record<AnimationClipName, THREE.AnimationAction>> = {};
        for (const clip of gltf.animations) {
          const nm = clip.name.toLowerCase() as AnimationClipName;
          const act = mx.clipAction(clip);
          act.setLoop(THREE.LoopRepeat, Infinity);
          acts[nm] = act;
        }
        hatchPetActionsRef.current = acts;
      }
    });

    return () => {
      cancelled = true;
      if (holderPet.children.length === 0) {
        hatchPetLoadedUrlRef.current = '';
      }
    };
  }, [mode, hatchCompanionModelUrl]);

  // 9. Home Collectible Trophy Shelf - physically displays up to 10 real 3D open-world treasures!
  useEffect(() => {
    const inRoom = mode === 'companion' && destinationId === 'home';
    const shelfGroup = trophyShelfGroupRef.current;
    const itemsHolder = trophyItemsHolderRef.current;
    if (!shelfGroup || !itemsHolder) return;

    const hasPlacedShelf = roomPlacements.some((p) => p.item_definition_id === 'item_trophy_shelf');
    const shouldShow = inRoom && homeZone === 'room' && hasPlacedShelf;
    shelfGroup.visible = shouldShow;
    if (!shouldShow) return;

    let cancelled = false;
    const loader = createCachedGltfLoader();

    // Load the carved-oak Trophy Shelf mesh safely under React StrictMode and ground it flush to y = 0!
    if (!trophyShelfLoadedRef.current && !shelfGroup.getObjectByName('trophy_shelf_mesh')) {
      loader.load('/models/PIKU_FURN_TROPHY_SHELF_V01.glb', (gltf) => {
        if (cancelled || shelfGroup.getObjectByName('trophy_shelf_mesh')) return;
        const obj = gltf.scene;
        obj.name = 'trophy_shelf_mesh';
        applyTactileObjectRealism(obj, 'oak_wood_trophy_shelf');
        const shelfBox = new THREE.Box3().setFromObject(obj);
        const yLift = Number.isFinite(shelfBox.min.y) && shelfBox.min.y < -0.005 ? -shelfBox.min.y : 0;
        if (yLift > 0) {
          obj.position.y += yLift;
          itemsHolder.position.y = yLift;
        }
        shelfGroup.add(obj);
        trophyShelfLoadedRef.current = true;
      });
    }

    // Load up to 10 real 3D collected treasures onto the shelf tiers (StrictMode-safe!)
    const needsItemsLoad =
      trophyLoadedKeyRef.current !== trophyKey ||
      (trophyItemIds.length > 0 && itemsHolder.children.length === 0);

    if (needsItemsLoad) {
      while (itemsHolder.children.length > 0) itemsHolder.remove(itemsHolder.children[0]);
      trophySpinNodesRef.current = [];
      if (trophyItemIds.length === 0) {
        trophyLoadedKeyRef.current = trophyKey;
      } else {
        const slots: Array<[number, number, number]> = [
          // Top tier aligned directly onto the 3 pink velvet pads (+ 4th tucked cleanly)
          [-0.30, 0.77, 0.04],
          [0.0, 0.77, 0.04],
          [0.30, 0.77, 0.04],
          // Lower tier aligned directly onto the 3 pink velvet pads
          [-0.30, 0.43, 0.04],
          [0.0, 0.43, 0.04],
          [0.30, 0.43, 0.04],
          // Top crown rail trophies (slots 7-10)
          [-0.34, 1.09, 0.02],
          [-0.14, 1.09, 0.02],
          [0.14, 1.09, 0.02],
          [0.34, 1.09, 0.02],
        ];

        const itemUrlMap = new Map(REAL_WORLD_ITEMS.map((it) => [it.itemId, it.modelUrl]));
        for (const pp of PARTNER_PLACES) {
          itemUrlMap.set(pp.logoItemId, pp.logoModelUrl);
          itemUrlMap.set(pp.keepsakeItemId, pp.keepsakeModelUrl);
        }
        let loadedCount = 0;
        const targets = trophyItemIds.slice(0, 10);

        targets.forEach((rawId, idx) => {
          const slot = slots[idx];
          const url = itemUrlMap.get(rawId) ?? `/models/PIKU_ITEM_${rawId.toUpperCase()}_V01.glb`;
          loader.load(
            url,
            (gltf) => {
              if (cancelled) return;
              const wrap = new THREE.Group();
              wrap.position.set(slot[0], slot[1], slot[2]);
              const item = gltf.scene;
              applyTactileObjectRealism(item, `${rawId} ${url}`);
              const box = new THREE.Box3().setFromObject(item);
              const sz = new THREE.Vector3();
              const ctr = new THREE.Vector3();
              box.getSize(sz);
              box.getCenter(ctr);
              const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
              const s = 0.20 / maxDim;
              item.scale.setScalar(s);
              item.position.set(-ctr.x * s, -box.min.y * s, -ctr.z * s);
              wrap.add(item);
              itemsHolder.add(wrap);
              trophySpinNodesRef.current.push(wrap);
              loadedCount += 1;
              if (loadedCount >= targets.length) {
                trophyLoadedKeyRef.current = trophyKey;
              }
            },
            undefined,
            (err) => console.warn('Failed to load trophy item GLB:', url, err),
          );
        });
      }
    }

    return () => {
      cancelled = true;
    };
  }, [mode, destinationId, trophyKey, placementKey, ownedKey, homeZone]);

  // 10. Interactive 3D Bouncy Ball Fetch Toss in Home Sanctuary!
  useEffect(() => {
    if (mode !== 'companion' || destinationId !== 'home' || ballTossTriggerKey <= 0) return;
    if (!ballGroupRef.current) return;

    if (!ballLoadedRef.current) {
      ballLoadedRef.current = true;
      const loader = createCachedGltfLoader();
      loader.load('/models/PIKU_TOY_BOUNCY_BALL_V01.glb', (gltf) => {
        if (!ballGroupRef.current) return;
        const obj = gltf.scene;
        applyTactileObjectRealism(obj, 'bouncy_ball_toy');
        const unitR = centerRollingMesh(obj);
        ballRadiusRef.current = Math.max(0.24, unitR * 1.55 + 0.018);
        BALL_HOME_REST_POS.y = getHomeFloorY(BALL_HOME_REST_POS.x, BALL_HOME_REST_POS.z) + ballRadiusRef.current;
        ballGroupRef.current.add(obj);
      });
    }

    const bs = ballStateRef.current;
    bs.active = true;
    bs.carried = false;
    bs.settleTimer = 0;
    bs.squash = 0.22;
    bs.pos.set(posRef.current.x + 0.35, 0.72, posRef.current.z + 0.55);
    const targetX = (Math.random() - 0.5) * 6.8;
    const targetZ = (Math.random() - 0.5) * 5.2;
    bs.vel.set((targetX - bs.pos.x) * 1.15, 3.15, (targetZ - bs.pos.z) * 1.15);
    homeMoveSpeedRef.current = 0.45;
    phaseRef.current = 'chase_ball';
    phaseTimerRef.current = 0;
    pikuSfx.ballToss();
  }, [ballTossTriggerKey, mode, destinationId]);

  // 11. Load individual 3D Meal/Treat Prop when feeding a specific dish (null = default Berry Bowl!)
  useEffect(() => {
    if (mode !== 'companion' || destinationId !== 'home' || !bowlFoodGroupRef.current) return;
    const group = bowlFoodGroupRef.current;
    if (!activeFoodAssetUrl) {
      loadedBowlFoodUrlRef.current = '';
      while (group.children.length > 0) {
        group.remove(group.children[0]);
      }
      return;
    }
    const targetUrl = activeFoodAssetUrl;
    if (loadedBowlFoodUrlRef.current === targetUrl && group.children.length > 0) return;

    let cancelled = false;
    const loader = createCachedGltfLoader();
    loader.load(targetUrl, (gltf) => {
      if (cancelled || !bowlFoodGroupRef.current) return;
      while (group.children.length > 0) group.remove(group.children[0]);
      const food = gltf.scene;
      applyTactileObjectRealism(food, `food ${targetUrl}`);
      const box = new THREE.Box3().setFromObject(food);
      const sz = new THREE.Vector3();
      const ctr = new THREE.Vector3();
      box.getSize(sz);
      box.getCenter(ctr);
      const s = 0.32 / Math.max(sz.x, sz.y, sz.z, 0.001);
      food.scale.setScalar(s);
      food.position.set(-ctr.x * s, -box.min.y * s, -ctr.z * s);
      group.add(food);
      loadedBowlFoodUrlRef.current = targetUrl;
    });

    return () => {
      cancelled = true;
    };
  }, [activeFoodAssetUrl, mode, destinationId]);

  // 12. Apply swappable Home Wallpaper, Wainscoting & Floor Style palette to the Grand 14m×11m Home Sanctuary!
  useEffect(() => {
    if (mode !== 'companion' || destinationId !== 'home' || !roomGroupRef.current) return;
    const theme = HOME_DECOR_THEMES.find((t) => t.id === homeDecorThemeId) ?? HOME_DECOR_THEMES[0];
    const wallColor = new THREE.Color(theme.wallTint);
    const wainscotColor = new THREE.Color(theme.wainscotTint);
    const floorColor = new THREE.Color(theme.floorTint);
    const applyTint = () => {
      if (!roomGroupRef.current) return;
      roomGroupRef.current.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const nm = (mesh.name || '').toLowerCase();
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (!mat || !mat.isMeshStandardMaterial) return;
        const mnm = (mat.name || '').toLowerCase();
        if (nm.includes('wainscot') || mnm.includes('wainscot')) {
          mat.color.copy(wainscotColor);
        } else if (nm.includes('wall') || mnm.includes('wall') || mnm.includes('plaster')) {
          mat.color.copy(wallColor);
        } else if (nm.includes('floor') || mnm.includes('floor') || nm.includes('plank')) {
          mat.color.copy(floorColor);
        }
      });
    };
    applyTint();
    const t1 = window.setTimeout(applyTint, 350);
    const t2 = window.setTimeout(applyTint, 1100);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [homeDecorThemeId, mode, destinationId, speciesSlug]);

  // 13. Execute live on-screen Adventure Kit tools in 3D open worlds (NO hand-socketing!)
  useEffect(() => {
    if (!kitToolTrigger || !kitToolTrigger.key || mode !== 'companion' || destinationId === 'home') return;
    const { toolId, toolName, modelUrl, actionType } = kitToolTrigger;
    const petPos = posRef.current.clone();
    const petYaw = yawRef.current;

    if (actionType === 'lantern') {
      const nextOn = kitLanternTimerRef.current <= 0;
      kitLanternTimerRef.current = nextOn ? 24 : 0;
      pikuSfx.lampToggle(nextOn);
      spawnVfx('sparkle', petPos.clone().add(new THREE.Vector3(0, 1.0, 0)), nextOn ? 10 : 4);
      onKitToolResultRef.current?.({
        toolId,
        lanternActive: nextOn,
        message: nextOn
          ? 'Lit the Brass Trail Lantern! A warm golden glow lights the path ahead.'
          : 'Tucked the Brass Trail Lantern away.',
      });
      return;
    }

    if (actionType === 'magnifying_glass' || actionType === 'compass') {
      let bestEntry: LivePickupRuntime | null = null;
      let bestDist = Infinity;
      for (const entry of pickupNodesRef.current.values()) {
        if (entry.collected) continue;
        const d = Math.hypot(entry.spec.pos[0] - petPos.x, entry.spec.pos[1] - petPos.z);
        if (d < bestDist) {
          bestDist = d;
          bestEntry = entry;
        }
      }
      pikuSfx.sparkle();
      if (bestEntry) {
        kitRadarTargetRef.current = new THREE.Vector3(bestEntry.spec.pos[0], 0, bestEntry.spec.pos[1]);
        kitRadarTimerRef.current = 12;
        spawnVfx('sparkle', new THREE.Vector3(bestEntry.spec.pos[0], 0.75, bestEntry.spec.pos[1]), 14);
        const dx = bestEntry.spec.pos[0] - petPos.x;
        const dz = bestEntry.spec.pos[1] - petPos.z;
        const dirNS = dz < -4 ? 'North' : dz > 4 ? 'South' : '';
        const dirEW = dx > 4 ? 'East' : dx < -4 ? 'West' : '';
        const cardinal = `${dirNS}${dirNS && dirEW ? '-' : ''}${dirEW}` || 'right nearby';
        onKitToolResultRef.current?.({
          toolId,
          message:
            actionType === 'magnifying_glass'
              ? `Scanned a sparkling ${bestEntry.spec.name} ${Math.round(bestDist)}m ${cardinal}! Follow the golden arrow!`
              : `Compass locked onto ${bestEntry.spec.name} (${Math.round(bestDist)}m ${cardinal})!`,
        });
      } else {
        onKitToolResultRef.current?.({
          toolId,
          message: 'Every scattered treasure in this world has already been found!',
        });
      }
      return;
    }

    if (actionType === 'shovel') {
      // Strictly check for an undug 3D X-marked Buried Treasure Mound within 2.85m!
      let nearestUndug: (typeof digSpotsRuntimeRef.current)[number] | null = null;
      let nearestDist = Infinity;
      for (const ds of digSpotsRuntimeRef.current) {
        if (ds.dug) continue;
        const d = Math.hypot(ds.spec.pos[0] - petPos.x, ds.spec.pos[1] - petPos.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestUndug = ds;
        }
      }

      if (!nearestUndug) {
        pikuSfx.tap();
        onKitToolResultRef.current?.({
          toolId,
          message:
            digSpotsRuntimeRef.current.length === 0
              ? 'There are no buried sand or soil mounds in this area. Try Tideglass Beach, Mosslight Forest, or Sunbeam Park!'
              : 'You already dug up every buried treasure mound here! Great digging!',
        });
        return;
      }

      if (nearestDist > 2.85) {
        // Not standing on a buried spot: point golden radar arrow to the closest X-marked mound instead of spawning free loot!
        pikuSfx.tap();
        kitRadarTargetRef.current = new THREE.Vector3(nearestUndug.spec.pos[0], 0, nearestUndug.spec.pos[1]);
        kitRadarTimerRef.current = 8;
        const dx = nearestUndug.spec.pos[0] - petPos.x;
        const dz = nearestUndug.spec.pos[1] - petPos.z;
        const dirNS = dz < -3 ? 'North' : dz > 3 ? 'South' : '';
        const dirEW = dx > 3 ? 'East' : dx < -3 ? 'West' : '';
        const cardinal = `${dirNS}${dirNS && dirEW ? '-' : ''}${dirEW}` || 'nearby';
        onKitToolResultRef.current?.({
          toolId,
          message: `Nothing buried right here! Walk to an X-marked treasure mound (${Math.round(nearestDist)}m ${cardinal}) to dig!`,
        });
        return;
      }

      // Standing right on an undug X-marked buried mound: unearth its real treasure ONCE!
      nearestUndug.dug = true;
      nearestUndug.mound.visible = false;
      nearestUndug.ring.visible = false;
      nearestUndug.hole.visible = true;
      kitDigTimerRef.current = 2.0;
      pikuSfx.dig();
      spawnVfx('dust', new THREE.Vector3(nearestUndug.spec.pos[0], 0.14, nearestUndug.spec.pos[1]), 12);
      spawnVfx('sparkle', new THREE.Vector3(nearestUndug.spec.pos[0], 0.58, nearestUndug.spec.pos[1]), 14);
      onKitToolResultRef.current?.({
        toolId,
        bonusPickup: nearestUndug.spec,
        message: `Dug up a buried ${nearestUndug.spec.emoji} ${nearestUndug.spec.name}! Tucked straight into your basket!`,
      });
      return;
    }

    if (actionType === 'deploy_prop' && modelUrl && deployedKitGroupRef.current) {
      const grp = deployedKitGroupRef.current;
      grp.visible = true;
      const placeX = THREE.MathUtils.clamp(petPos.x + Math.sin(petYaw + 0.35) * 2.35, -86, 86);
      const placeZ = THREE.MathUtils.clamp(petPos.z + Math.cos(petYaw + 0.35) * 2.35, -86, 86);
      const placeY = petPos.y;
      pikuSfx.sparkle();
      spawnVfx('sparkle', new THREE.Vector3(placeX, placeY + 0.9, placeZ), 14);

      const prev = grp.getObjectByName(`deployed_${toolId}`);
      if (prev) grp.remove(prev);
      deployedPropsRuntimeRef.current = deployedPropsRuntimeRef.current.filter((d) => d.toolId !== toolId);

      const propYaw = petYaw + Math.PI;
      const depKind: 'tent' | 'blanket' | 'umbrella' =
        toolId === 'camping_tent' ? 'tent' : toolId === 'picnic_blanket' ? 'blanket' : 'umbrella';
      deployedPropsRuntimeRef.current.push({
        toolId,
        kind: depKind,
        label:
          depKind === 'tent'
            ? 'Lie Inside Tent'
            : depKind === 'blanket'
              ? 'Sit on Picnic Blanket'
              : 'Lounge Under Umbrella',
        emoji: depKind === 'tent' ? '⛺' : depKind === 'blanket' ? '🧺' : '⛱️',
        pos: new THREE.Vector3(placeX, placeY, placeZ),
        yaw: propYaw,
        radius: depKind === 'tent' ? 3.2 : 2.8,
      });

      createCachedGltfLoader().load(modelUrl, (gltf) => {
        const prop = gltf.scene;
        prop.name = `deployed_${toolId}`;
        prop.userData.deployedToolId = toolId;
        prop.position.set(placeX, placeY, placeZ);
        prop.rotation.y = propYaw;
        prop.scale.setScalar(0.05);
        applyTactileObjectRealism(prop, `${toolId} ${modelUrl}`);
        prop.traverse((n) => {
          n.userData.deployedToolId = toolId;
        });
        grp.add(prop);
        deployedPopAnimsRef.current.push({ obj: prop, age: 0, targetScale: 1.0 });
      });

      onKitToolResultRef.current?.({
        toolId,
        deployedName: toolName,
        message:
          depKind === 'tent'
            ? `Pitched your 3D ${toolName}! Tap it or press Interact to curl up inside!`
            : depKind === 'blanket'
              ? `Spread out your 3D ${toolName}! Tap it or press Interact to sit down!`
              : `Planted your 3D ${toolName}! Tap it or press Interact to lounge in the shade!`,
      });
      return;
    }

    if (actionType === 'field_camera') {
      pikuSfx.cameraShutter();
      spawnVfx('sparkle', petPos.clone().add(new THREE.Vector3(0, 0.95, 0)), 8);
      let dataUrl: string | undefined;
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
        try {
          dataUrl = rendererRef.current.domElement.toDataURL('image/png');
        } catch {
          dataUrl = undefined;
        }
      }
      onKitToolResultRef.current?.({
        toolId,
        snapshotDataUrl: dataUrl,
        bonusCoins: 5,
        message: 'Click! Snapped a crisp adventure postcard!',
      });
      return;
    }

    if (actionType === 'spyglass') {
      pikuSfx.tap();
      targetCamDistRef.current = targetCamDistRef.current > 11.5 ? 5.4 : 14.5;
      targetCamPitchRef.current = targetCamDistRef.current > 11.5 ? 0.56 : 0.36;
      onKitToolResultRef.current?.({
        toolId,
        message:
          targetCamDistRef.current > 11.5
            ? 'Peering through the Brass Spyglass for a wide panoramic scout!'
            : 'Lowered the Brass Spyglass back to close explorer view.',
      });
      return;
    }

    if (actionType === 'thermos') {
      pikuSfx.coffeePour();
      spawnVfx('heart', petPos.clone().add(new THREE.Vector3(0, 0.95, 0)), 7);
      onKitToolResultRef.current?.({
        toolId,
        message: 'Poured a steaming cup of meadow tea! Feeling warm and refreshed~',
      });
      return;
    }

    if (actionType === 'sketchbook' || actionType === 'specimen_jar') {
      pikuSfx.sparkle();
      spawnVfx('sparkle', petPos.clone().add(new THREE.Vector3(0, 0.95, 0)), 12);
      onKitToolResultRef.current?.({
        toolId,
        bonusCoins: 8,
        message:
          actionType === 'sketchbook'
            ? 'Painted a lovely field sketch of this spot! (+8 Star Coins)'
            : 'Cataloged glowing specimens in the Specimen Jar! (+8 Star Coins)',
      });
    }
  }, [kitToolTrigger?.key]);

  // Teleport to a specific world spot (e.g. joining an Owner Meetup)
  useEffect(() => {
    if (!teleportSpot || destinationId === 'home') return;
    posRef.current.set(
      THREE.MathUtils.clamp(teleportSpot.x, -86, 86),
      0,
      THREE.MathUtils.clamp(teleportSpot.z, -86, 86),
    );
    velRef.current.set(0, 0);
  }, [teleportSpot?.key]);

  // 14. 3D Framed Home Photo Wall: hangs BOTH player-captured photos AND autonomous pet outing photos pinned to the wall!
  // Up to 6 pinned frames hang in the house; every single photo ever taken stays browsable in the Picture Book.
  const realWallPhotos = wallPhotos.filter((p) => p.hung_on_wall !== false);
  const wallPhotosKey = realWallPhotos
    .slice(0, 6)
    .map((p) => `${p.id}:${p.caption}:${p.hung_on_wall !== false ? '1' : '0'}:${p.image_data_url ? p.image_data_url.length : 0}`)
    .join('|');

  useEffect(() => {
    const grp = photoWallGroupRef.current;
    if (!grp) return;
    const inRoom = mode === 'companion' && destinationId === 'home' && homeZone === 'room';
    grp.visible = inRoom;
    if (!inRoom) return;

    const photosToHang = realWallPhotos.slice(0, 6);
    if (loadedPhotoWallKeyRef.current === wallPhotosKey && grp.children.length === photosToHang.length) {
      return;
    }

    while (grp.children.length > 0) grp.remove(grp.children[0]);
    if (photosToHang.length === 0) {
      loadedPhotoWallKeyRef.current = wallPhotosKey;
      return;
    }

    // 6 curated museum-gallery wall slots strictly on open cream wall panels (100% clear of BOTH back windows & clock!)
    const frameSlots: Array<{ pos: [number, number, number]; rotY: number }> = [
      { pos: [-1.18, 2.68, -5.22], rotY: 0.0 },
      { pos: [1.18, 2.68, -5.22], rotY: 0.0 },
      { pos: [6.72, 2.48, -2.15], rotY: -Math.PI / 2 },
      { pos: [6.72, 2.48, 0.45], rotY: -Math.PI / 2 },
      { pos: [-6.72, 2.48, 1.85], rotY: Math.PI / 2 },
      { pos: [6.72, 2.48, 2.85], rotY: -Math.PI / 2 },
    ];

    let cancelled = false;
    const frameWoodMat = new THREE.MeshStandardMaterial({ color: '#7D4F28', roughness: 0.56 });
    const frameBrassMat = new THREE.MeshStandardMaterial({ color: '#DFB048', roughness: 0.32, metalness: 0.65 });

    photosToHang.forEach((photo, idx) => {
      const slot = frameSlots[idx];
      if (!slot) return;
      const frameRoot = new THREE.Group();
      frameRoot.userData.wallPhotoId = photo.id;
      frameRoot.position.set(...slot.pos);
      frameRoot.rotation.y = slot.rotY;

      const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.92, 0.06), frameWoodMat);
      outerFrame.castShadow = true;
      frameRoot.add(outerFrame);

      const brassRim = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.80, 0.072), frameBrassMat);
      frameRoot.add(brassRim);

      const picMat = new THREE.MeshStandardMaterial({ color: '#FAF5E8', roughness: 0.45 });
      const picPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.72), picMat);
      picPlane.position.z = 0.04;
      frameRoot.add(picPlane);

      const nail = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), frameBrassMat);
      nail.position.set(0, 0.54, 0.02);
      frameRoot.add(nail);

      grp.add(frameRoot);

      drawPhotoIntoWallFrameCanvas(photo, companionName, speciesSlug, (canvas) => {
        if (cancelled) return;
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        picMat.map = tex;
        picMat.needsUpdate = true;
      });
    });

    loadedPhotoWallKeyRef.current = wallPhotosKey;
    return () => {
      cancelled = true;
    };
  }, [wallPhotosKey, mode, destinationId, companionName, speciesSlug, homeZone]);

  return (
    <div
      className="three-stage-wrap"
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
    >
      <div ref={containerRef} className="three-stage-canvas" />
      {loading && (
        <div className="stage-loading-badge">
          <span className="dot" /> Loading...
        </div>
      )}
    </div>
  );
};
