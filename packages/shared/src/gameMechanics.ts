import type { DestinationId, GrowthStage } from './domain.js';
import { ITEM_CATALOGUE, SHOP_CATALOGUE } from './content.js';

export const PHOTO_CAPTURE_COSTS: Record<string, number> = {
  player_photobooth: 10,
  player_camera: 5,
};

export function getPhotoCaptureCost(source: string): number {
  return PHOTO_CAPTURE_COSTS[source] ?? 0;
}

export interface SpeciesPerkSpec {
  speciesSlug: string;
  speciesName: string;
  perkTitle: string;
  badgeEmoji: string;
  summary: string;
  favoriteBiome: DestinationId;
  mealBonusPct: number;
  restBonusPct: number;
  playBonusPct: number;
  comfortBonusPct: number;
  coinBonusPct: number;
  rareLuckPct: number;
  xpBonusPct: number;
  bondBonusPct: number;
}

export const SPECIES_PERKS: Record<string, SpeciesPerkSpec> = {
  easter_bunny: {
    speciesSlug: 'easter_bunny',
    speciesName: 'Spring Bunny',
    perkTitle: 'Meadow Sprinter',
    badgeEmoji: '🐇',
    summary: '+15% Star Coins from foraging and +15% joyful play stimulation.',
    favoriteBiome: 'park',
    mealBonusPct: 5,
    restBonusPct: 5,
    playBonusPct: 15,
    comfortBonusPct: 5,
    coinBonusPct: 15,
    rareLuckPct: 5,
    xpBonusPct: 5,
    bondBonusPct: 5,
  },
  mythical_unicorn: {
    speciesSlug: 'mythical_unicorn',
    speciesName: 'Royal Baby Alicorn',
    perkTitle: 'Starlight Blessing',
    badgeEmoji: '🦄',
    summary: '+18% Star Coins from finds & dividends, and +10% comfort aura.',
    favoriteBiome: 'city',
    mealBonusPct: 5,
    restBonusPct: 5,
    playBonusPct: 5,
    comfortBonusPct: 10,
    coinBonusPct: 18,
    rareLuckPct: 8,
    xpBonusPct: 8,
    bondBonusPct: 5,
  },
  dragon_lava: {
    speciesSlug: 'dragon_lava',
    speciesName: 'Fluffy Lava Dragon',
    perkTitle: 'Ember Spirit',
    badgeEmoji: '🐉',
    summary: '+20% play stimulation & arcade energy, plus +12% exploration XP.',
    favoriteBiome: 'arcade',
    mealBonusPct: 8,
    restBonusPct: 0,
    playBonusPct: 20,
    comfortBonusPct: 5,
    coinBonusPct: 10,
    rareLuckPct: 6,
    xpBonusPct: 12,
    bondBonusPct: 5,
  },
  diamond_fox: {
    speciesSlug: 'diamond_fox',
    speciesName: 'Crystal Fox',
    perkTitle: 'Treasure Keen Eye',
    badgeEmoji: '🦊',
    summary: '+14% rare treasure discovery luck and +12% Star Coins on finds.',
    favoriteBiome: 'crystal_cave',
    mealBonusPct: 0,
    restBonusPct: 5,
    playBonusPct: 8,
    comfortBonusPct: 5,
    coinBonusPct: 12,
    rareLuckPct: 14,
    xpBonusPct: 8,
    bondBonusPct: 5,
  },
  galaxy_cat: {
    speciesSlug: 'galaxy_cat',
    speciesName: 'Starlight Cat',
    perkTitle: 'Astral Seeker',
    badgeEmoji: '🐱',
    summary: '+15% XP from memories & discoveries, plus +10% rare treasure luck.',
    favoriteBiome: 'observatory',
    mealBonusPct: 5,
    restBonusPct: 10,
    playBonusPct: 5,
    comfortBonusPct: 8,
    coinBonusPct: 8,
    rareLuckPct: 10,
    xpBonusPct: 15,
    bondBonusPct: 5,
  },
  cloud_pup: {
    speciesSlug: 'cloud_pup',
    speciesName: 'Cloud Puppy',
    perkTitle: 'Loyal Bestie',
    badgeEmoji: '🐶',
    summary: '+25% caretaker bond & +18% comfort from cuddles and playtime.',
    favoriteBiome: 'park',
    mealBonusPct: 5,
    restBonusPct: 8,
    playBonusPct: 14,
    comfortBonusPct: 18,
    coinBonusPct: 5,
    rareLuckPct: 4,
    xpBonusPct: 8,
    bondBonusPct: 25,
  },
  elf_fawn: {
    speciesSlug: 'elf_fawn',
    speciesName: 'Woodland Elf Fawn',
    perkTitle: 'Forest Harvester',
    badgeEmoji: '🦌',
    summary: '+15% crafting & exploration XP, plus +12% comfort from nature.',
    favoriteBiome: 'forest',
    mealBonusPct: 8,
    restBonusPct: 8,
    playBonusPct: 5,
    comfortBonusPct: 12,
    coinBonusPct: 10,
    rareLuckPct: 8,
    xpBonusPct: 15,
    bondBonusPct: 8,
  },
  yeti_snow: {
    speciesSlug: 'yeti_snow',
    speciesName: 'Baby Snow Yeti',
    perkTitle: 'Cozy Winter Coat',
    badgeEmoji: '❄️',
    summary: '+22% nap & rest recovery and +14% warmth comfort in any weather.',
    favoriteBiome: 'hotsprings',
    mealBonusPct: 8,
    restBonusPct: 22,
    playBonusPct: 5,
    comfortBonusPct: 14,
    coinBonusPct: 6,
    rareLuckPct: 5,
    xpBonusPct: 6,
    bondBonusPct: 8,
  },
  moss_bear: {
    speciesSlug: 'moss_bear',
    speciesName: 'Moss Bear Cub',
    perkTitle: 'Deep Napper',
    badgeEmoji: '🐻',
    summary: '+20% rest & energy recovery and +14% hearty meal nourishment.',
    favoriteBiome: 'forest',
    mealBonusPct: 14,
    restBonusPct: 20,
    playBonusPct: 4,
    comfortBonusPct: 10,
    coinBonusPct: 6,
    rareLuckPct: 4,
    xpBonusPct: 6,
    bondBonusPct: 8,
  },
  ocean_otter: {
    speciesSlug: 'ocean_otter',
    speciesName: 'Pearl Sea Otter',
    perkTitle: 'Tidepool Diver',
    badgeEmoji: '🦦',
    summary: '+12% rare shell/treasure luck and +16% playful stimulation boost.',
    favoriteBiome: 'beach',
    mealBonusPct: 6,
    restBonusPct: 10,
    playBonusPct: 16,
    comfortBonusPct: 8,
    coinBonusPct: 12,
    rareLuckPct: 12,
    xpBonusPct: 8,
    bondBonusPct: 8,
  },
  honey_panda: {
    speciesSlug: 'honey_panda',
    speciesName: 'Honey Red-Panda',
    perkTitle: 'Master Foodie',
    badgeEmoji: '🐼',
    summary: '+24% hunger, energy & comfort perks from every bought or baked meal!',
    favoriteBiome: 'bakery_interior',
    mealBonusPct: 24,
    restBonusPct: 8,
    playBonusPct: 6,
    comfortBonusPct: 12,
    coinBonusPct: 8,
    rareLuckPct: 4,
    xpBonusPct: 8,
    bondBonusPct: 8,
  },
  ancient_griffin: {
    speciesSlug: 'ancient_griffin',
    speciesName: 'Rune Griffin-Owl',
    perkTitle: 'Ancient Wisdom',
    badgeEmoji: '🦉',
    summary: '+18% Growth XP from diaries, memories & exploring, plus +10% rare luck.',
    favoriteBiome: 'floating_ruins',
    mealBonusPct: 4,
    restBonusPct: 8,
    playBonusPct: 6,
    comfortBonusPct: 8,
    coinBonusPct: 10,
    rareLuckPct: 10,
    xpBonusPct: 18,
    bondBonusPct: 8,
  },
};

export function getSpeciesPerk(speciesId?: string | null): SpeciesPerkSpec {
  if (speciesId && SPECIES_PERKS[speciesId]) return SPECIES_PERKS[speciesId];
  return SPECIES_PERKS.easter_bunny;
}

export interface LifeStageSpec {
  stage: GrowthStage;
  title: string;
  badgeEmoji: string;
  minXp: number;
  nextXp: number;
  /** How much hunger the free Berry Bowl restores at this age (decreases as pet grows!) */
  berryHungerGain: number;
  /** Multiplier on bought & crafted hearty meals */
  heartyMealScale: number;
  /** Multiplier on bed rest & nap recovery */
  restRecoveryScale: number;
  /** Multiplier on toy play stimulation */
  playStimulationScale: number;
  /** Extra rare treasure discovery chance */
  rareLuckBonusPct: number;
  /** Extra daily Star Coins when claiming Trophy Shelf dividend */
  trophyDividendBonus: number;
  focusNeeds: Array<'hunger' | 'energy' | 'rest' | 'comfort' | 'stimulation' | 'social'>;
  whatItNeedsNow: string;
  unlockedHighlights: string[];
  nextStagePreview: string;
}

export const LIFE_STAGE_SPECS: Record<GrowthStage, LifeStageSpec> = {
  baby: {
    stage: 'baby',
    title: 'Baby',
    badgeEmoji: '🐣',
    minXp: 0,
    nextXp: 100,
    berryHungerGain: 16,
    heartyMealScale: 1.0,
    restRecoveryScale: 1.15,
    playStimulationScale: 1.0,
    rareLuckBonusPct: 0,
    trophyDividendBonus: 0,
    focusNeeds: ['rest', 'comfort', 'hunger'],
    whatItNeedsNow: 'Needs cozy bed naps, warm comfort hugs, and light berries or apples while getting used to its new home.',
    unlockedHighlights: [
      'Free Berry Bowl nourishes Baby well (+16 hunger)',
      '+15% gentler nap recovery in its Pet Bed',
      'Forms its first 2 core personality traits',
    ],
    nextStagePreview: 'At Sprout (100 XP): +10% hearty meal & play perks, full kit crafting efficiency, and +5% rare treasure luck.',
  },
  sprout: {
    stage: 'sprout',
    title: 'Sprout',
    badgeEmoji: '🌱',
    minXp: 100,
    nextXp: 300,
    berryHungerGain: 11,
    heartyMealScale: 1.12,
    restRecoveryScale: 1.06,
    playStimulationScale: 1.15,
    rareLuckBonusPct: 5,
    trophyDividendBonus: 2,
    focusNeeds: ['stimulation', 'social', 'hunger'],
    whatItNeedsNow: 'Growing curious and energetic! Craves room toys (ball, teddy, drum), meeting friends, and real snacks.',
    unlockedHighlights: [
      '+15% playtime joy & +12% hearty meal perks',
      '+5% rare treasure luck on adventures',
      'Starts craving real meals over starter berries',
    ],
    nextStagePreview: 'At Grown (300 XP): +20% hearty meal perks, +10% rare luck, rich independent outings, and secret biome mastery.',
  },
  grown: {
    stage: 'grown',
    title: 'Grown',
    badgeEmoji: '🌿',
    minXp: 300,
    nextXp: 600,
    berryHungerGain: 6,
    heartyMealScale: 1.22,
    restRecoveryScale: 1.0,
    playStimulationScale: 1.12,
    rareLuckBonusPct: 10,
    trophyDividendBonus: 4,
    focusNeeds: ['hunger', 'social', 'stimulation'],
    whatItNeedsNow: 'An independent adventurer! Starter berries barely fill a Grown tummy; keep hearty meals on your Dining Table and build close friendships.',
    unlockedHighlights: [
      '+22% hearty meal & crafted food perks (berries only give +6)',
      '+10% rare treasure luck & +4 bonus Trophy Shelf coins/day',
      'Thrives on deep adventures, crafting & friend visits',
    ],
    nextStagePreview: 'At Radiant Adult (600 XP): Golden 3D Radiant Aura, +15% rare treasure luck, +25% meal & +20% rest mastery.',
  },
  radiant: {
    stage: 'radiant',
    title: 'Radiant Adult',
    badgeEmoji: '✨',
    minXp: 600,
    nextXp: 600,
    berryHungerGain: 6,
    heartyMealScale: 1.28,
    restRecoveryScale: 1.2,
    playStimulationScale: 1.18,
    rareLuckBonusPct: 15,
    trophyDividendBonus: 8,
    focusNeeds: ['social', 'stimulation', 'comfort'],
    whatItNeedsNow: 'A beloved, resilient adult companion! Thrives on rare treasure hunts, deep friendships, legacy diary stories, and cozy sanctuary decor.',
    unlockedHighlights: [
      '3D Golden Radiant Aura & +15% rare treasure luck',
      '+28% hearty meal perks & +20% deep rest recovery',
      '+8 bonus Star Coins on daily Trophy Shelf dividends',
    ],
    nextStagePreview: 'Maximum life stage achieved! Keep collecting rare treasures, crafting keepsakes, and growing lifelong bonds.',
  },
};

export function getLifeStageSpec(stage?: GrowthStage | string | null): LifeStageSpec {
  if (stage && stage in LIFE_STAGE_SPECS) return LIFE_STAGE_SPECS[stage as GrowthStage];
  return LIFE_STAGE_SPECS.baby;
}

export interface ActiveRoomBuff {
  itemId: string;
  label: string;
  emoji: string;
  effectText: string;
}

export interface HomeSanctuaryBuffSummary {
  mealBonusPct: number;
  restBonusPct: number;
  playBonusPct: number;
  comfortBonusPct: number;
  xpBonusPct: number;
  hasTrophyShelf: boolean;
  trophyDailyDividend: number;
  activeBuffs: ActiveRoomBuff[];
}

export function computeHomeSanctuaryBuffs(
  placedItemIds: string[],
  uniqueRareTreasureCount: number,
  stage: GrowthStage = 'baby',
): HomeSanctuaryBuffSummary {
  const placed = new Set(placedItemIds);
  let mealBonusPct = 0;
  let restBonusPct = 0;
  let playBonusPct = 0;
  let comfortBonusPct = 0;
  let xpBonusPct = 0;
  const activeBuffs: ActiveRoomBuff[] = [];

  if (placed.has('item_royal_bed')) {
    restBonusPct += 22;
    comfortBonusPct += 8;
    activeBuffs.push({ itemId: 'item_royal_bed', label: 'Royal Velvet Bed', emoji: '🛏️', effectText: '+22% Rest & +8% Comfort' });
  }
  if (placed.has('item_dining_table')) {
    mealBonusPct += 18;
    activeBuffs.push({ itemId: 'item_dining_table', label: 'Cozy Dining Table', emoji: '🍽️', effectText: '+18% Plated Meal Perks' });
  }
  if (placed.has('item_bookshelf')) {
    xpBonusPct += 12;
    activeBuffs.push({ itemId: 'item_bookshelf', label: 'Storybook Bookcase', emoji: '📚', effectText: '+12% Care & Diary XP' });
  }
  if (placed.has('item_display_pedestal')) {
    comfortBonusPct += 14;
    activeBuffs.push({ itemId: 'item_display_pedestal', label: 'Velvet Pedestal', emoji: '🏛️', effectText: '+14% Comfort Aura' });
  }
  if (placed.has('item_moonstone_lamp') || placed.has('item_warm_lamp')) {
    const isMoon = placed.has('item_moonstone_lamp');
    comfortBonusPct += isMoon ? 12 : 8;
    activeBuffs.push({
      itemId: isMoon ? 'item_moonstone_lamp' : 'item_warm_lamp',
      label: isMoon ? 'Moonstone Lamp' : 'Warm Bedside Lamp',
      emoji: isMoon ? '🌙' : '💡',
      effectText: `+${isMoon ? 12 : 8}% Cozy Comfort`,
    });
  }
  if (placed.has('item_starlight_rug') || placed.has('item_woven_rug')) {
    const isStar = placed.has('item_starlight_rug');
    restBonusPct += isStar ? 10 : 6;
    playBonusPct += isStar ? 8 : 5;
    activeBuffs.push({
      itemId: isStar ? 'item_starlight_rug' : 'item_woven_rug',
      label: isStar ? 'Starlight Rug' : 'Woven Rug',
      emoji: isStar ? '🌌' : '🧶',
      effectText: `+${isStar ? 10 : 6}% Rest & +${isStar ? 8 : 5}% Play`,
    });
  }
  if (placed.has('item_velvet_armchair') || placed.has('item_cozy_armchair')) {
    const isVelvet = placed.has('item_velvet_armchair');
    restBonusPct += isVelvet ? 12 : 8;
    comfortBonusPct += isVelvet ? 10 : 6;
    activeBuffs.push({
      itemId: isVelvet ? 'item_velvet_armchair' : 'item_cozy_armchair',
      label: isVelvet ? 'Velvet Wingback' : 'Reading Armchair',
      emoji: '🪑',
      effectText: `+${isVelvet ? 12 : 8}% Rest & Comfort`,
    });
  }

  const toySpecs: Array<[string, string, string]> = [
    ['toy_bouncy_ball', 'Bouncy Ball', '🏐'],
    ['toy_plush_teddy', 'Plush Teddy', '🧸'],
    ['toy_bubble_wand', 'Bubble Wand', '🫧'],
    ['toy_wooden_drum', 'Toy Drum', '🥁'],
  ];
  let placedToys = 0;
  for (const [id] of toySpecs) {
    if (placed.has(id)) placedToys += 1;
  }
  if (placedToys > 0) {
    const toyBonus = placedToys * 8;
    playBonusPct += toyBonus;
    comfortBonusPct += placedToys * 4;
    activeBuffs.push({
      itemId: 'toys_bundle',
      label: `${placedToys} Room Toy${placedToys === 1 ? '' : 's'}`,
      emoji: '🧸',
      effectText: `+${toyBonus}% Play Joy & +${placedToys * 4}% Comfort`,
    });
  }

  const hasTrophyShelf = placed.has('item_trophy_shelf');
  const stageSpec = getLifeStageSpec(stage);
  const trophyDailyDividend = hasTrophyShelf
    ? Math.min(40, 6 + Math.min(10, uniqueRareTreasureCount) * 3 + stageSpec.trophyDividendBonus)
    : 0;
  if (hasTrophyShelf) {
    activeBuffs.push({
      itemId: 'item_trophy_shelf',
      label: 'Trophy Shelf',
      emoji: '🏆',
      effectText: `+${trophyDailyDividend} 🪙/day Passive Dividend`,
    });
  }

  return {
    mealBonusPct,
    restBonusPct,
    playBonusPct,
    comfortBonusPct,
    xpBonusPct,
    hasTrophyShelf,
    trophyDailyDividend,
    activeBuffs,
  };
}

// ==================== PET NAMING CONVENTION & UNIQUE TAGS ====================
const RESERVED_OR_BLOCKED_NAMES = new Set([
  'admin',
  'administrator',
  'moderator',
  'system',
  'support',
  'official',
  'staff',
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'cunt',
  'dick',
  'slut',
  'whore',
  'nigger',
  'faggot',
]);

export function validateCompanionName(rawInput: string):
  | { ok: true; normalizedName: string }
  | { ok: false; error: string } {
  const collapsed = String(rawInput ?? '').trim().replace(/\s+/g, ' ');
  if (collapsed.length < 2) {
    return { ok: false, error: 'Pet name must be at least 2 characters long.' };
  }
  if (collapsed.length > 18) {
    return { ok: false, error: 'Pet name must be 18 characters or shorter.' };
  }
  if (!/^[A-Za-z][A-Za-z0-9 '\-]{1,17}$/.test(collapsed)) {
    return {
      ok: false,
      error: 'Start with a letter and use only letters, numbers, spaces, hyphens, or apostrophes.',
    };
  }
  const lowerWords = collapsed.toLowerCase().split(/[\s\-']+/).filter(Boolean);
  if (RESERVED_OR_BLOCKED_NAMES.has(collapsed.toLowerCase()) || lowerWords.some((w) => RESERVED_OR_BLOCKED_NAMES.has(w))) {
    return { ok: false, error: 'Please choose a warm, friendly companion name.' };
  }

  // Clean title-casing while preserving intentional apostrophe capitalization like "Pip's"
  const normalizedName = collapsed
    .split(' ')
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : ''))
    .join(' ');
  return { ok: true, normalizedName };
}

export function generatePetTag(seedText?: string): string {
  if (seedText) {
    let h = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      h ^= seedText.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const n = 1000 + (Math.abs(h) % 9000);
    return String(n);
  }
  return String(1000 + Math.floor(Math.random() * 9000));
}

export function formatPetHandle(name: string, petTag?: string | null): string {
  return petTag ? `${name}#${petTag}` : name;
}

// ==================== COIN ECONOMY & QUICK-SELL VALUATION ====================
export function computeQuickSellPrice(itemDefinitionId: string): number {
  const shopEntry = SHOP_CATALOGUE.find((s) => s.itemDefinitionId === itemDefinitionId);
  if (shopEntry) {
    // Market quick-sell buys back at 50% retail (Phase 2 Player Bazaar lets you set up to 85%!)
    return Math.max(3, Math.floor(shopEntry.priceCoins * 0.5));
  }
  const def = ITEM_CATALOGUE[itemDefinitionId];
  if (!def) return 6;
  if (itemDefinitionId.startsWith('partner_logo_') || itemDefinitionId.startsWith('keep_')) return 24;
  if (def.rarity === 'rare') return 20;
  if (def.rarity === 'uncommon') return 11;
  return 6;
}
