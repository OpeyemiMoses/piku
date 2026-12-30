import { getPartnerPlaceForDestination } from './partnerWorlds.ts';

export type OutfitStateId = 'bare' | 'hat' | 'top' | 'bottoms' | 'full';
export type AnimationClipName =
  | 'idle'
  | 'walk'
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
  | 'angry'
  | 'happy_bounce'
  | 'wave'
  | 'sleep'
  | 'eat'
  | 'sit';

export interface HomeDecorTheme {
  id: string;
  label: string;
  wallTint: string;
  wainscotTint: string;
  floorTint: string;
  swatch: string;
}

export const HOME_DECOR_THEMES: HomeDecorTheme[] = [
  { id: 'default', label: 'Original Species', wallTint: '#FFFFFF', wainscotTint: '#FFFFFF', floorTint: '#FFFFFF', swatch: 'linear-gradient(135deg,#F8EFE2,#D4AE80)' },
  { id: 'meadow_sage', label: 'Meadow Sage', wallTint: '#C8EAC7', wainscotTint: '#72A97A', floorTint: '#DFC29A', swatch: 'linear-gradient(135deg,#B8E3B7,#6EA577)' },
  { id: 'starlight_lilac', label: 'Starlight Lilac', wallTint: '#DDD0FC', wainscotTint: '#9B7CD8', floorTint: '#DDD2EE', swatch: 'linear-gradient(135deg,#D5C4FB,#9574D4)' },
  { id: 'sunset_peach', label: 'Sunset Peach', wallTint: '#FCD0B4', wainscotTint: '#D87E66', floorTint: '#DB9D78', swatch: 'linear-gradient(135deg,#FBC4A2,#D3775F)' },
  { id: 'sky_cloud', label: 'Sky Blue Birch', wallTint: '#BEE4FF', wainscotTint: '#65A4D4', floorTint: '#F2E2C4', swatch: 'linear-gradient(135deg,#B2DEFF,#5E9ECE)' },
  { id: 'cozy_cocoa', label: 'Cozy Cocoa', wallTint: '#E8CEB2', wainscotTint: '#8C6046', floorTint: '#9C6D4B', swatch: 'linear-gradient(135deg,#E2C4A4,#83563C)' },
];

export interface HomeRoomConfig {
  roomName: string;
  roomModelUrl: string;
  furnishingsModelUrl: string;
  bedModelUrl: string;
  rugModelUrl: string;
  bowlModelUrl: string;
  heroPropName: string;
  heroPropLine: string;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  hemiGround: string;
}

export const HOME_ROOM_BY_SPECIES: Record<string, HomeRoomConfig> = {
  easter_bunny: {
    roomName: 'Meadow Cottage',
    roomModelUrl: '/models/PIKU_HOME_SANCTUARY_ROOM_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_EASTER_BUNNY_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_PET_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_WOVEN_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Carrot Garden Planter',
    heroPropLine: 'My sweet meadow carrots are sprouting so nicely!',
    skyTop: '#DCEEFF',
    skyMid: '#FAF5EA',
    skyBot: '#EFE2CB',
    hemiGround: '#D9C8AE',
  },
  mythical_unicorn: {
    roomName: 'Starlight Palace',
    roomModelUrl: '/models/PIKU_HOME_STARLIGHT_PALACE_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_MYTHICAL_UNICORN_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_ROYAL_PET_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_STARLIGHT_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Crystal Starlight Harp',
    heroPropLine: 'Listen to the shimmering melody on my Starlight Harp!',
    skyTop: '#DDD5F8',
    skyMid: '#F5F0FC',
    skyBot: '#E8DFF4',
    hemiGround: '#CFC2E3',
  },
  dragon_lava: {
    roomName: 'Ember Hearth Den',
    roomModelUrl: '/models/PIKU_HOME_EMBER_HEARTH_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_DRAGON_LAVA_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_EMBER_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_EMBER_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Dragon Forge Anvil & Crystals',
    heroPropLine: 'My glowing ember crystals keep the whole den toasty!',
    skyTop: '#F9D8C2',
    skyMid: '#FBF0E6',
    skyBot: '#EBD6C8',
    hemiGround: '#C9A896',
  },
  diamond_fox: {
    roomName: 'Frost Crystal Chalet',
    roomModelUrl: '/models/PIKU_HOME_FROST_CHALET_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_DIAMOND_FOX_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_FROST_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_FROST_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Prism Crystal Fountain',
    heroPropLine: 'Look at the aurora sparkles dancing off my crystal fountain!',
    skyTop: '#CBE8FA',
    skyMid: '#EEF7FC',
    skyBot: '#DCECF7',
    hemiGround: '#BFD6E8',
  },
  galaxy_cat: {
    roomName: 'Midnight Observatory',
    roomModelUrl: '/models/PIKU_HOME_MIDNIGHT_OBSERVATORY_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_GALAXY_CAT_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_COSMIC_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_COSMIC_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Brass Star-Gazing Telescope',
    heroPropLine: 'I spotted three shooting stars through my brass telescope!',
    skyTop: '#CEC8F0',
    skyMid: '#EAE6F8',
    skyBot: '#DDD7F0',
    hemiGround: '#B6AED9',
  },
  cloud_pup: {
    roomName: 'Skycloud Loft',
    roomModelUrl: '/models/PIKU_HOME_SKYCLOUD_LOFT_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_CLOUD_PUP_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_CLOUD_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_CLOUD_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Crescent Moon Swing',
    heroPropLine: 'Swinging on my fluffy crescent moon feels like floating!',
    skyTop: '#D4ECFF',
    skyMid: '#FBF4F0',
    skyBot: '#F2E7E4',
    hemiGround: '#DECFC9',
  },
  elf_fawn: {
    roomName: 'Emerald Hollow',
    roomModelUrl: '/models/PIKU_HOME_EMERALD_HOLLOW_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_ELF_FAWN_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_EMERALD_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_EMERALD_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Fairy Wishing Shrine',
    heroPropLine: 'The woodland fireflies love gathering around my wishing pool!',
    skyTop: '#CEEBD8',
    skyMid: '#F2F7EB',
    skyBot: '#E1ECD9',
    hemiGround: '#BBD1B4',
  },
  yeti_snow: {
    roomName: 'Glacier Cabin',
    roomModelUrl: '/models/PIKU_HOME_GLACIER_CABIN_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_YETI_SNOW_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_ARCTIC_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_ARCTIC_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Firewood Rack & Sled',
    heroPropLine: 'My red toboggan sled is waxed and ready for snowy hills!',
    skyTop: '#CCE5F5',
    skyMid: '#F2F6FA',
    skyBot: '#E0EAF2',
    hemiGround: '#C2D2E0',
  },
  moss_bear: {
    roomName: 'Toadstool Den',
    roomModelUrl: '/models/PIKU_HOME_TOADSTOOL_DEN_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_MOSS_BEAR_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_MOSS_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_MOSS_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Herbal Tea Cauldron',
    heroPropLine: 'Mmm, peppermint and forest chamomile brewing in my cauldron!',
    skyTop: '#E2EBD2',
    skyMid: '#F7F1E2',
    skyBot: '#E8DEC7',
    hemiGround: '#C9BE9F',
  },
  ocean_otter: {
    roomName: 'Coral Cove Cabin',
    roomModelUrl: '/models/PIKU_HOME_CORAL_COVE_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_OCEAN_OTTER_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_CORAL_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_CORAL_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Mini Reef Aquarium',
    heroPropLine: 'Look at the glowing coral swaying inside my reef tank!',
    skyTop: '#C8EEF0',
    skyMid: '#EFF9F8',
    skyBot: '#E5EFEA',
    hemiGround: '#B8D4D0',
  },
  honey_panda: {
    roomName: 'Honeycomb Bakery Loft',
    roomModelUrl: '/models/PIKU_HOME_HONEYCOMB_LOFT_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_HONEY_PANDA_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_HONEY_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_HONEY_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Brick Bakery Oven',
    heroPropLine: 'Fresh honey scones are warming inside my brick oven!',
    skyTop: '#FAE8C8',
    skyMid: '#FDF6E8',
    skyBot: '#F2E3C9',
    hemiGround: '#DAC39F',
  },
  ancient_griffin: {
    roomName: 'Ancient Rune Study',
    roomModelUrl: '/models/PIKU_HOME_RUNE_STUDY_V01.glb',
    furnishingsModelUrl: '/models/PIKU_HOME_FURN_ANCIENT_GRIFFIN_V01.glb',
    bedModelUrl: '/models/PIKU_FURN_RUNE_BED_V01.glb',
    rugModelUrl: '/models/PIKU_FURN_RUNE_RUG_V01.glb',
    bowlModelUrl: '/models/PIKU_FURN_FEED_BOWL_V01.glb',
    heroPropName: 'Ancient Brass Rune Orrery',
    heroPropLine: 'The turquoise runes spin whenever the constellations align!',
    skyTop: '#CDE6E4',
    skyMid: '#F5EFE2',
    skyBot: '#E8DFCC',
    hemiGround: '#C7BBA3',
  },
};

export function getHomeRoomConfig(speciesSlug?: string | null): HomeRoomConfig {
  if (speciesSlug && HOME_ROOM_BY_SPECIES[speciesSlug]) {
    return HOME_ROOM_BY_SPECIES[speciesSlug];
  }
  return HOME_ROOM_BY_SPECIES.easter_bunny;
}

export interface OutfitStateOption {
  id: OutfitStateId;
  label: string;
  shortLabel: string;
  description: string;
  modelUrl: string;
}

export interface SpeciesEntry {
  slug: string;
  name: string;
  eggName: string;
  eggModelUrl: string;
  baseModelUrl: string;
  accentBg: string;
  accentText: string;
  wardrobeReady: boolean;
  outfitThemeName?: string;
  outfitStates: OutfitStateOption[];
  defaultLines: {
    greeting: string;
    feed: string;
    play: string;
    rest: string;
    outfit: string;
  };
}

export const SPECIES_CATALOGUE: SpeciesEntry[] = [
  {
    slug: 'easter_bunny',
    name: 'Spring Bunny',
    eggName: 'Easter Egg',
    eggModelUrl: '/models/PIKU_EGG_EASTER_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_EASTER_BUNNY_V01.glb',
    accentBg: '#E8F4FF',
    accentText: '#144472',
    wardrobeReady: true,
    outfitThemeName: 'Street Wardrobe',
    outfitStates: [
      {
        id: 'bare',
        label: 'Natural Fur',
        shortLabel: 'Bare',
        description: 'Soft cream bunny fur & clover spot',
        modelUrl: '/models/PIKU_COMP_EASTER_BUNNY_V01.glb',
      },
      {
        id: 'hat',
        label: 'Star Baseball Cap',
        shortLabel: 'Cap',
        description: 'Cornflower cap tailored around long ears',
        modelUrl: '/models/PIKU_OUTFIT_EASTER_BUNNY_STREET_CAP_V01.glb',
      },
      {
        id: 'top',
        label: 'Sage Street Hoodie',
        shortLabel: 'Hoodie',
        description: 'Cozy sage pullover hoodie with pocket',
        modelUrl: '/models/PIKU_OUTFIT_EASTER_BUNNY_STREET_HOODIE_V01.glb',
      },
      {
        id: 'bottoms',
        label: 'Shorts & Sneakers',
        shortLabel: 'Bottoms',
        description: 'Denim trail shorts & coral kicks',
        modelUrl: '/models/PIKU_OUTFIT_EASTER_BUNNY_STREET_BOTTOMS_V01.glb',
      },
      {
        id: 'full',
        label: 'Full Street Outfit',
        shortLabel: 'Full Fit',
        description: 'Complete signature Street Wardrobe',
        modelUrl: '/models/PIKU_OUTFIT_EASTER_BUNNY_STREET_FULL_V01.glb',
      },
    ],
    defaultLines: {
      greeting: "I'm ready to hop outside!",
      feed: 'Mmm, sweetest honey berry!',
      play: 'Hehe, watch my happy jump!',
      rest: 'Curling up for a soft nap~',
      outfit: 'How does my outfit look?',
    },
  },
  {
    slug: 'mythical_unicorn',
    name: 'Royal Baby Alicorn',
    eggName: 'Mythical Egg',
    eggModelUrl: '/models/PIKU_EGG_MYTHICAL_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_MYTHICAL_UNICORN_V01.glb',
    accentBg: '#F4ECFF',
    accentText: '#4B227A',
    wardrobeReady: true,
    outfitThemeName: 'Royal Starlight',
    outfitStates: [
      {
        id: 'bare',
        label: 'Natural Coat',
        shortLabel: 'Bare',
        description: 'Pearlescent ivory coat & starry mane',
        modelUrl: '/models/PIKU_COMP_MYTHICAL_UNICORN_V01.glb',
      },
      {
        id: 'hat',
        label: 'Starlight Crown',
        shortLabel: 'Crown',
        description: 'Brushed rose-gold amethyst mini crown',
        modelUrl: '/models/PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_CROWN_V01.glb',
      },
      {
        id: 'top',
        label: 'Royal Velvet Jacket',
        shortLabel: 'Jacket',
        description: 'Plum velvet jacket with gold filigree',
        modelUrl: '/models/PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_JACKET_V01.glb',
      },
      {
        id: 'bottoms',
        label: 'Starry Skirt & Boots',
        shortLabel: 'Bottoms',
        description: 'Pleated starlight skirt & ruby boots',
        modelUrl: '/models/PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_BOTTOMS_V01.glb',
      },
      {
        id: 'full',
        label: 'Full Royal Outfit',
        shortLabel: 'Full Fit',
        description: 'Complete Royal Starlight Wardrobe',
        modelUrl: '/models/PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_FULL_V01.glb',
      },
    ],
    defaultLines: {
      greeting: 'My wings feel extra sparkly today!',
      feed: 'Ooh, delicious starlight snack!',
      play: 'Yay!! Flutter hop!',
      rest: 'Dreaming among soft clouds~',
      outfit: 'I feel like royalty in this!',
    },
  },
  {
    slug: 'dragon_lava',
    name: 'Fluffy Lava Dragon',
    eggName: 'Lava Dragon Egg',
    eggModelUrl: '/models/PIKU_EGG_DRAGON_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_DRAGON_LAVA_V01.glb',
    accentBg: '#FFF0E6',
    accentText: '#8C350A',
    wardrobeReady: true,
    outfitThemeName: 'Ember Explorer',
    outfitStates: [
      { id: 'bare', label: 'Natural Scales', shortLabel: 'Bare', description: 'Warm volcanic scales & orange tuft', modelUrl: '/models/PIKU_COMP_DRAGON_LAVA_V01.glb' },
      { id: 'hat', label: 'Explorer Goggle Cap', shortLabel: 'Cap', description: 'Brass-goggled adventurer cap', modelUrl: '/models/PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_HAT_V01.glb' },
      { id: 'top', label: 'Ember Field Jacket', shortLabel: 'Jacket', description: 'Fire-trimmed adventure vest & scarf', modelUrl: '/models/PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_JACKET_V01.glb' },
      { id: 'bottoms', label: 'Trail Shorts & Boots', shortLabel: 'Bottoms', description: 'Sturdy volcano-trail shorts & boots', modelUrl: '/models/PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_BOTTOMS_V01.glb' },
      { id: 'full', label: 'Full Explorer Outfit', shortLabel: 'Full Fit', description: 'Complete Ember Explorer Wardrobe', modelUrl: '/models/PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_FULL_V01.glb' },
    ],
    defaultLines: {
      greeting: 'My ember fur is nice and toasty!',
      feed: 'Crunchy warm treat! Yum!',
      play: 'Watch me flap my dragon wings!',
      rest: 'Curled up warm as an ember~',
      outfit: 'Ready for a fiery adventure in this!',
    },
  },
  {
    slug: 'diamond_fox',
    name: 'Crystal Fox',
    eggName: 'Diamond Egg',
    eggModelUrl: '/models/PIKU_EGG_DIAMOND_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_DIAMOND_FOX_V01.glb',
    accentBg: '#E6F7FF',
    accentText: '#115173',
    wardrobeReady: true,
    outfitThemeName: 'Winter Knit',
    outfitStates: [
      { id: 'bare', label: 'Crystal Fur', shortLabel: 'Bare', description: 'Frost-white fur & diamond ear tips', modelUrl: '/models/PIKU_COMP_DIAMOND_FOX_V01.glb' },
      { id: 'hat', label: 'Pom-Pom Knit Beanie', shortLabel: 'Beanie', description: 'Striped frost-blue knit beanie with fluffy pom', modelUrl: '/models/PIKU_OUTFIT_DIAMOND_FOX_WINTER_BEANIE_V01.glb' },
      { id: 'top', label: 'Snowflake Knit Sweater', shortLabel: 'Sweater', description: 'Cream cable-knit sweater with crystal snowflake', modelUrl: '/models/PIKU_OUTFIT_DIAMOND_FOX_WINTER_SWEATER_V01.glb' },
      { id: 'bottoms', label: 'Snow Pants & Fur Boots', shortLabel: 'Bottoms', description: 'Cozy winter joggers & fleece-lined snow boots', modelUrl: '/models/PIKU_OUTFIT_DIAMOND_FOX_WINTER_BOTTOMS_V01.glb' },
      { id: 'full', label: 'Full Winter Outfit', shortLabel: 'Full Fit', description: 'Complete Winter Knit Wardrobe', modelUrl: '/models/PIKU_OUTFIT_DIAMOND_FOX_WINTER_FULL_V01.glb' },
    ],
    defaultLines: {
      greeting: 'My crystal ears are catching the sunlight!',
      feed: 'Crisp and sweet! Thank you!',
      play: 'Catch me if you can!',
      rest: 'Tucking my fluffy tail around me~',
      outfit: 'Toasty and sparkling in my winter knit!',
    },
  },
  {
    slug: 'galaxy_cat',
    name: 'Starlight Cat',
    eggName: 'Galaxy Egg',
    eggModelUrl: '/models/PIKU_EGG_GALAXY_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_GALAXY_CAT_V01.glb',
    accentBg: '#EFEAFF',
    accentText: '#3A217A',
    wardrobeReady: true,
    outfitThemeName: 'Starlight Wizard',
    outfitStates: [
      { id: 'bare', label: 'Nebula Fur', shortLabel: 'Bare', description: 'Velvety midnight-indigo cosmic fur', modelUrl: '/models/PIKU_COMP_GALAXY_CAT_V01.glb' },
      { id: 'hat', label: 'Crescent Wizard Hat', shortLabel: 'Hat', description: 'Star-embroidered pointed wizard hat', modelUrl: '/models/PIKU_OUTFIT_GALAXY_CAT_WIZARD_HAT_V01.glb' },
      { id: 'top', label: 'Starry Wizard Tunic', shortLabel: 'Tunic', description: 'Deep plum capelet with crescent clasp', modelUrl: '/models/PIKU_OUTFIT_GALAXY_CAT_WIZARD_TUNIC_V01.glb' },
      { id: 'bottoms', label: 'Cosmic Pants & Boots', shortLabel: 'Bottoms', description: 'Belted wizard trousers & gold-trim boots', modelUrl: '/models/PIKU_OUTFIT_GALAXY_CAT_WIZARD_BOTTOMS_V01.glb' },
      { id: 'full', label: 'Full Wizard Outfit', shortLabel: 'Full Fit', description: 'Complete Starlight Wizard Wardrobe', modelUrl: '/models/PIKU_OUTFIT_GALAXY_CAT_WIZARD_FULL_V01.glb' },
    ],
    defaultLines: {
      greeting: 'Purr... the stars look cozy today.',
      feed: 'Mmm, heavenly snack!',
      play: 'Pouncing on floating sparkles!',
      rest: 'Purring softly into a nap~',
      outfit: 'Feeling positively magical in my robes!',
    },
  },
  {
    slug: 'cloud_pup',
    name: 'Cloud Puppy',
    eggName: 'Cloud Egg',
    eggModelUrl: '/models/PIKU_EGG_CLOUD_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_CLOUD_PUP_V01.glb',
    accentBg: '#F0F5FF',
    accentText: '#2A4380',
    wardrobeReady: true,
    outfitThemeName: 'Dreamy Pajama',
    outfitStates: [
      { id: 'bare', label: 'Cloud Curls', shortLabel: 'Bare', description: 'Billowing sunrise-pastel cloud fur', modelUrl: '/models/PIKU_COMP_CLOUD_PUP_V01.glb' },
      { id: 'hat', label: 'Starry Nightcap', shortLabel: 'Nightcap', description: 'Lavender pom-pom sleep cap', modelUrl: '/models/PIKU_OUTFIT_CLOUD_PUP_PAJAMA_HAT_V01.glb' },
      { id: 'top', label: 'Striped Pajama Top', shortLabel: 'Top', description: 'Pastel sky-blue buttoned pajama shirt', modelUrl: '/models/PIKU_OUTFIT_CLOUD_PUP_PAJAMA_SHIRT_V01.glb' },
      { id: 'bottoms', label: 'Pants & Cloud Slippers', shortLabel: 'Bottoms', description: 'Cozy striped pants & smiling slippers', modelUrl: '/models/PIKU_OUTFIT_CLOUD_PUP_PAJAMA_BOTTOMS_V01.glb' },
      { id: 'full', label: 'Full Pajama Outfit', shortLabel: 'Full Fit', description: 'Complete Dreamy Pajama Wardrobe', modelUrl: '/models/PIKU_OUTFIT_CLOUD_PUP_PAJAMA_FULL_V01.glb' },
    ],
    defaultLines: {
      greeting: 'Woof! Feeling light as a fluffy cloud!',
      feed: 'Yummy treat! Tail wagging!',
      play: 'Bouncing through the sky!',
      rest: 'Floating off to dreamland~',
      outfit: 'Comfiest dreamy pajamas ever!',
    },
  },
  {
    slug: 'elf_fawn',
    name: 'Woodland Elf Fawn',
    eggName: 'Elf Egg',
    eggModelUrl: '/models/PIKU_EGG_ELF_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_ELF_FAWN_V01.glb',
    accentBg: '#E6F7EC',
    accentText: '#1A5E36',
    wardrobeReady: true,
    outfitThemeName: 'Forest Ranger',
    outfitStates: [
      { id: 'bare', label: 'Woodland Fur', shortLabel: 'Bare', description: 'Sage-emerald fur & holly antlers', modelUrl: '/models/PIKU_COMP_ELF_FAWN_V01.glb' },
      { id: 'hat', label: 'Blossom Antler Crown', shortLabel: 'Crown', description: 'Woven meadow flower crown around golden antlers', modelUrl: '/models/PIKU_OUTFIT_ELF_FAWN_RANGER_CROWN_V01.glb' },
      { id: 'top', label: 'Leaf-Hem Ranger Tunic', shortLabel: 'Tunic', description: 'Forest-green hooded tunic with leather belt', modelUrl: '/models/PIKU_OUTFIT_ELF_FAWN_RANGER_TUNIC_V01.glb' },
      { id: 'bottoms', label: 'Ranger Shorts & Boots', shortLabel: 'Bottoms', description: 'Leather ranger shorts & leaf-buckle boots', modelUrl: '/models/PIKU_OUTFIT_ELF_FAWN_RANGER_BOTTOMS_V01.glb' },
      { id: 'full', label: 'Full Ranger Outfit', shortLabel: 'Full Fit', description: 'Complete Forest Ranger Wardrobe', modelUrl: '/models/PIKU_OUTFIT_ELF_FAWN_RANGER_FULL_V01.glb' },
    ],
    defaultLines: {
      greeting: 'The forest breeze feels lovely today!',
      feed: 'Fresh woodland berries!',
      play: 'Prancing through the sunlit moss!',
      rest: 'Resting peacefully beneath the leaves~',
      outfit: 'Ready for a woodland trail walk!',
    },
  },
  {
    slug: 'yeti_snow',
    name: 'Baby Snow Yeti',
    eggName: 'Yeti Egg',
    eggModelUrl: '/models/PIKU_EGG_YETI_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_YETI_SNOW_V01.glb',
    accentBg: '#E8F8FF',
    accentText: '#13536B',
    wardrobeReady: true,
    outfitThemeName: 'Arctic Parka',
    outfitStates: [
      { id: 'bare', label: 'Snow Tuft Fur', shortLabel: 'Bare', description: 'Fluffy snow-white fur & frosty horns', modelUrl: '/models/PIKU_COMP_YETI_SNOW_V01.glb' },
      { id: 'hat', label: 'Crimson Sherpa Trapper', shortLabel: 'Trapper', description: 'Quilted berry-red earflap hat with cream sherpa lining & pom-poms', modelUrl: '/models/PIKU_OUTFIT_YETI_SNOW_PARKA_HAT_V01.glb' },
      { id: 'top', label: 'Teal Toggle Parka', shortLabel: 'Parka', description: 'Puffy glacial-teal winter parka with wooden toggles & shearling trim', modelUrl: '/models/PIKU_OUTFIT_YETI_SNOW_PARKA_TOP_V01.glb' },
      { id: 'bottoms', label: 'Snow Jeans & Fur Boots', shortLabel: 'Bottoms', description: 'Patched indigo snow pants & fur-cuffed crimson winter boots', modelUrl: '/models/PIKU_OUTFIT_YETI_SNOW_PARKA_BOTTOMS_V01.glb' },
      { id: 'full', label: 'Full Arctic Parka Outfit', shortLabel: 'Full Fit', description: 'Complete Arctic Parka wardrobe: trapper hat, toggle parka, snow pants & boots', modelUrl: '/models/PIKU_OUTFIT_YETI_SNOW_PARKA_FULL_V01.glb' },
    ],
    defaultLines: {
      greeting: 'Hi friend! Want a big snowy hug?',
      feed: 'Chilly sweet snack! Yay!',
      play: 'Big bouncy yeti hops!',
      rest: 'Snuggling into a cozy snowbank~',
      outfit: 'All bundled up in my cozy Arctic Parka!',
    },
  },
  {
    slug: 'moss_bear',
    name: 'Moss Bear Cub',
    eggName: 'Moss Egg',
    eggModelUrl: '/models/PIKU_EGG_MOSS_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_MOSS_BEAR_V01.glb',
    accentBg: '#EDF6E5',
    accentText: '#355A22',
    wardrobeReady: true,
    outfitThemeName: 'Woodland Scout',
    outfitStates: [
      { id: 'bare', label: 'Mossy Fur', shortLabel: 'Bare', description: 'Chestnut fur & tiny red toadstool', modelUrl: '/models/PIKU_COMP_MOSS_BEAR_V01.glb' },
      { id: 'hat', label: 'Crimson Leaf Beret', shortLabel: 'Beret', description: 'Wool scout beret with golden leaf pin', modelUrl: '/models/PIKU_OUTFIT_MOSS_BEAR_SCOUT_BERET_V01.glb' },
      { id: 'top', label: 'Knit Scout Cardigan', shortLabel: 'Cardigan', description: 'Honey-gold knit cardigan with leaf pockets', modelUrl: '/models/PIKU_OUTFIT_MOSS_BEAR_SCOUT_JACKET_V01.glb' },
      { id: 'bottoms', label: 'Corduroy Shorts & Boots', shortLabel: 'Bottoms', description: 'Olive scout shorts & leather hiking boots', modelUrl: '/models/PIKU_OUTFIT_MOSS_BEAR_SCOUT_BOTTOMS_V01.glb' },
      { id: 'full', label: 'Full Scout Outfit', shortLabel: 'Full Fit', description: 'Complete Woodland Scout Wardrobe', modelUrl: '/models/PIKU_OUTFIT_MOSS_BEAR_SCOUT_FULL_V01.glb' },
    ],
    defaultLines: {
      greeting: 'My little ear mushroom says hello!',
      feed: 'Honeyed forest treat!',
      play: 'Tumbling happily in the clover!',
      rest: 'Time for a warm bear cub nap~',
      outfit: 'Woodland Scout reporting for duty!',
    },
  },
  {
    slug: 'ocean_otter',
    name: 'Pearl Sea Otter',
    eggName: 'Ocean Egg',
    eggModelUrl: '/models/PIKU_EGG_OCEAN_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_OCEAN_OTTER_V01.glb',
    accentBg: '#E3F8F6',
    accentText: '#0F5C58',
    wardrobeReady: true,
    outfitThemeName: 'Seaside Sailor',
    outfitStates: [
      { id: 'bare', label: 'Seafoam Fur', shortLabel: 'Bare', description: 'Velvety aqua fur & coral wave tail', modelUrl: '/models/PIKU_COMP_OCEAN_OTTER_V01.glb' },
      { id: 'hat', label: 'Anchor Sailor Cap', shortLabel: 'Cap', description: 'Cream sailor cap with golden anchor emblem', modelUrl: '/models/PIKU_OUTFIT_OCEAN_OTTER_SAILOR_CAP_V01.glb' },
      { id: 'top', label: 'Striped Sailor Top', shortLabel: 'Top', description: 'Teal-striped sailor tee with coral neckerchief', modelUrl: '/models/PIKU_OUTFIT_OCEAN_OTTER_SAILOR_TOP_V01.glb' },
      { id: 'bottoms', label: 'Anchor Shorts & Sandals', shortLabel: 'Bottoms', description: 'Cuffed denim anchor shorts & coral beach sandals', modelUrl: '/models/PIKU_OUTFIT_OCEAN_OTTER_SAILOR_BOTTOMS_V01.glb' },
      { id: 'full', label: 'Full Sailor Outfit', shortLabel: 'Full Fit', description: 'Complete Seaside Sailor Wardrobe', modelUrl: '/models/PIKU_OUTFIT_OCEAN_OTTER_SAILOR_FULL_V01.glb' },
    ],
    defaultLines: {
      greeting: 'Splash! Ready for a seaside stroll?',
      feed: 'Crunchy tidepool treat!',
      play: 'Doing a happy otter spin!',
      rest: 'Floating gently on calm waves~',
      outfit: 'All aboard in my Seaside Sailor look!',
    },
  },
  {
    slug: 'honey_panda',
    name: 'Honey Red-Panda',
    eggName: 'Honeycomb Egg',
    eggModelUrl: '/models/PIKU_EGG_HONEY_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_HONEY_PANDA_V01.glb',
    accentBg: '#FFF4DC',
    accentText: '#7D4A0A',
    wardrobeReady: true,
    outfitThemeName: 'Cozy Bakery',
    outfitStates: [
      { id: 'bare', label: 'Honey Fur', shortLabel: 'Bare', description: 'Amber plush fur & ringed tail', modelUrl: '/models/PIKU_COMP_HONEY_PANDA_V01.glb' },
      { id: 'hat', label: 'Honeybee Chef Hat', shortLabel: 'Chef Hat', description: 'Puffy cream baker toque with a stitched honeybee badge', modelUrl: '/models/PIKU_OUTFIT_HONEY_PANDA_BAKERY_HAT_V01.glb' },
      { id: 'top', label: 'Apron & Knit Sweater', shortLabel: 'Apron', description: 'Cable-knit cream sweater with plum honeycomb-stitched baker apron', modelUrl: '/models/PIKU_OUTFIT_HONEY_PANDA_BAKERY_TOP_V01.glb' },
      { id: 'bottoms', label: 'Corduroy Pants & Loafers', shortLabel: 'Bottoms', description: 'Cuffed caramel corduroy shorts & stitched leather loafers', modelUrl: '/models/PIKU_OUTFIT_HONEY_PANDA_BAKERY_BOTTOMS_V01.glb' },
      { id: 'full', label: 'Full Cozy Bakery Outfit', shortLabel: 'Full', description: 'Complete Cozy Bakery wardrobe: honeybee chef hat, apron sweater, corduroy pants & loafers', modelUrl: '/models/PIKU_OUTFIT_HONEY_PANDA_BAKERY_FULL_V01.glb' },
    ],
    defaultLines: {
      greeting: 'Smells like warm biscuits today!',
      feed: 'Golden honey treat! Yum!',
      play: 'Hopping around with joy!',
      rest: 'Curled up sweet and cozy~',
      outfit: 'Ready to bake fresh honey treats in my Cozy Bakery outfit!',
    },
  },
  {
    slug: 'ancient_griffin',
    name: 'Rune Griffin-Owl',
    eggName: 'Ancient Rune Egg',
    eggModelUrl: '/models/PIKU_EGG_ANCIENT_V01.glb',
    baseModelUrl: '/models/PIKU_COMP_ANCIENT_GRIFFIN_V01.glb',
    accentBg: '#E6F5F3',
    accentText: '#1A544E',
    wardrobeReady: true,
    outfitThemeName: 'Ancient Scholar',
    outfitStates: [
      { id: 'bare', label: 'Rune Feathers', shortLabel: 'Bare', description: 'Sandstone owl feathers & glowing runes', modelUrl: '/models/PIKU_COMP_ANCIENT_GRIFFIN_V01.glb' },
      { id: 'hat', label: 'Brass Goggle Cap', shortLabel: 'Goggles', description: 'Leather aviator cap with glowing teal scholar goggles', modelUrl: '/models/PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_CAP_V01.glb' },
      { id: 'top', label: 'Rune Scholar Coat', shortLabel: 'Coat', description: 'Teal embroidered scholar coat with glowing lapels', modelUrl: '/models/PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_TOP_V01.glb' },
      { id: 'bottoms', label: 'Field Pants & Boots', shortLabel: 'Bottoms', description: 'Rune-buckled cargo shorts & strapped leather boots', modelUrl: '/models/PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_BOTTOMS_V01.glb' },
      { id: 'full', label: 'Full Scholar Outfit', shortLabel: 'Full Fit', description: 'Complete Ancient Scholar Wardrobe', modelUrl: '/models/PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_FULL_V01.glb' },
    ],
    defaultLines: {
      greeting: 'Hoo! My forehead rune is glowing softly.',
      feed: 'A most delightful snack!',
      play: 'Flapping my feathered wings!',
      rest: 'Perching quietly for a restful nap~',
      outfit: 'Dressed for ancient discoveries!',
    },
  },
];

export const SPECIES_BY_SLUG: Record<string, SpeciesEntry> = Object.fromEntries(
  SPECIES_CATALOGUE.map((s) => [s.slug, s]),
);

export function getSpecies(slug?: string | null): SpeciesEntry {
  if (slug && SPECIES_BY_SLUG[slug]) return SPECIES_BY_SLUG[slug];
  return SPECIES_CATALOGUE[0];
}

export function getOutfitOption(speciesSlug: string, stateId: OutfitStateId): OutfitStateOption {
  const sp = getSpecies(speciesSlug);
  return sp.outfitStates.find((o) => o.id === stateId) ?? sp.outfitStates[0];
}

export interface MeadowActorSpec {
  id: string;
  label: string;
  modelUrl: string;
  pos: [number, number, number];
  rotY: number;
  scale: number;
  defaultAnim: AnimationClipName;
  tapAnim: AnimationClipName;
  tapLine: string;
}

export const MEADOW_ACTORS: MeadowActorSpec[] = [
  {
    id: 'bunny',
    label: 'Spring Bunny',
    modelUrl: '/models/PIKU_OUTFIT_EASTER_BUNNY_STREET_FULL_V01.glb',
    pos: [-0.46, 0.0, 0.78],
    rotY: 0.2,
    scale: 1.04,
    defaultAnim: 'wave',
    tapAnim: 'happy_bounce',
    tapLine: 'Spring Bunny waved hello in her Street Hoodie!',
  },
  {
    id: 'alicorn',
    label: 'Royal Baby Alicorn',
    modelUrl: '/models/PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_FULL_V01.glb',
    pos: [0.46, 0.0, 0.78],
    rotY: -0.2,
    scale: 1.02,
    defaultAnim: 'happy_bounce',
    tapAnim: 'wave',
    tapLine: 'Royal Baby Alicorn fluttered her starlight wings!',
  },
  {
    id: 'dragon',
    label: 'Fluffy Lava Dragon',
    modelUrl: '/models/PIKU_COMP_DRAGON_LAVA_V01.glb',
    pos: [-1.42, 0.02, 0.18],
    rotY: 0.36,
    scale: 0.96,
    defaultAnim: 'idle',
    tapAnim: 'happy_bounce',
    tapLine: 'Fluffy Lava Dragon did a fiery happy hop!',
  },
  {
    id: 'fox',
    label: 'Crystal Fox',
    modelUrl: '/models/PIKU_COMP_DIAMOND_FOX_V01.glb',
    pos: [1.42, 0.02, 0.18],
    rotY: -0.36,
    scale: 0.95,
    defaultAnim: 'walk',
    tapAnim: 'wave',
    tapLine: 'Crystal Fox wagged her shimmering crystal tail!',
  },
  {
    id: 'cat',
    label: 'Starlight Cat',
    modelUrl: '/models/PIKU_COMP_GALAXY_CAT_V01.glb',
    pos: [-0.96, 0.12, -0.78],
    rotY: 0.14,
    scale: 0.94,
    defaultAnim: 'idle',
    tapAnim: 'wave',
    tapLine: 'Starlight Cat chased a glowing golden firefly!',
  },
  {
    id: 'pup',
    label: 'Cloud Puppy',
    modelUrl: '/models/PIKU_COMP_CLOUD_PUP_V01.glb',
    pos: [0.96, 0.12, -0.78],
    rotY: -0.14,
    scale: 0.94,
    defaultAnim: 'happy_bounce',
    tapAnim: 'wave',
    tapLine: 'Cloud Puppy bounced across the sunlit clover!',
  },
];

export const DEST_THEME: Record<
  string,
  {
    label: string;
    shortDesc: string;
    emoji: string;
    cardBg: string;
    cardText: string;
    skyTop: string;
    skyMid: string;
    skyBot: string;
    floorColor: string;
    hemiGround?: string;
    envModelUrl?: string;
  }
> = {
  home: {
    label: 'Sunlit Sanctuary',
    shortDesc: 'Warm sunlit home meadow',
    emoji: '🏡',
    cardBg: '#F4F4F6',
    cardText: '#111111',
    skyTop: '#DCEEFF',
    skyMid: '#FAF6EE',
    skyBot: '#F2E7D3',
    floorColor: '#E8DEC9',
  },
  forest: {
    label: 'Mosslight Forest',
    shortDesc: 'Glowing trails & woodland discoveries',
    emoji: '🌲',
    cardBg: 'linear-gradient(135deg, #FF6B2B 0%, #FF4817 100%)',
    cardText: '#FFFFFF',
    skyTop: '#318BFF',
    skyMid: '#8AD6FF',
    skyBot: '#DCF6E8',
    floorColor: '#6EB854',
    hemiGround: '#5F9E4A',
    envModelUrl: '/models/PIKU_ENV_MOSSLIGHT_FOREST_V01.glb',
  },
  beach: {
    label: 'Tideglass Beach',
    shortDesc: 'Sparkling tide pools & seashells',
    emoji: '🌊',
    cardBg: '#17171B',
    cardText: '#FFFFFF',
    skyTop: '#2482FF',
    skyMid: '#7DD4FF',
    skyBot: '#E8F7FF',
    floorColor: '#F2D69E',
    hemiGround: '#DFC186',
    envModelUrl: '/models/PIKU_ENV_TIDEGLASS_BEACH_V01.glb',
  },
  city: {
    label: 'Lantern Plaza',
    shortDesc: 'Warm lantern streets & cozy stalls',
    emoji: '🏮',
    cardBg: 'linear-gradient(135deg, #8F5CFF 0%, #6D3BF2 100%)',
    cardText: '#FFFFFF',
    skyTop: '#3C92FF',
    skyMid: '#96DBFF',
    skyBot: '#F7F0DC',
    floorColor: '#DECBA8',
    hemiGround: '#B6A27E',
    envModelUrl: '/models/PIKU_ENV_LANTERN_PLAZA_V01.glb',
  },
  cafe: {
    label: 'Whisker Café',
    shortDesc: 'Warm pastries & friendly chats',
    emoji: '☕',
    cardBg: 'linear-gradient(135deg, #FF6BB5 0%, #F04B97 100%)',
    cardText: '#FFFFFF',
    skyTop: '#2E8AFF',
    skyMid: '#86D5FF',
    skyBot: '#F8F0DB',
    floorColor: '#E5CFA8',
    hemiGround: '#C9AE82',
    envModelUrl: '/models/PIKU_ENV_WHISKER_CAFE_V01.glb',
  },
  park: {
    label: 'Sunbeam Park',
    shortDesc: 'Open meadow & joyful play',
    emoji: '🌳',
    cardBg: 'linear-gradient(135deg, #C7F03D 0%, #A6DC1C 100%)',
    cardText: '#111111',
    skyTop: '#2D8BFF',
    skyMid: '#8AD9FF',
    skyBot: '#E2F8DC',
    floorColor: '#76C254',
    hemiGround: '#60A248',
    envModelUrl: '/models/PIKU_ENV_SUNBEAM_PARK_V01.glb',
  },
  arcade: {
    label: 'Starlight Arcade',
    shortDesc: 'Glowing mini-games & prizes',
    emoji: '🕹️',
    cardBg: 'linear-gradient(135deg, #32B8FF 0%, #1F8AE6 100%)',
    cardText: '#FFFFFF',
    skyTop: '#140F2E',
    skyMid: '#2D215E',
    skyBot: '#543A8A',
    floorColor: '#1E183D',
    hemiGround: '#322660',
    envModelUrl: '/models/PIKU_ENV_STARLIGHT_ARCADE_V01.glb',
  },
  marketplace: {
    label: 'Bramble Market',
    shortDesc: 'Trinkets, berries & cozy wares',
    emoji: '🧺',
    cardBg: 'linear-gradient(135deg, #FFB838 0%, #F29218 100%)',
    cardText: '#111111',
    skyTop: '#348EFF',
    skyMid: '#8ED8FF',
    skyBot: '#F8EED8',
    floorColor: '#E0C9A4',
    hemiGround: '#C2A880',
    envModelUrl: '/models/PIKU_ENV_BRAMBLE_MARKET_V01.glb',
  },
  hotsprings: {
    label: 'Frostpeak Hot Springs',
    shortDesc: 'Steaming mineral pools & snow pines',
    emoji: '♨️',
    cardBg: 'linear-gradient(135deg, #5FD2F4 0%, #2B8BC4 100%)',
    cardText: '#FFFFFF',
    skyTop: '#64B2F5',
    skyMid: '#C8ECFF',
    skyBot: '#F2FAFF',
    floorColor: '#EAF5FF',
    hemiGround: '#B8D4E8',
    envModelUrl: '/models/PIKU_WORLD_HOTSPRINGS_V01.glb',
  },
  crystal_cave: {
    label: 'Crystal Lantern Cave',
    shortDesc: 'Glowing amethyst spires & cavern bridge',
    emoji: '💎',
    cardBg: 'linear-gradient(135deg, #7C4DFF 0%, #4527A0 100%)',
    cardText: '#FFFFFF',
    skyTop: '#15122C',
    skyMid: '#2D2159',
    skyBot: '#46347A',
    floorColor: '#2B2B46',
    hemiGround: '#3E3668',
    envModelUrl: '/models/PIKU_WORLD_CRYSTAL_CAVE_V01.glb',
  },
  floating_ruins: {
    label: 'Skyward Floating Ruins',
    shortDesc: 'Cloud-ringed columns & rune sundial',
    emoji: '☁️',
    cardBg: 'linear-gradient(135deg, #54C7EC 0%, #86E3CE 100%)',
    cardText: '#11222C',
    skyTop: '#4CA6FF',
    skyMid: '#A6E1FF',
    skyBot: '#FFF5E1',
    floorColor: '#E5D8BF',
    hemiGround: '#CBBBA0',
    envModelUrl: '/models/PIKU_WORLD_FLOATING_RUINS_V01.glb',
  },
  bakery_interior: {
    label: 'Golden Crumb Bakery',
    shortDesc: 'Warm brick ovens & fresh pastries',
    emoji: '🥐',
    cardBg: 'linear-gradient(135deg, #FF9A5A 0%, #E06338 100%)',
    cardText: '#FFFFFF',
    skyTop: '#F8BE82',
    skyMid: '#FCE0BA',
    skyBot: '#FFF4E4',
    floorColor: '#DFC7A8',
    hemiGround: '#B89772',
    envModelUrl: '/models/PIKU_WORLD_BAKERY_V01.glb',
  },
  observatory: {
    label: 'Starlight Observatory',
    shortDesc: 'Brass telescopes, orrery & museum',
    emoji: '🔭',
    cardBg: 'linear-gradient(135deg, #2C3E7A 0%, #172147 100%)',
    cardText: '#FFFFFF',
    skyTop: '#0E1535',
    skyMid: '#24346B',
    skyBot: '#47578F',
    floorColor: '#364166',
    hemiGround: '#2A3352',
    envModelUrl: '/models/PIKU_WORLD_OBSERVATORY_V01.glb',
  },
};

export interface FestivalSeasonOption {
  id: 'auto' | 'spring_easter' | 'summer' | 'autumn' | 'winter' | 'valentine';
  label: string;
  emoji: string;
  modelUrl: string | null;
  accentColor: string;
  description: string;
}

export const FESTIVAL_SEASONS: FestivalSeasonOption[] = [
  {
    id: 'auto',
    label: 'Auto (Current Season)',
    emoji: '🗓️',
    modelUrl: null,
    accentColor: '#69BA63',
    description: 'Matches the real calendar season automatically.',
  },
  {
    id: 'spring_easter',
    label: 'Spring Blossom & Easter',
    emoji: '🌸',
    modelUrl: '/models/PIKU_SEASON_SPRING_EASTER_V01.glb',
    accentColor: '#FF9EBB',
    description: 'Blossom archway, painted eggs, and drifting petals.',
  },
  {
    id: 'summer',
    label: 'Sunlit Summer Splash',
    emoji: '☀️',
    modelUrl: '/models/PIKU_SEASON_SUMMER_V01.glb',
    accentColor: '#FFB838',
    description: 'Tropical sun umbrella, surfboard stand, and golden shimmer.',
  },
  {
    id: 'autumn',
    label: 'Autumn Harvest Glow',
    emoji: '🎃',
    modelUrl: '/models/PIKU_SEASON_AUTUMN_V01.glb',
    accentColor: '#EB6D24',
    description: 'Glowing pumpkin lanterns, hay bales, and falling maple leaves.',
  },
  {
    id: 'winter',
    label: 'Winter Frost Festival',
    emoji: '🎄',
    modelUrl: '/models/PIKU_SEASON_WINTER_V01.glb',
    accentColor: '#76C9FF',
    description: 'Sparkling evergreen tree, wrapped gifts, and gentle snowfall.',
  },
  {
    id: 'valentine',
    label: 'Valentine Rose Garden',
    emoji: '💖',
    modelUrl: '/models/PIKU_SEASON_VALENTINE_V01.glb',
    accentColor: '#F55B8C',
    description: 'Rose-twined heart gazebo and floating warm hearts.',
  },
];

export function resolveEffectiveSeason(setting?: string | null): FestivalSeasonOption {
  if (setting && setting !== 'auto') {
    const found = FESTIVAL_SEASONS.find((s) => s.id === setting);
    if (found) return found;
  }
  const m = new Date().getMonth(); // 0-11
  if (m === 1) return FESTIVAL_SEASONS.find((s) => s.id === 'valentine')!;
  if (m >= 2 && m <= 4) return FESTIVAL_SEASONS.find((s) => s.id === 'spring_easter')!;
  if (m >= 5 && m <= 7) return FESTIVAL_SEASONS.find((s) => s.id === 'summer')!;
  if (m >= 8 && m <= 10) return FESTIVAL_SEASONS.find((s) => s.id === 'autumn')!;
  return FESTIVAL_SEASONS.find((s) => s.id === 'winter')!;
}

export interface WorldNpcSpec {
  id: string;
  companionId?: string;
  speciesSlug: string;
  name: string;
  modelUrl: string;
  pos: [number, number]; // [x, z] in Three.js world space
  greeting: string;
  ownerUserId?: string;
  ownerName?: string;
  petHandle?: string;
  isOnline?: boolean;
  isFriend?: boolean;
  liveYaw?: number | null;
  liveAnim?: string | null;
}

export interface WorldPickupSpec {
  id: string;
  itemId: string;
  name: string;
  emoji: string;
  color: string;
  modelUrl: string;
  pos: [number, number]; // [x, z] in Three.js world space
  rarity?: 'common' | 'uncommon' | 'rare';
}

export const RARE_TREASURE_IDS = new Set([
  'diamond',
  'mini_crown',
  'ruby_ring',
  'gold_key',
  'pocket_watch',
  'camera',
]);

export interface RealWorldItemDef {
  itemId: string;
  name: string;
  emoji: string;
  color: string;
  modelUrl: string;
}

export const REAL_WORLD_ITEMS: RealWorldItemDef[] = [
  { itemId: 'diamond', name: 'Brilliant Diamond', emoji: '💎', color: '#7AE7FF', modelUrl: '/models/PIKU_ITEM_DIAMOND_V01.glb' },
  { itemId: 'fountain_pen', name: 'Golden Fountain Pen', emoji: '✒️', color: '#F5C642', modelUrl: '/models/PIKU_ITEM_FOUNTAIN_PEN_V01.glb' },
  { itemId: 'compass', name: 'Brass Explorer Compass', emoji: '🧭', color: '#E8B84B', modelUrl: '/models/PIKU_ITEM_COMPASS_V01.glb' },
  { itemId: 'camera', name: 'Retro Pocket Camera', emoji: '📷', color: '#4AD6E8', modelUrl: '/models/PIKU_ITEM_CAMERA_V01.glb' },
  { itemId: 'gold_key', name: 'Ornate Gold Key', emoji: '🗝️', color: '#FFD24C', modelUrl: '/models/PIKU_ITEM_GOLD_KEY_V01.glb' },
  { itemId: 'book', name: 'Adventure Journal', emoji: '📕', color: '#E85D68', modelUrl: '/models/PIKU_ITEM_BOOK_V01.glb' },
  { itemId: 'mug', name: 'Warm Latte Mug', emoji: '☕', color: '#F28268', modelUrl: '/models/PIKU_ITEM_MUG_V01.glb' },
  { itemId: 'apple', name: 'Crisp Red Apple', emoji: '🍎', color: '#FF545E', modelUrl: '/models/PIKU_ITEM_APPLE_V01.glb' },
  { itemId: 'seashell', name: 'Pearl Seashell', emoji: '🐚', color: '#FFA3B5', modelUrl: '/models/PIKU_ITEM_SEASHELL_V01.glb' },
  { itemId: 'lantern', name: 'Brass Trail Lantern', emoji: '🏮', color: '#FFBE42', modelUrl: '/models/PIKU_ITEM_LANTERN_V01.glb' },
  { itemId: 'potion', name: 'Starlight Elixir Bottle', emoji: '🧪', color: '#42E8F5', modelUrl: '/models/PIKU_ITEM_POTION_V01.glb' },
  { itemId: 'gold_coin', name: 'Embossed Gold Coin', emoji: '🪙', color: '#FFD84D', modelUrl: '/models/PIKU_ITEM_GOLD_COIN_V01.glb' },
  { itemId: 'wristwatch', name: 'Leather Wristwatch', emoji: '⌚', color: '#E0A854', modelUrl: '/models/PIKU_ITEM_WRISTWATCH_V01.glb' },
  { itemId: 'sunglasses', name: 'Retro Sunglasses', emoji: '🕶️', color: '#9E7454', modelUrl: '/models/PIKU_ITEM_SUNGLASSES_V01.glb' },
  { itemId: 'headphones', name: 'Studio Headphones', emoji: '🎧', color: '#FF6B8A', modelUrl: '/models/PIKU_ITEM_HEADPHONES_V01.glb' },
  { itemId: 'gift_box', name: 'Wrapped Gift Box', emoji: '🎁', color: '#56E0C8', modelUrl: '/models/PIKU_ITEM_GIFT_BOX_V01.glb' },
  { itemId: 'ruby_ring', name: 'Ruby Gold Ring', emoji: '💍', color: '#FF4778', modelUrl: '/models/PIKU_ITEM_RUBY_RING_V01.glb' },
  { itemId: 'telescope', name: 'Brass Pocket Spyglass', emoji: '🔭', color: '#E8B84B', modelUrl: '/models/PIKU_ITEM_TELESCOPE_V01.glb' },
  { itemId: 'croissant', name: 'Golden Croissant', emoji: '🥐', color: '#F2A84B', modelUrl: '/models/PIKU_ITEM_CROISSANT_V01.glb' },
  { itemId: 'paintbrush', name: 'Artist Paintbrush', emoji: '🖌️', color: '#4CA8FF', modelUrl: '/models/PIKU_ITEM_PAINTBRUSH_V01.glb' },
  { itemId: 'scroll', name: 'Wax-Sealed Scroll', emoji: '📜', color: '#F5DFB0', modelUrl: '/models/PIKU_ITEM_SCROLL_V01.glb' },
  { itemId: 'mini_crown', name: 'Golden Mini Crown', emoji: '👑', color: '#FFD24C', modelUrl: '/models/PIKU_ITEM_CROWN_MINI_V01.glb' },
  { itemId: 'bell', name: 'Brass Handbell', emoji: '🔔', color: '#F2C64D', modelUrl: '/models/PIKU_ITEM_BELL_V01.glb' },
  { itemId: 'backpack', name: 'Explorer Mini Backpack', emoji: '🎒', color: '#58B872', modelUrl: '/models/PIKU_ITEM_BACKPACK_V01.glb' },
];

export interface LivePresenceEntry {
  companionId: string;
  companionName: string;
  speciesId?: string;
  activeOutfitState?: OutfitStateId;
  destinationId: string;
  activityId?: string | null;
  ownerUserId?: string;
  ownerName?: string;
  petHandle?: string;
  isOnline?: boolean;
  isFriend?: boolean;
  liveX?: number | null;
  liveZ?: number | null;
  liveYaw?: number | null;
  animationClip?: string | null;
}

const LIVE_GREETINGS = [
  'Hey! Fancy bumping into you out here right now!',
  'I was just exploring this side of the map, glad to see a friendly face!',
  'Look how huge this place is! I think there are treasures hidden way out past the trees!',
  'Hi friend! Want to wander around together for a bit?',
  'Ooh, what a nice surprise seeing you here today!',
];

// Far-flung compass sector spots across the massive 220m x 220m world (guaranteed reachable!)
const FAR_NPC_SPOTS: [number, number][] = [
  [-16.5, -15.8],
  [18.4, -16.4],
  [-38.2, 16.4],
  [39.8, 14.2],
  [6.2, -46.4],
  [-42.4, -40.8],
  [44.8, 42.2],
  [-52.2, -10.6],
];

const SECTOR_ITEM_RINGS: Array<{ angleMin: number; angleMax: number; rMin: number; rMax: number }> = [
  { angleMin: -0.22, angleMax: 0.22, rMin: 22.0, rMax: 80.0 }, // East
  { angleMin: 0.56, angleMax: 1.04, rMin: 24.0, rMax: 82.0 },  // South-East
  { angleMin: 1.34, angleMax: 1.80, rMin: 20.0, rMax: 78.0 },  // South
  { angleMin: 2.14, angleMax: 2.60, rMin: 24.0, rMax: 82.0 },  // South-West
  { angleMin: 2.90, angleMax: 3.36, rMin: 22.0, rMax: 80.0 },  // West
  { angleMin: 3.70, angleMax: 4.16, rMin: 24.0, rMax: 82.0 },  // North-West
  { angleMin: 4.48, angleMax: 4.94, rMin: 20.0, rMax: 78.0 },  // North
  { angleMin: 5.28, angleMax: 5.74, rMin: 24.0, rMax: 82.0 },  // North-East
];

// Tideglass Beach dry-sand sectors ONLY (z >= +2m, spanning the sweeping 220m coastline - ZERO items in the ocean!)
const BEACH_DRY_SECTORS: Array<{ angleMin: number; angleMax: number; rMin: number; rMax: number }> = [
  { angleMin: 0.14, angleMax: 0.52, rMin: 18.0, rMax: 78.0 },
  { angleMin: 0.58, angleMax: 0.96, rMin: 20.0, rMax: 82.0 },
  { angleMin: 1.02, angleMax: 1.40, rMin: 18.0, rMax: 80.0 },
  { angleMin: 1.46, angleMax: 1.84, rMin: 20.0, rMax: 82.0 },
  { angleMin: 1.90, angleMax: 2.28, rMin: 18.0, rMax: 80.0 },
  { angleMin: 2.34, angleMax: 2.98, rMin: 18.0, rMax: 78.0 },
];

const BAKERY_INDOOR_SPOTS: [number, number][] = [
  [-7.2, -1.8],
  [-1.2, -2.6],
  [5.8, -2.1],
  [-0.5, 2.4],
  [-7.0, 5.8],
  [6.8, 5.8],
  [0.2, 6.4],
  [6.6, 2.5],
];

const COMPACT_WORLD_RINGS: Array<{ angleMin: number; angleMax: number; rMin: number; rMax: number }> = [
  { angleMin: -0.35, angleMax: 0.35, rMin: 6.5, rMax: 17.5 },
  { angleMin: 0.55, angleMax: 1.25, rMin: 7.0, rMax: 17.5 },
  { angleMin: 1.45, angleMax: 2.15, rMin: 6.5, rMax: 17.0 },
  { angleMin: 2.35, angleMax: 3.05, rMin: 7.0, rMax: 17.5 },
  { angleMin: 3.25, angleMax: 3.95, rMin: 6.5, rMax: 17.5 },
  { angleMin: 4.15, angleMax: 4.85, rMin: 7.0, rMax: 17.0 },
  { angleMin: 5.05, angleMax: 5.75, rMin: 6.5, rMax: 17.5 },
];

const COMPACT_WORLDS = new Set(['hotsprings', 'crystal_cave', 'floating_ruins', 'observatory']);

function pickFarScatteredSpots(count: number, minSeparation = 22.0, destinationId = ''): [number, number][] {
  if (destinationId === 'bakery_interior') {
    return shuffleArray(BAKERY_INDOOR_SPOTS).slice(0, Math.min(count, BAKERY_INDOOR_SPOTS.length));
  }
  const isCompact = COMPACT_WORLDS.has(destinationId);
  const effectiveSep = isCompact ? Math.min(minSeparation, 6.5) : minSeparation;
  const sectors = shuffleArray(
    destinationId === 'beach'
      ? BEACH_DRY_SECTORS
      : isCompact
        ? COMPACT_WORLD_RINGS
        : SECTOR_ITEM_RINGS,
  );
  const placed: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const sec = sectors[i % sectors.length];
    let best: [number, number] | null = null;
    for (let attempt = 0; attempt < 28; attempt++) {
      const ang = sec.angleMin + Math.random() * (sec.angleMax - sec.angleMin);
      const rad = sec.rMin + Math.random() * (sec.rMax - sec.rMin);
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      const tooClose = placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < effectiveSep);
      if (!tooClose) {
        best = [Math.round(x * 10) / 10, Math.round(z * 10) / 10];
        break;
      }
    }
    if (!best) {
      const ang = (sec.angleMin + sec.angleMax) * 0.5;
      const rad = (sec.rMin + sec.rMax) * 0.5;
      best = [Math.round(Math.cos(ang) * rad * 10) / 10, Math.round(Math.sin(ang) * rad * 10) / 10];
    }
    placed.push(best);
  }
  return placed;
}

function shuffleArray<T>(arr: T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function resolveSpeciesForPresence(entry: LivePresenceEntry): SpeciesEntry {
  if (entry.speciesId && SPECIES_BY_SLUG[entry.speciesId]) {
    return SPECIES_BY_SLUG[entry.speciesId];
  }
  // Deterministically map any backend species_id / companionId to a consistent 3D PIKU species!
  const key = `${entry.companionId}:${entry.speciesId ?? ''}`;
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) >>> 0;
  }
  return SPECIES_CATALOGUE[h % SPECIES_CATALOGUE.length];
}

export interface WorldDigSpotSpec {
  id: string;
  itemId: string;
  name: string;
  emoji: string;
  color: string;
  modelUrl: string;
  pos: [number, number];
}

function pickDeepRareSpot(destinationId: string, existingSpots: [number, number][], minRadius = 56.0, maxRadius = 88.0): [number, number] {
  if (destinationId === 'bakery_interior') {
    return shuffleArray(BAKERY_INDOOR_SPOTS)[0];
  }
  const isCompact = COMPACT_WORLDS.has(destinationId);
  const rLo = isCompact ? 13.5 : minRadius;
  const rHi = isCompact ? 19.5 : maxRadius;
  const sectors = shuffleArray(
    destinationId === 'beach'
      ? BEACH_DRY_SECTORS
      : isCompact
        ? COMPACT_WORLD_RINGS
        : SECTOR_ITEM_RINGS,
  );
  for (let attempt = 0; attempt < 36; attempt++) {
    const sec = sectors[attempt % sectors.length];
    const ang = sec.angleMin + Math.random() * (sec.angleMax - sec.angleMin);
    const rad = rLo + Math.random() * (rHi - rLo);
    const x = Math.round(Math.cos(ang) * rad * 10) / 10;
    const z = Math.round(Math.sin(ang) * rad * 10) / 10;
    if (!existingSpots.some(([px, pz]) => Math.hypot(x - px, z - pz) < (isCompact ? 5.0 : 18.0))) {
      return [x, z];
    }
  }
  const fallback = sectors[0];
  const ang = (fallback.angleMin + fallback.angleMax) * 0.5;
  return [Math.round(Math.cos(ang) * rLo * 10) / 10, Math.round(Math.sin(ang) * rLo * 10) / 10];
}

export function generateRandomWorldSession(
  destinationId: string,
  _excludeSpeciesSlug: string,
  livePresenceAtDest: LivePresenceEntry[] = [],
): { npcs: WorldNpcSpec[]; pickups: WorldPickupSpec[]; digSpots: WorldDigSpotSpec[] } {
  // 1. ONLY show companions who are ACTUALLY at this destination at this particular time!
  const npcPool: [number, number][] =
    destinationId === 'bakery_interior'
      ? [
          [-1.5, -2.0],
          [0.4, 2.8],
          [-6.2, 2.4],
          [6.2, 2.8],
        ]
      : COMPACT_WORLDS.has(destinationId)
        ? [
            [-6.5, 4.5],
            [6.5, 4.5],
            [-8.0, -5.5],
            [8.0, -5.5],
          ]
        : FAR_NPC_SPOTS;
  const placedSpots: [number, number][] = [];
  const hashCompanionIdx = (id: string) => {
    let h = 0;
    for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) >>> 0;
    return h;
  };
  const greetings = shuffleArray(LIVE_GREETINGS);
  const npcs: WorldNpcSpec[] = livePresenceAtDest.map((p, i) => {
    const sp = resolveSpeciesForPresence(p);
    const chosenOutfit = getOutfitOption(sp.slug, p.activeOutfitState ?? 'bare');
    const startIdx = hashCompanionIdx(p.companionId) % npcPool.length;
    const pickSpreadSpot = (): [number, number] => {
      for (let offset = 0; offset < npcPool.length; offset++) {
        const cand = npcPool[(startIdx + offset) % npcPool.length];
        const tooClose = placedSpots.some(([px, pz]) => Math.hypot(px - cand[0], pz - cand[1]) < 4.0);
        if (!tooClose) return [cand[0], cand[1]];
      }
      // Ring fallback far away from spawn & other peers if map is bustling
      const ang = ((startIdx + i) * 2.39996) % (Math.PI * 2);
      const rad = 11 + (i % 4) * 5.5;
      return [Math.round(Math.cos(ang) * rad * 10) / 10, Math.round(Math.sin(ang) * rad * 10) / 10];
    };

    const hasLivePos =
      typeof p.liveX === 'number' &&
      typeof p.liveZ === 'number' &&
      Number.isFinite(p.liveX) &&
      Number.isFinite(p.liveZ) &&
      Math.hypot(p.liveX, p.liveZ) >= 2.2;
    const liveCollides =
      hasLivePos &&
      placedSpots.some(([px, pz]) => Math.hypot(px - (p.liveX as number), pz - (p.liveZ as number)) < 3.2);
    const finalPos: [number, number] =
      hasLivePos && !liveCollides ? [p.liveX as number, p.liveZ as number] : pickSpreadSpot();
    placedSpots.push(finalPos);

    return {
      id: `live_${p.companionId}`,
      companionId: p.companionId,
      speciesSlug: sp.slug,
      name: p.companionName,
      modelUrl: chosenOutfit.modelUrl,
      pos: finalPos,
      greeting: greetings[i % greetings.length],
      ownerUserId: p.ownerUserId,
      ownerName: p.ownerName,
      petHandle: p.petHandle,
      isOnline: Boolean(p.isOnline),
      isFriend: Boolean(p.isFriend),
      liveYaw: p.liveYaw ?? null,
      liveAnim: p.animationClip ?? null,
    };
  });

  // 2. Weighted rarity treasure spawning:
  //    - Common & uncommon finds fill standard spots
  //    - Rare treasures (diamond, crown, ruby ring, gold key, pocket watch, camera) ONLY have a 28% chance (40% in secret biomes)
  //      to spawn AT MOST 1 per outing, hidden deep out in the outer perimeter (56m-88m)!
  const pickupCount = destinationId === 'bakery_interior' ? 5 : COMPACT_WORLDS.has(destinationId) ? 7 : 10;
  const standardPool = shuffleArray(REAL_WORLD_ITEMS.filter((it) => !RARE_TREASURE_IDS.has(it.itemId)));
  const rarePool = shuffleArray(REAL_WORLD_ITEMS.filter((it) => RARE_TREASURE_IDS.has(it.itemId)));
  const rareBiomeBoost = new Set(['crystal_cave', 'floating_ruins', 'observatory']).has(destinationId);
  const spawnRareSurface = rarePool.length > 0 && Math.random() < (rareBiomeBoost ? 0.40 : 0.28);

  const chosenStandard = standardPool.slice(0, spawnRareSurface ? pickupCount - 1 : pickupCount);
  const spots = pickFarScatteredSpots(chosenStandard.length, 22.0, destinationId);
  const pickups: WorldPickupSpec[] = chosenStandard.map((it, i) => ({
    id: `${destinationId}_${it.itemId}_${i}_${Math.floor(Math.random() * 10000)}`,
    itemId: it.itemId,
    name: it.name,
    emoji: it.emoji,
    color: it.color,
    modelUrl: it.modelUrl,
    pos: spots[i],
    rarity: 'uncommon',
  }));

  if (spawnRareSurface) {
    const rareItem = rarePool[0];
    const rareSpot = pickDeepRareSpot(destinationId, spots, 58.0, 88.0);
    spots.push(rareSpot);
    pickups.push({
      id: `${destinationId}_${rareItem.itemId}_rare_${Math.floor(Math.random() * 10000)}`,
      itemId: rareItem.itemId,
      name: rareItem.name,
      emoji: rareItem.emoji,
      color: rareItem.color,
      modelUrl: rareItem.modelUrl,
      pos: rareSpot,
      rarity: 'rare',
    });
  }

  // 2B. Hidden Sculpted 3D Partner Logo Medallion (rare collectible tucked deeper out in the world, 65% encounter chance!)
  const partnerPlace = getPartnerPlaceForDestination(destinationId);
  if (partnerPlace && Math.random() < 0.65) {
    const logoDeepSpot = pickDeepRareSpot(destinationId, spots, 38.0, 72.0);
    spots.push(logoDeepSpot);
    pickups.push({
      id: `${destinationId}_${partnerPlace.logoItemId}_${Math.floor(Math.random() * 10000)}`,
      itemId: partnerPlace.logoItemId,
      name: partnerPlace.logoName,
      emoji: '🏅',
      color: partnerPlace.accentColor,
      modelUrl: partnerPlace.logoModelUrl,
      pos: logoDeepSpot,
      rarity: 'rare',
    });
  }

  // 3. Dedicated buried treasure mounds (strictly limited to 5 real buried spots on dry sand/soil!)
  //    - Nearby mound (9-14m) ONLY hides common/uncommon finds
  //    - Deep outer mounds (52-86m out) have a 22% chance each to hold a rare treasure!
  const digEligibleDests = new Set(['beach', 'forest', 'park']);
  const commonBuriedPool = shuffleArray(
    ['seashell', 'gold_coin', 'scroll', 'bell', 'apple', 'compass']
      .map((id) => REAL_WORLD_ITEMS.find((x) => x.itemId === id))
      .filter((x): x is RealWorldItemDef => Boolean(x)),
  );
  const rareBuriedPool = shuffleArray(
    ['diamond', 'gold_key', 'ruby_ring', 'mini_crown', 'camera']
      .map((id) => REAL_WORLD_ITEMS.find((x) => x.itemId === id))
      .filter((x): x is RealWorldItemDef => Boolean(x)),
  );

  const digSpots: WorldDigSpotSpec[] = [];
  if (digEligibleDests.has(destinationId)) {
    const firstAng = destinationId === 'beach' ? 0.55 + Math.random() * 1.9 : Math.random() * Math.PI * 2;
    const firstRad = 9.5 + Math.random() * 4.5;
    const firstSpot: [number, number] = [
      Math.round(Math.cos(firstAng) * firstRad * 10) / 10,
      Math.round(Math.sin(firstAng) * firstRad * 10) / 10,
    ];
    const farDigs = [0, 1, 2, 3].map(() => pickDeepRareSpot(destinationId, [firstSpot], 48.0, 86.0));
    const allDigCoords = [firstSpot, ...farDigs];
    let rareDigCount = 0;
    allDigCoords.forEach((pos, idx) => {
      const useRare = idx > 0 && rareDigCount < 1 && rareBuriedPool.length > 0 && Math.random() < 0.22;
      if (useRare) rareDigCount += 1;
      const it = useRare
        ? rareBuriedPool[idx % rareBuriedPool.length]
        : commonBuriedPool[idx % commonBuriedPool.length];
      digSpots.push({
        id: `digspot_${destinationId}_${idx}_${Math.floor(Math.random() * 10000)}`,
        itemId: it.itemId,
        name: it.name,
        emoji: it.emoji,
        color: it.color,
        modelUrl: it.modelUrl,
        pos,
      });
    });
  }

  return { npcs, pickups, digSpots };
}

export type AdventureToolActionType =
  | 'lantern'
  | 'magnifying_glass'
  | 'compass'
  | 'shovel'
  | 'deploy_prop'
  | 'specimen_jar'
  | 'thermos'
  | 'field_camera'
  | 'sketchbook'
  | 'spyglass';

export interface AdventureKitToolSpec {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  iconUrl: string;
  modelUrl: string;
  actionType: AdventureToolActionType;
}

export interface AdventureKitLoadout {
  kitId: string;
  name: string;
  shortName: string;
  accentBg: string;
  accentBorder: string;
  recommendedDestinations: string[];
  container: {
    id: string;
    name: string;
    shortLabel: string;
    iconUrl: string;
    modelUrl: string;
  };
  tools: AdventureKitToolSpec[];
}

export const ADVENTURE_KIT_LOADOUTS: AdventureKitLoadout[] = [
  {
    kitId: 'kit_forest_explorer',
    name: 'Forest Explorer Kit',
    shortName: 'Explorer',
    accentBg: 'linear-gradient(135deg, #EAF6EC, #D4EAD7)',
    accentBorder: '#6BA477',
    recommendedDestinations: ['forest', 'park'],
    container: {
      id: 'explorer_pack',
      name: 'Canvas Explorer Pack',
      shortLabel: 'Pack',
      iconUrl: '/kit-icons/explorer_pack.png',
      modelUrl: '/models/PIKU_KIT_EXPLORER_PACK_V01.glb',
    },
    tools: [
      {
        id: 'brass_lantern',
        name: 'Brass Trail Lantern',
        shortLabel: 'Lantern',
        description: 'Casts a warm golden glow around your companion on the trail.',
        iconUrl: '/kit-icons/brass_lantern.png',
        modelUrl: '/models/PIKU_KIT_BRASS_LANTERN_V01.glb',
        actionType: 'lantern',
      },
      {
        id: 'magnifying_glass',
        name: 'Storybook Magnifying Glass',
        shortLabel: 'Inspect',
        description: 'Scans the map and pulses a golden beam toward the closest treasure.',
        iconUrl: '/kit-icons/magnifying_glass.png',
        modelUrl: '/models/PIKU_KIT_MAGNIFYING_GLASS_V01.glb',
        actionType: 'magnifying_glass',
      },
      {
        id: 'explorer_compass',
        name: 'Brass Explorer Compass',
        shortLabel: 'Compass',
        description: 'Points an arrow right toward the nearest hidden discovery.',
        iconUrl: '/kit-icons/explorer_compass.png',
        modelUrl: '/models/PIKU_KIT_EXPLORER_COMPASS_V01.glb',
        actionType: 'compass',
      },
    ],
  },
  {
    kitId: 'kit_beach_day',
    name: 'Tideglass Beach Kit',
    shortName: 'Beach',
    accentBg: 'linear-gradient(135deg, #E5F8F6, #CBEFED)',
    accentBorder: '#4FA9A2',
    recommendedDestinations: ['beach'],
    container: {
      id: 'shell_basket',
      name: 'Woven Shell Basket',
      shortLabel: 'Basket',
      iconUrl: '/kit-icons/shell_basket.png',
      modelUrl: '/models/PIKU_KIT_SHELL_BASKET_V01.glb',
    },
    tools: [
      {
        id: 'beach_shovel',
        name: 'Painted Sand Shovel',
        shortLabel: 'Dig',
        description: 'Dig right where you stand to unearth a buried bonus treasure!',
        iconUrl: '/kit-icons/beach_shovel.png',
        modelUrl: '/models/PIKU_KIT_BEACH_SHOVEL_V01.glb',
        actionType: 'shovel',
      },
      {
        id: 'beach_umbrella',
        name: 'Striped Beach Umbrella',
        shortLabel: 'Umbrella',
        description: 'Plant a full-scale 3D beach umbrella & towel right in the world.',
        iconUrl: '/kit-icons/beach_umbrella.png',
        modelUrl: '/models/PIKU_KIT_BEACH_UMBRELLA_V01.glb',
        actionType: 'deploy_prop',
      },
      {
        id: 'specimen_jar',
        name: 'Tidepool Specimen Jar',
        shortLabel: 'Catalog',
        description: 'Catalog tidepool wonders nearby for bonus Star Coins.',
        iconUrl: '/kit-icons/specimen_jar.png',
        modelUrl: '/models/PIKU_KIT_SPECIMEN_JAR_V01.glb',
        actionType: 'specimen_jar',
      },
    ],
  },
  {
    kitId: 'kit_cozy_picnic',
    name: 'Cozy Picnic & Campout Kit',
    shortName: 'Picnic',
    accentBg: 'linear-gradient(135deg, #FFF3E5, #FCE1C4)',
    accentBorder: '#D88255',
    recommendedDestinations: ['park', 'forest', 'beach', 'cafe'],
    container: {
      id: 'picnic_basket',
      name: 'Checkered Picnic Basket',
      shortLabel: 'Hamper',
      iconUrl: '/kit-icons/picnic_basket.png',
      modelUrl: '/models/PIKU_KIT_PICNIC_BASKET_V01.glb',
    },
    tools: [
      {
        id: 'camping_tent',
        name: 'Storybook Camping Tent',
        shortLabel: 'Pitch Tent',
        description: 'Pitch a full-scale 3D camping tent right in the world to rest!',
        iconUrl: '/kit-icons/camping_tent.png',
        modelUrl: '/models/PIKU_KIT_CAMPING_TENT_V01.glb',
        actionType: 'deploy_prop',
      },
      {
        id: 'thermos',
        name: 'Meadow Tea Thermos',
        shortLabel: 'Warm Tea',
        description: 'Pour warm cozy tea for an instant cheer & energy boost.',
        iconUrl: '/kit-icons/thermos.png',
        modelUrl: '/models/PIKU_KIT_THERMOS_V01.glb',
        actionType: 'thermos',
      },
      {
        id: 'picnic_blanket',
        name: 'Quilted Picnic Blanket',
        shortLabel: 'Picnic',
        description: 'Spread out a 3D picnic quilt, berry tart & tea cups right here!',
        iconUrl: '/kit-icons/picnic_blanket.png',
        modelUrl: '/models/PIKU_KIT_PICNIC_BLANKET_V01.glb',
        actionType: 'deploy_prop',
      },
    ],
  },
  {
    kitId: 'kit_sketch_studio',
    name: 'Field Sketching & Photo Kit',
    shortName: 'Sketch',
    accentBg: 'linear-gradient(135deg, #FBECE7, #F5D6CB)',
    accentBorder: '#C7694A',
    recommendedDestinations: ['city', 'cafe', 'park', 'marketplace', 'arcade'],
    container: {
      id: 'artist_satchel',
      name: 'Terracotta Artist Satchel',
      shortLabel: 'Satchel',
      iconUrl: '/kit-icons/artist_satchel.png',
      modelUrl: '/models/PIKU_KIT_ARTIST_SATCHEL_V01.glb',
    },
    tools: [
      {
        id: 'field_camera',
        name: 'Retro Mint Field Camera',
        shortLabel: 'Snap (5 🪙)',
        description: 'Take a real live postcard snapshot for 5 Star Coins & hang it on your home wall!',
        iconUrl: '/kit-icons/field_camera.png',
        modelUrl: '/models/PIKU_KIT_FIELD_CAMERA_V01.glb',
        actionType: 'field_camera',
      },
      {
        id: 'sketchbook',
        name: 'Field Sketchbook & Brush',
        shortLabel: 'Sketch',
        description: 'Paint a cozy landscape sketch here for bonus Star Coins.',
        iconUrl: '/kit-icons/sketchbook.png',
        modelUrl: '/models/PIKU_KIT_SKETCHBOOK_V01.glb',
        actionType: 'sketchbook',
      },
      {
        id: 'brass_spyglass',
        name: 'Brass Stargazing Spyglass',
        shortLabel: 'Scout',
        description: 'Zoom out to a wide scenic vista to spot treasures & friends.',
        iconUrl: '/kit-icons/brass_spyglass.png',
        modelUrl: '/models/PIKU_KIT_BRASS_SPYGLASS_V01.glb',
        actionType: 'spyglass',
      },
    ],
  },
];

export const PRIMARY_KIT_BY_DESTINATION: Record<string, string> = {
  forest: 'kit_forest_explorer',
  beach: 'kit_beach_day',
  park: 'kit_cozy_picnic',
  marketplace: 'kit_cozy_picnic',
  cafe: 'kit_sketch_studio',
  city: 'kit_sketch_studio',
  arcade: 'kit_sketch_studio',
  hotsprings: 'kit_cozy_picnic',
  crystal_cave: 'kit_forest_explorer',
  floating_ruins: 'kit_forest_explorer',
  bakery_interior: 'kit_cozy_picnic',
  observatory: 'kit_sketch_studio',
};

export function getRecommendedKitForDestination(destinationId?: string | null): string {
  if (destinationId && PRIMARY_KIT_BY_DESTINATION[destinationId]) {
    return PRIMARY_KIT_BY_DESTINATION[destinationId];
  }
  return 'kit_forest_explorer';
}

export function getAdventureKitLoadout(kitId?: string | null): AdventureKitLoadout {
  return (
    ADVENTURE_KIT_LOADOUTS.find((k) => k.kitId === kitId) ?? ADVENTURE_KIT_LOADOUTS[0]
  );
}
