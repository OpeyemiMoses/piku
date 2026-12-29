export type VehicleKind = 'scooter' | 'rowboat' | 'balloon';

export interface WorldVehicleSpec {
  id: string;
  kind: VehicleKind;
  name: string;
  emoji: string;
  modelUrl: string;
  iconUrl: string;
  pos: [number, number];
  baseY: number;
  yaw: number;
  /** Companion local offset [x, y, z] inside the vehicle (+Z is forward in Three.js glTF space). */
  seatLocal: [number, number, number];
  /** Whether the companion sits (`sit` clip) or stands inside (`idle_breathe` / `wave`). */
  riderPose: 'sit' | 'stand';
  cruiseSpeed: number;
  interactRadius: number;
  /** Safe dry-land dismount fallback for water vehicles (e.g. Tideglass Beach pier/shore). */
  dismountPos?: [number, number];
}

export const WORLD_VEHICLES_BY_DEST: Record<string, WorldVehicleSpec[]> = {
  city: [
    {
      id: 'veh_city_scooter',
      kind: 'scooter',
      name: 'Pastel Mint Scooter',
      emoji: '🛵',
      modelUrl: '/models/PIKU_VEH_SCOOTER_V01.glb',
      iconUrl: '/vehicle-icons/scooter.png',
      pos: [-3.0, 0.0],
      baseY: 0.0,
      yaw: 0.55,
      seatLocal: [0.0, 0.48, -0.22],
      riderPose: 'sit',
      cruiseSpeed: 5.8,
      interactRadius: 3.1,
    },
  ],
  beach: [
    {
      id: 'veh_beach_rowboat',
      kind: 'rowboat',
      name: 'Wooden Rowboat',
      emoji: '🚣',
      modelUrl: '/models/PIKU_VEH_ROWBOAT_V01.glb',
      iconUrl: '/vehicle-icons/rowboat.png',
      pos: [1.8, -11.4],
      baseY: -0.05,
      yaw: Math.PI,
      seatLocal: [0.0, 0.27, -0.06],
      riderPose: 'sit',
      cruiseSpeed: 4.4,
      interactRadius: 4.6,
      dismountPos: [-1.05, -7.2],
    },
  ],
  park: [
    {
      id: 'veh_park_scooter',
      kind: 'scooter',
      name: 'Pastel Mint Scooter',
      emoji: '🛵',
      modelUrl: '/models/PIKU_VEH_SCOOTER_V01.glb',
      iconUrl: '/vehicle-icons/scooter.png',
      pos: [-3.8, 2.6],
      baseY: 0.0,
      yaw: 0.65,
      seatLocal: [0.0, 0.48, -0.22],
      riderPose: 'sit',
      cruiseSpeed: 5.8,
      interactRadius: 3.1,
    },
    {
      id: 'veh_park_balloon',
      kind: 'balloon',
      name: 'Storybook Hot-Air Balloon',
      emoji: '🎈',
      modelUrl: '/models/PIKU_VEH_BALLOON_V01.glb',
      iconUrl: '/vehicle-icons/balloon.png',
      pos: [4.2, 3.4],
      baseY: 0.0,
      yaw: -0.4,
      seatLocal: [0.0, 0.12, 0.0],
      riderPose: 'stand',
      cruiseSpeed: 4.8,
      interactRadius: 3.6,
    },
  ],
  forest: [
    {
      id: 'veh_forest_balloon',
      kind: 'balloon',
      name: 'Storybook Hot-Air Balloon',
      emoji: '🎈',
      modelUrl: '/models/PIKU_VEH_BALLOON_V01.glb',
      iconUrl: '/vehicle-icons/balloon.png',
      pos: [-3.8, 2.6],
      baseY: 0.0,
      yaw: 0.45,
      seatLocal: [0.0, 0.12, 0.0],
      riderPose: 'stand',
      cruiseSpeed: 4.8,
      interactRadius: 3.6,
    },
  ],
  cafe: [
    {
      id: 'veh_cafe_scooter',
      kind: 'scooter',
      name: 'Pastel Mint Scooter',
      emoji: '🛵',
      modelUrl: '/models/PIKU_VEH_SCOOTER_V01.glb',
      iconUrl: '/vehicle-icons/scooter.png',
      pos: [-3.8, 3.2],
      baseY: 0.0,
      yaw: 0.55,
      seatLocal: [0.0, 0.48, -0.22],
      riderPose: 'sit',
      cruiseSpeed: 5.8,
      interactRadius: 3.1,
    },
  ],
  marketplace: [
    {
      id: 'veh_market_scooter',
      kind: 'scooter',
      name: 'Pastel Mint Scooter',
      emoji: '🛵',
      modelUrl: '/models/PIKU_VEH_SCOOTER_V01.glb',
      iconUrl: '/vehicle-icons/scooter.png',
      pos: [-3.0, 2.2],
      baseY: 0.0,
      yaw: 0.45,
      seatLocal: [0.0, 0.48, -0.22],
      riderPose: 'sit',
      cruiseSpeed: 5.8,
      interactRadius: 3.1,
    },
  ],
};

export function getVehiclesForDestination(destinationId: string): WorldVehicleSpec[] {
  return WORLD_VEHICLES_BY_DEST[destinationId] ?? [];
}
