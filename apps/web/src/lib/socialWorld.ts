export type SocialPropKind = 'photobooth' | 'campfire' | 'noticeboard';

export interface WorldSocialPropSpec {
  id: string;
  kind: SocialPropKind;
  name: string;
  emoji: string;
  actionLabel: string;
  modelUrl: string;
  iconUrl: string;
  pos: [number, number];
  yaw: number;
  /** Solid physical obstacle radius so the companion never walks through the prop. */
  colliderRadius: number;
  interactRadius: number;
  /** Local offset [x, y, z] for sitting/posing during interaction (Three.js +Z forward). */
  poseLocal?: [number, number, number];
  poseYawOffset?: number;
}

export type WeatherMode = 'auto' | 'sunny' | 'rain' | 'snow' | 'autumn';

export interface WeatherOptionMeta {
  id: WeatherMode;
  label: string;
  emoji: string;
  description: string;
}

export const WEATHER_OPTIONS: WeatherOptionMeta[] = [
  { id: 'auto', label: 'Breezy', emoji: '✨', description: 'Natural biome atmosphere (blossoms, fireflies, seafoam, steam)' },
  { id: 'sunny', label: 'Sunny', emoji: '☀️', description: 'Crisp sunlit storybook skies' },
  { id: 'rain', label: 'Rain', emoji: '🌧️', description: 'Gentle shimmering rain showers' },
  { id: 'snow', label: 'Snow', emoji: '❄️', description: 'Cozy drifting pastel snowflakes' },
  { id: 'autumn', label: 'Autumn', emoji: '🍂', description: 'Swirling golden-hour autumn leaves' },
];

export const INDOOR_DESTINATIONS = new Set(['home', 'bakery_interior', 'crystal_cave']);

/**
 * Picks an organic random weather condition suited to the current outdoor destination.
 * When `previous` is provided (e.g. during an active exploration weather shift), avoids repeating it.
 */
export function pickRandomWeatherForDestination(destId: string, previous?: WeatherMode): WeatherMode {
  if (INDOOR_DESTINATIONS.has(destId)) return 'auto';
  const pool: WeatherMode[] =
    destId === 'hotsprings' || destId === 'observatory'
      ? ['snow', 'auto', 'sunny', 'rain']
      : destId === 'beach'
        ? ['sunny', 'auto', 'rain']
        : destId === 'forest' || destId === 'park' || destId === 'garden'
          ? ['sunny', 'auto', 'rain', 'autumn', 'snow']
          : ['sunny', 'auto', 'rain', 'autumn'];
  const candidates = previous ? pool.filter((w) => w !== previous) : pool;
  const pickPool = candidates.length > 0 ? candidates : pool;
  return pickPool[Math.floor(Math.random() * pickPool.length)] ?? 'auto';
}

export function describeWeatherShift(weather: WeatherMode, destLabel: string): string {
  switch (weather) {
    case 'rain':
      return `🌧️ A gentle rain shower drifted in over ${destLabel}.`;
    case 'snow':
      return `❄️ Soft snowflakes began drifting down across ${destLabel}.`;
    case 'autumn':
      return `🍂 A golden autumn breeze started swirling leaves through ${destLabel}.`;
    case 'sunny':
      return `☀️ The clouds parted into warm sunshine over ${destLabel}.`;
    default:
      return `✨ The air shifted to a calm, breezy atmosphere across ${destLabel}.`;
  }
}

// Each social prop sits in its OWN wide-open clearing (7m-9m clear of benches, picnic tables, trees, and vehicles!).
export const SOCIAL_PROPS_BY_DEST: Record<string, WorldSocialPropSpec[]> = {
  park: [
    {
      id: 'soc_park_photobooth',
      kind: 'photobooth',
      name: 'Storybook Photo Booth',
      emoji: '📸',
      actionLabel: 'Snap Photo Booth Postcard (10 🪙)',
      modelUrl: '/models/PIKU_SOCIAL_PHOTOBOOTH_V01.glb',
      iconUrl: '/social-icons/photobooth.png',
      pos: [-26.0, -14.0],
      yaw: 0.65,
      colliderRadius: 1.05,
      interactRadius: 3.1,
      poseLocal: [0.0, 0.0, 1.55],
      poseYawOffset: 0.0,
    },
    {
      id: 'soc_park_campfire',
      kind: 'campfire',
      name: 'Shared Campfire Ring',
      emoji: '🔥',
      actionLabel: 'Warm Up & Roast Marshmallow',
      modelUrl: '/models/PIKU_SOCIAL_CAMPFIRE_V01.glb',
      iconUrl: '/social-icons/campfire.png',
      pos: [22.0, -22.0],
      yaw: -0.65,
      colliderRadius: 1.02,
      interactRadius: 3.4,
      poseLocal: [0.0, 0.42, 1.88],
      poseYawOffset: Math.PI,
    },
    {
      id: 'soc_park_noticeboard',
      kind: 'noticeboard',
      name: 'Community Noticeboard',
      emoji: '📌',
      actionLabel: 'Read Community Noticeboard',
      modelUrl: '/models/PIKU_SOCIAL_NOTICEBOARD_V01.glb',
      iconUrl: '/social-icons/noticeboard.png',
      pos: [26.0, 18.0],
      yaw: -2.15,
      colliderRadius: 0.95,
      interactRadius: 3.2,
    },
  ],
  city: [
    {
      id: 'soc_city_photobooth',
      kind: 'photobooth',
      name: 'Plaza Photo Booth',
      emoji: '📸',
      actionLabel: 'Snap Photo Booth Postcard (10 🪙)',
      modelUrl: '/models/PIKU_SOCIAL_PHOTOBOOTH_V01.glb',
      iconUrl: '/social-icons/photobooth.png',
      pos: [12.0, 22.0],
      yaw: -2.4,
      colliderRadius: 1.05,
      interactRadius: 3.1,
      poseLocal: [0.0, 0.0, 1.55],
      poseYawOffset: 0.0,
    },
    {
      id: 'soc_city_noticeboard',
      kind: 'noticeboard',
      name: 'Lantern Plaza Noticeboard',
      emoji: '📌',
      actionLabel: 'Read Community Noticeboard',
      modelUrl: '/models/PIKU_SOCIAL_NOTICEBOARD_V01.glb',
      iconUrl: '/social-icons/noticeboard.png',
      pos: [-14.0, -28.0],
      yaw: 0.4,
      colliderRadius: 0.95,
      interactRadius: 3.2,
    },
  ],
  forest: [
    {
      id: 'soc_forest_campfire',
      kind: 'campfire',
      name: 'Glade Campfire Ring',
      emoji: '🔥',
      actionLabel: 'Warm Up & Roast Marshmallow',
      modelUrl: '/models/PIKU_SOCIAL_CAMPFIRE_V01.glb',
      iconUrl: '/social-icons/campfire.png',
      pos: [-18.0, -24.0],
      yaw: 0.45,
      colliderRadius: 1.02,
      interactRadius: 3.4,
      poseLocal: [0.0, 0.42, 1.88],
      poseYawOffset: Math.PI,
    },
    {
      id: 'soc_forest_noticeboard',
      kind: 'noticeboard',
      name: 'Trailhead Noticeboard',
      emoji: '📌',
      actionLabel: 'Read Community Noticeboard',
      modelUrl: '/models/PIKU_SOCIAL_NOTICEBOARD_V01.glb',
      iconUrl: '/social-icons/noticeboard.png',
      pos: [-22.0, 12.0],
      yaw: 1.25,
      colliderRadius: 0.95,
      interactRadius: 3.2,
    },
  ],
  beach: [
    {
      id: 'soc_beach_campfire',
      kind: 'campfire',
      name: 'Beach Bonfire Ring',
      emoji: '🔥',
      actionLabel: 'Warm Up & Roast Marshmallow',
      modelUrl: '/models/PIKU_SOCIAL_CAMPFIRE_V01.glb',
      iconUrl: '/social-icons/campfire.png',
      pos: [-16.0, 24.0],
      yaw: 0.55,
      colliderRadius: 1.02,
      interactRadius: 3.4,
      poseLocal: [0.0, 0.42, 1.88],
      poseYawOffset: Math.PI,
    },
    {
      id: 'soc_beach_noticeboard',
      kind: 'noticeboard',
      name: 'Tideglass Boardwalk Notes',
      emoji: '📌',
      actionLabel: 'Read Community Noticeboard',
      modelUrl: '/models/PIKU_SOCIAL_NOTICEBOARD_V01.glb',
      iconUrl: '/social-icons/noticeboard.png',
      pos: [34.0, -2.0],
      yaw: -1.45,
      colliderRadius: 0.95,
      interactRadius: 3.2,
    },
  ],
  cafe: [
    {
      id: 'soc_cafe_noticeboard',
      kind: 'noticeboard',
      name: 'Whisker Cafe Community Board',
      emoji: '📌',
      actionLabel: 'Read Community Noticeboard',
      modelUrl: '/models/PIKU_SOCIAL_NOTICEBOARD_V01.glb',
      iconUrl: '/social-icons/noticeboard.png',
      pos: [-14.0, -18.0],
      yaw: 0.55,
      colliderRadius: 0.95,
      interactRadius: 3.2,
    },
  ],
  arcade: [
    {
      id: 'soc_arcade_photobooth',
      kind: 'photobooth',
      name: 'Arcade Sticker Photo Booth',
      emoji: '📸',
      actionLabel: 'Snap Photo Booth Postcard (10 🪙)',
      modelUrl: '/models/PIKU_SOCIAL_PHOTOBOOTH_V01.glb',
      iconUrl: '/social-icons/photobooth.png',
      pos: [-14.0, -24.0],
      yaw: 0.45,
      colliderRadius: 1.05,
      interactRadius: 3.1,
      poseLocal: [0.0, 0.0, 1.55],
      poseYawOffset: 0.0,
    },
  ],
  marketplace: [
    {
      id: 'soc_market_noticeboard',
      kind: 'noticeboard',
      name: 'Bramble Market Noticeboard',
      emoji: '📌',
      actionLabel: 'Read Community Noticeboard',
      modelUrl: '/models/PIKU_SOCIAL_NOTICEBOARD_V01.glb',
      iconUrl: '/social-icons/noticeboard.png',
      pos: [-26.0, 22.0],
      yaw: 2.35,
      colliderRadius: 0.95,
      interactRadius: 3.2,
    },
  ],
};

export function getSocialPropsForDestination(destinationId: string): WorldSocialPropSpec[] {
  return SOCIAL_PROPS_BY_DEST[destinationId] ?? [];
}
