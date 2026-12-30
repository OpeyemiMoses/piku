import type { OutfitStateId } from '../features/stage/models.constants.ts';

export type Tab = 'home' | 'closet' | 'explore' | 'diary' | 'chat' | 'friends' | 'settings';

export const SPECIES_KEY = 'piku_selected_species_v1';
export const OUTFIT_KEY_PREFIX = 'piku_outfit_state_v1_';

export function loadSavedSpecies(): string {
  return localStorage.getItem(SPECIES_KEY) || 'easter_bunny';
}

export function loadSavedOutfit(slug: string): OutfitStateId {
  const val = localStorage.getItem(OUTFIT_KEY_PREFIX + slug) as OutfitStateId | null;
  if (val && ['bare', 'hat', 'top', 'bottoms', 'full'].includes(val)) return val;
  // Freshly hatched companions always start bare (natural fur/coat) until dressed in the Closet!
  return 'bare';
}

export const OUTFIT_ICONS: Record<OutfitStateId, string> = {
  bare: '🌿',
  hat: '👑',
  top: '🧥',
  bottoms: '👟',
  full: '✨',
};

export const FOOD_MODEL_FALLBACK_BY_ID: Record<string, string> = {
  food_honey_apple: '/models/PIKU_FOOD_HONEY_APPLE_V01.glb',
  food_frosted_donut: '/models/PIKU_FOOD_DONUT_V01.glb',
  food_berry_smoothie: '/models/PIKU_FOOD_SMOOTHIE_V01.glb',
  food_starlight_cupcake: '/models/PIKU_FOOD_CUPCAKE_V01.glb',
  food_pancake_stack: '/models/PIKU_FOOD_PANCAKE_STACK_V01.glb',
  food_ramen_bowl: '/models/PIKU_FOOD_RAMEN_BOWL_V01.glb',
  food_berry_pie: '/models/PIKU_FOOD_BERRY_PIE_V01.glb',
  food_crafted_apple_tart: '/models/PIKU_CRAFT_APPLE_TART_V01.glb',
  food_crafted_forest_cocoa: '/models/PIKU_CRAFT_FOREST_COCOA_V01.glb',
  food_crafted_starlight_elixir: '/models/PIKU_CRAFT_STARLIGHT_ELIXIR_V01.glb',
  item_berry_tart: '/models/PIKU_CRAFT_APPLE_TART_V01.glb',
  fest_gingerbread_cookie: '/models/PIKU_FEST_GINGERBREAD_V01.glb',
  fest_peppermint_cocoa: '/models/PIKU_FEST_PEPPERMINT_COCOA_V01.glb',
  fest_golden_mochi: '/models/PIKU_FEST_GOLDEN_MOCHI_V01.glb',
};

export function resolveFoodAssetUrl(itemDefId?: string, assetId?: string | null): string | null {
  if (assetId && assetId.startsWith('PIKU_')) {
    return `/models/${assetId}.glb`;
  }
  if (itemDefId && FOOD_MODEL_FALLBACK_BY_ID[itemDefId]) {
    return FOOD_MODEL_FALLBACK_BY_ID[itemDefId];
  }
  return null;
}

export function formatFoodPerks(boost?: Record<string, number> | null): string {
  if (!boost) return '';
  const labels: Record<string, string> = {
    hunger: 'Hunger',
    comfort: 'Comfort',
    energy: 'Energy',
    stimulation: 'Fun',
    rest: 'Rest',
    social: 'Social',
  };
  const parts = Object.entries(boost)
    .filter(([, v]) => typeof v === 'number' && v > 0)
    .map(([k, v]) => `+${Math.round(v)} ${labels[k] ?? k}`);
  return parts.length > 0 ? ` (${parts.join(', ')})` : '';
}
