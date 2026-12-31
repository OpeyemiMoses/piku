import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getModalPortalRoot } from '../../shared/lib/portal-root.ts';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { attachPixarStudioEnvironment } from '../stage/character-look.ts';
import { applyTactileObjectRealism, createSoftContactShadow } from '../stage/object-realism.ts';
import { ADVENTURE_KIT_LOADOUTS, REAL_WORLD_ITEMS } from '../stage/models.constants.ts';
import { PARTNER_PLACES } from '../partners/partner-worlds.constants.ts';
import { CoinValue } from '../../shared/components/UiIcons.tsx';

export type CollectionCategory = 'all' | 'treasure' | 'food' | 'furniture' | 'toy' | 'kit';

export interface MasterCollectionItem {
  id: string;
  /** Possible inventory item_definition_id aliases that unlock this item */
  inventoryIds: string[];
  name: string;
  category: Exclude<CollectionCategory, 'all'>;
  rarity: 'common' | 'uncommon' | 'rare';
  description: string;
  modelUrl: string;
  iconUrl: string;
  emoji: string;
  /** Furniture room slot ID if swappable in Home Sanctuary */
  roomSlotId?: string;
  /** True if edible consumable from pantry */
  edible?: boolean;
  /** True if owned by default as part of adventure kit gear */
  alwaysUnlocked?: boolean;
}

export const FURNITURE_SLOTS: Array<{
  slotId: string;
  label: string;
  emoji: string;
  baseLabel: string;
  hasDefault?: boolean;
}> = [
  { slotId: 'slot_bed', label: 'Pet Bed', emoji: '🛏️', baseLabel: 'Starter Pet Bed', hasDefault: true },
  { slotId: 'slot_clock', label: 'Wall Clock', emoji: '🕰️', baseLabel: 'Pendulum Wall Clock', hasDefault: true },
  { slotId: 'slot_rug', label: 'Center Rug', emoji: '🧶', baseLabel: 'Empty Floor' },
  { slotId: 'slot_armchair', label: 'Reading Chair', emoji: '🪑', baseLabel: 'Empty Corner' },
  { slotId: 'slot_lamp', label: 'Floor Lamp', emoji: '💡', baseLabel: 'Empty Corner' },
  { slotId: 'slot_plant', label: 'Potted Plant', emoji: '🪴', baseLabel: 'Empty Corner' },
  { slotId: 'slot_cushion', label: 'Floor Cushion', emoji: '🛋️', baseLabel: 'Empty Floor' },
  { slotId: 'slot_dining_table', label: 'Dining Table', emoji: '🍽️', baseLabel: 'Empty Dining Area' },
  { slotId: 'slot_bookshelf', label: 'Bookcase', emoji: '📚', baseLabel: 'Empty Wall' },
  { slotId: 'slot_wardrobe', label: 'Wardrobe', emoji: '🚪', baseLabel: 'Empty Wall' },
  { slotId: 'slot_trophy_shelf', label: 'Trophy Shelf', emoji: '🏆', baseLabel: 'Empty Wall' },
  { slotId: 'slot_pedestal', label: 'Display Pedestal', emoji: '🏛️', baseLabel: 'Empty Spot' },
  { slotId: 'slot_ball', label: 'Bouncy Ball Toy', emoji: '🏐', baseLabel: 'No Toy Placed' },
  { slotId: 'slot_teddy', label: 'Plush Teddy Toy', emoji: '🧸', baseLabel: 'No Toy Placed' },
  { slotId: 'slot_bubble_wand', label: 'Bubble Wand Toy', emoji: '🫧', baseLabel: 'No Toy Placed' },
  { slotId: 'slot_drum', label: 'Wooden Drum Toy', emoji: '🥁', baseLabel: 'No Toy Placed' },
];

export function buildMasterCollectionCatalog(): MasterCollectionItem[] {
  const list: MasterCollectionItem[] = [];

  // 1. All 12 Open-World 3D Treasures
  const legacyTreasureAlias: Record<string, string[]> = {
    diamond: ['world_diamond', 'item_sea_glass'],
    seashell: ['world_seashell', 'item_spiral_shell'],
    bell: ['world_bell', 'item_pressed_clover'],
    fountain_pen: ['world_fountain_pen', 'item_striped_feather'],
    mug: ['world_mug', 'item_cafe_coaster'],
    lantern: ['world_lantern', 'item_pinecone_charm'],
    potion: ['world_potion', 'item_glow_pebble'],
    gold_coin: ['world_gold_coin', 'item_brass_button'],
    mini_crown: ['world_mini_crown', 'item_star_token'],
    backpack: ['world_backpack', 'item_trail_pack'],
    croissant: ['world_croissant', 'item_berry_tart'],
    pocket_watch: ['world_pocket_watch'],
  };
  const rareTreasureIds = new Set(['diamond', 'mini_crown', 'ruby_ring', 'gold_key', 'pocket_watch', 'camera']);
  for (const w of REAL_WORLD_ITEMS) {
    list.push({
      id: `world_${w.itemId}`,
      inventoryIds: legacyTreasureAlias[w.itemId] ?? [`world_${w.itemId}`],
      name: w.name,
      category: 'treasure',
      rarity: rareTreasureIds.has(w.itemId) ? 'rare' : 'uncommon',
      description: `A real 3D open-world treasure discovered while exploring. Displays proudly on your Home Trophy Shelf!`,
      modelUrl: w.modelUrl,
      iconUrl: `/item-icons/${w.itemId}.png`,
      emoji: w.emoji,
    });
  }

  // 2. All 7 Meals & Shop Treats (Edible!)
  const foods: Array<[string, string, string, string, string, string, 'common' | 'uncommon' | 'rare']> = [
    ['food_honey_apple', 'Honey-Glazed Apple', '🍎', '/models/PIKU_FOOD_HONEY_APPLE_V01.glb', '/item-icons/food_honey_apple.png', 'Crisp orchard apple dipped in golden meadow honey.', 'common'],
    ['food_frosted_donut', 'Sprinkle Cloud Donut', '🍩', '/models/PIKU_FOOD_DONUT_V01.glb', '/item-icons/food_frosted_donut.png', 'Fluffy golden ring donut glazed in strawberry icing.', 'common'],
    ['food_berry_smoothie', 'Meadow Berry Smoothie', '🥤', '/models/PIKU_FOOD_SMOOTHIE_V01.glb', '/item-icons/food_berry_smoothie.png', 'Chilled wild-berry smoothie topped with whipped cream.', 'uncommon'],
    ['food_starlight_cupcake', 'Starlight Berry Cupcake', '🧁', '/models/PIKU_FOOD_CUPCAKE_V01.glb', '/item-icons/food_starlight_cupcake.png', 'Swirled pink berry frosting crowned with rainbow sprinkles.', 'uncommon'],
    ['food_pancake_stack', 'Maple Pancake Stack', '🥞', '/models/PIKU_FOOD_PANCAKE_STACK_V01.glb', '/item-icons/food_pancake_stack.png', 'Fluffy golden buttermilk pancakes topped with warm honey & berries.', 'uncommon'],
    ['food_ramen_bowl', 'Golden Broth Ramen', '🍜', '/models/PIKU_FOOD_RAMEN_BOWL_V01.glb', '/item-icons/food_ramen_bowl.png', 'Steaming ceramic bowl of hand-painted noodles and soft egg.', 'uncommon'],
    ['food_berry_pie', 'Meadow Lattice Berry Pie', '🥧', '/models/PIKU_FOOD_BERRY_PIE_V01.glb', '/item-icons/food_berry_pie.png', 'Warm woven lattice-crust berry pie baked in a teal ceramic dish.', 'rare'],
    ['food_crafted_apple_tart', 'Spiced Apple Tart (Crafted)', '🥧', '/models/PIKU_CRAFT_APPLE_TART_V01.glb', '/item-icons/crafted_apple_tart.png', 'Hand-baked warm orchard apple tart crafted in your Cozy Kitchen.', 'rare'],
    ['food_crafted_forest_cocoa', 'Spiced Forest Cocoa (Crafted)', '☕', '/models/PIKU_CRAFT_FOREST_COCOA_V01.glb', '/item-icons/crafted_forest_cocoa.png', 'Steaming mug of cinnamon woodland cocoa crafted from trail finds.', 'rare'],
    ['food_crafted_starlight_elixir', 'Starlight Honey Elixir (Crafted)', '✨', '/models/PIKU_CRAFT_STARLIGHT_ELIXIR_V01.glb', '/item-icons/crafted_starlight_elixir.png', 'Sparkling revitalizing drink brewed from tideglass shells and magic dew.', 'rare'],
  ];
  list.push({
    id: 'item_crafted_memory_charm',
    inventoryIds: ['item_crafted_memory_charm'],
    name: 'Woven Friendship Charm (Crafted)',
    category: 'treasure',
    rarity: 'rare',
    description: 'A lucky handmade ribbon and glow-pebble keepsake crafted at your Workshop bench.',
    modelUrl: '/models/PIKU_CRAFT_FRIENDSHIP_CHARM_V01.glb',
    iconUrl: '/item-icons/crafted_friendship_charm.png',
    emoji: '🎀',
  });

  // 1B. Sculpted 3D Partner Logo Medallions & First-Visit Keepsakes (Inspectable in 3D & Placeable on Pedestal!)
  for (const pp of PARTNER_PLACES) {
    list.push({
      id: pp.logoItemId,
      inventoryIds: [pp.logoItemId],
      name: pp.logoName,
      category: 'treasure',
      rarity: 'rare',
      description: `Sculpted 3D ${pp.partnerName} emblem discovered while exploring ${pp.destinationLabel}. Displays on your Trophy Shelf and Velvet Pedestal!`,
      modelUrl: pp.logoModelUrl,
      iconUrl: pp.logoIconUrl,
      emoji: '🏅',
    });
    list.push({
      id: pp.keepsakeItemId,
      inventoryIds: [pp.keepsakeItemId],
      name: pp.keepsakeName,
      category: 'treasure',
      rarity: 'rare',
      description: `Special 3D travel souvenir gifted when your companion visits ${pp.placeName} in ${pp.destinationLabel}.`,
      modelUrl: pp.keepsakeModelUrl,
      iconUrl: pp.keepsakeIconUrl,
      emoji: '🎁',
    });
  }
  for (const [id, name, emoji, modelUrl, iconUrl, desc, rarity] of foods) {
    list.push({
      id,
      inventoryIds: [id],
      name,
      category: 'food',
      rarity,
      description: desc,
      modelUrl,
      iconUrl,
      emoji,
      edible: true,
    });
  }

  // 3. Home Furniture & Swappable Luxury Shop Decor
  const furn: Array<[string, string, string, string, string, string, string, 'common' | 'uncommon' | 'rare']> = [
    ['item_royal_bed', 'Royal Velvet Pet Bed', '🛏️', '/models/PIKU_FURN_ROYAL_PET_BED_V01.glb', '/item-icons/furn_royal_bed.png', 'Plush royal tufted velvet bed with golden trim. Swap with your base bed anytime!', 'slot_bed', 'rare'],
    ['item_starlight_rug', 'Starlight Constellation Rug', '🌌', '/models/PIKU_FURN_STARLIGHT_RUG_V01.glb', '/item-icons/furn_starlight_rug.png', 'Deep twilight woven rug dusted with golden stars. Swap with your base rug anytime!', 'slot_rug', 'rare'],
    ['item_velvet_armchair', 'Berry Velvet Wingback Chair', '🛋️', '/models/PIKU_FURN_VELVET_ARMCHAIR_V01.glb', '/item-icons/velvet_armchair.png', 'Tufted berry-rose velvet armchair with brass feet and buttercream throw pillow!', 'slot_armchair', 'rare'],
    ['item_moonstone_lamp', 'Moonstone Lantern Lamp', '🌙', '/models/PIKU_FURN_MOONSTONE_LAMP_V01.glb', '/item-icons/moonstone_lamp.png', 'Arched crescent-brass floor lamp with a luminous pearlescent moonstone shade.', 'slot_lamp', 'rare'],
    ['item_cozy_armchair', 'Cozy Reading Armchair', '🪑', '/models/PIKU_FURN_COZY_ARMCHAIR_V01.glb', '/item-icons/furn_cozy_armchair.png', 'Classic quilted cottage reading chair for curling up with stories.', 'slot_armchair', 'uncommon'],
    ['item_warm_lamp', 'Warm Bedside Lamp', '💡', '/models/PIKU_FURN_WARM_LAMP_V01.glb', '/item-icons/furn_warm_lamp.png', 'Soft warm cottage lamp that clicks on and off inside your room.', 'slot_lamp', 'common'],
    ['item_woven_rug', 'Sunlit Woven Rug', '🧶', '/models/PIKU_FURN_WOVEN_RUG_V01.glb', '/item-icons/furn_woven_rug.png', 'Cozy striped meadow rug braided from soft pastel yarn.', 'slot_rug', 'common'],
    ['item_potted_fern', 'Sunlit Potted Fern', '🪴', '/models/PIKU_FURN_POTTED_FERN_V01.glb', '/item-icons/furn_potted_fern.png', 'Lush terracotta-potted fern that rustles softly when tapped.', 'slot_plant', 'common'],
    ['item_floor_cushion', 'Plush Floor Cushion', '🛋️', '/models/PIKU_FURN_FLOOR_CUSHION_V01.glb', '/item-icons/furn_floor_cushion.png', 'Soft stitched meadow cushion for lounging right in the middle of the room.', 'slot_cushion', 'common'],
    ['item_wall_clock', 'Pendulum Cottage Clock', '🕰️', '/models/PIKU_FURN_WALL_CLOCK_V01.glb', '/item-icons/furn_wall_clock.png', 'Carved wooden wall clock with brass pendulum chiming softly. Included by default in every home!', 'slot_clock', 'uncommon'],
    ['item_bookshelf', 'Storybook Oak Bookcase', '📚', '/models/PIKU_FURN_BOOKSHELF_V01.glb', '/item-icons/furn_bookshelf.png', 'Carved oak bookcase packed with colorful volumes and your Fantasy Diary!', 'slot_bookshelf', 'rare'],
    ['item_wardrobe', 'Cottage Oak Wardrobe', '🚪', '/models/PIKU_FURN_WARDROBE_V01.glb', '/item-icons/furn_wardrobe.png', 'Painted cottage wardrobe storing all your companion outfits and room themes.', 'slot_wardrobe', 'rare'],
    ['item_trophy_shelf', 'Treasure Trophy Shelf', '🏆', '/models/PIKU_FURN_TROPHY_SHELF_V01.glb', '/item-icons/furn_trophy_shelf.png', '2-tier velvet-lined oak trophy display shelf holding up to 10 real 3D treasures!', 'slot_trophy_shelf', 'rare'],
    ['item_dining_table', 'Cozy Dining Table', '🍽️', '/models/PIKU_FURN_DINING_TABLE_V01.glb', '/item-icons/furn_dining_table.png', 'Bespoke dining table where your bought hearty meals sit plated in 3D inside your room!', 'slot_dining_table', 'uncommon'],
    ['item_display_pedestal', 'Velvet Display Pedestal', '🏛️', '/models/PIKU_FURN_DISPLAY_PEDESTAL_V01.glb', '/item-icons/furn_display_pedestal.png', 'Carved oak and crimson velvet pedestal that rotates your favorite crafted creation or treasure in 3D!', 'slot_pedestal', 'uncommon'],
  ];
  for (const [id, name, emoji, modelUrl, iconUrl, desc, slotId, rarity] of furn) {
    list.push({
      id,
      inventoryIds: [id],
      name,
      category: 'furniture',
      rarity,
      description: desc,
      modelUrl,
      iconUrl,
      emoji,
      roomSlotId: slotId,
      alwaysUnlocked: id === 'item_wall_clock',
    });
  }

  // 4. Interactive 3D Room Toys
  const toys: Array<[string, string, string, string, string, string, string]> = [
    ['toy_bouncy_ball', 'Starlight Bouncy Ball', '🏐', '/models/PIKU_TOY_BOUNCY_BALL_V01.glb', '/item-icons/toy_bouncy_ball.png', 'Glossy pastel fetch ball your companion loves chasing across the room!', 'slot_ball'],
    ['toy_plush_teddy', 'Stitched Plush Teddy', '🧸', '/models/PIKU_TOY_PLUSH_TEDDY_V01.glb', '/item-icons/toy_plush_teddy.png', 'Cozy stitched teddy bear. Tap it in your room for cuddly hearts!', 'slot_teddy'],
    ['toy_bubble_wand', 'Starlight Bubble Wand', '🫧', '/models/PIKU_TOY_BUBBLE_WAND_V01.glb', '/item-icons/toy_bubble_wand.png', 'Blows iridescent floating soap bubbles right across the sanctuary!', 'slot_bubble_wand'],
    ['toy_wooden_drum', 'Storybook Toy Drum', '🥁', '/models/PIKU_TOY_WOODEN_DRUM_V01.glb', '/item-icons/toy_wooden_drum.png', 'Striped wooden drum & mallets for cheerful cottage drumbeats!', 'slot_drum'],
  ];
  for (const [id, name, emoji, modelUrl, iconUrl, desc, slotId] of toys) {
    list.push({
      id,
      inventoryIds: [id],
      name,
      category: 'toy',
      rarity: 'uncommon',
      description: desc,
      modelUrl,
      iconUrl,
      emoji,
      roomSlotId: slotId,
    });
  }

  // 5. Fantasy Diary + All 16 Hand-Painted Adventure Kit Tools & Containers!
  list.push({
    id: 'prop_fantasy_diary',
    inventoryIds: ['prop_fantasy_diary'],
    name: 'Emerald Fantasy Diary',
    category: 'kit',
    rarity: 'rare',
    description: 'Your companion’s embossed emerald leather journal with brass clasps and glowing starlight crest.',
    modelUrl: '/models/PIKU_PROP_FANTASY_DIARY_V01.glb',
    iconUrl: '/item-icons/fantasy_diary.png',
    emoji: '📖',
    alwaysUnlocked: true,
  });
  for (const kit of ADVENTURE_KIT_LOADOUTS) {
    list.push({
      id: `kit_bag_${kit.container.id}`,
      inventoryIds: [`kit_bag_${kit.container.id}`],
      name: kit.container.name,
      category: 'kit',
      rarity: 'uncommon',
      description: `Signature adventure container from the ${kit.name}. Collects open-world finds!`,
      modelUrl: kit.container.modelUrl,
      iconUrl: kit.container.iconUrl,
      emoji: '🎒',
      alwaysUnlocked: true,
    });
    for (const tool of kit.tools) {
      list.push({
        id: `kit_tool_${tool.id}`,
        inventoryIds: [`kit_tool_${tool.id}`],
        name: tool.name,
        category: 'kit',
        rarity: 'uncommon',
        description: tool.description,
        modelUrl: tool.modelUrl,
        iconUrl: tool.iconUrl,
        emoji: '🧭',
        alwaysUnlocked: true,
      });
    }
  }

  // Limited-Time Live Holiday Festival Collectibles & Festive Treats (Christmas 2026 & New Year 2027)
  list.push(
    {
      id: 'fest_winter_snow_globe',
      inventoryIds: ['fest_winter_snow_globe'],
      name: '2026 Winter Snow Globe',
      category: 'treasure',
      rarity: 'rare',
      description: 'Limited Cozy Christmas 2026 crystal snow globe trophy for your Home Pedestal.',
      modelUrl: '/models/PIKU_FEST_SNOW_GLOBE_V01.glb',
      iconUrl: '/item-icons/fest_winter_snow_globe.png',
      emoji: '❄️',
    },
    {
      id: 'fest_gingerbread_cookie',
      inventoryIds: ['fest_gingerbread_cookie'],
      name: 'Spiced Gingerbread Cookie',
      category: 'food',
      rarity: 'uncommon',
      description: 'Limited Christmas holiday cookie piped with icing on a gold-rimmed porcelain plate.',
      modelUrl: '/models/PIKU_FEST_GINGERBREAD_V01.glb',
      iconUrl: '/item-icons/fest_gingerbread_cookie.png',
      emoji: '🍪',
    },
    {
      id: 'fest_peppermint_cocoa',
      inventoryIds: ['fest_peppermint_cocoa'],
      name: 'Peppermint Hot Cocoa',
      category: 'food',
      rarity: 'uncommon',
      description: 'Cozy crimson mug of whipped cocoa with marshmallows and a peppermint candy cane.',
      modelUrl: '/models/PIKU_FEST_PEPPERMINT_COCOA_V01.glb',
      iconUrl: '/item-icons/fest_peppermint_cocoa.png',
      emoji: '☕',
    },
    {
      id: 'fest_2027_star_lantern',
      inventoryIds: ['fest_2027_star_lantern'],
      name: '2027 Starlight Lantern Trophy',
      category: 'treasure',
      rarity: 'rare',
      description: 'Limited Starlight New Year 2027 filigree lantern trophy for your Home Pedestal.',
      modelUrl: '/models/PIKU_FEST_STAR_LANTERN_V01.glb',
      iconUrl: '/item-icons/fest_2027_star_lantern.png',
      emoji: '🏮',
    },
    {
      id: 'fest_golden_mochi',
      inventoryIds: ['fest_golden_mochi'],
      name: 'Golden New Year Mochi',
      category: 'food',
      rarity: 'uncommon',
      description: 'Tiered festive kagami-mochi topped with a lucky New Year tangerine.',
      modelUrl: '/models/PIKU_FEST_GOLDEN_MOCHI_V01.glb',
      iconUrl: '/item-icons/fest_golden_mochi.png',
      emoji: '🍊',
    },
  );

  return list;
}

export const MASTER_COLLECTION = buildMasterCollectionCatalog();

// ==============================================================================
// INTERACTIVE 3D ITEM INSPECTOR (Spin, Drag, Zoom any Owned 3D .glb Model!)
// ==============================================================================
export const ThreeItemInspectorCanvas: React.FC<{ modelUrl: string }> = ({ modelUrl }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    setLoading(true);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#FAF4E8');

    const camera = new THREE.PerspectiveCamera(36, Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight), 0.05, 50);
    camera.position.set(0, 1.1, 3.1);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const disposeStudioEnv = attachPixarStudioEnvironment(renderer, scene, 0.34);

    const hemi = new THREE.HemisphereLight('#FFF6E8', '#B8A68E', 0.62);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#FFF2DA', 1.55);
    key.position.set(3.5, 5.5, 4.0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = 0.02;
    scene.add(key);
    const rim = new THREE.DirectionalLight('#C8E2FF', 0.52);
    rim.position.set(-4.0, 2.5, -3.5);
    scene.add(rim);

    // Warm satin studio pedestal disc + soft ambient occlusion contact shadow
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.04, 0.1, 36),
      new THREE.MeshPhysicalMaterial({
        color: '#EBDDC6',
        roughness: 0.56,
        sheen: 0.25,
        sheenRoughness: 0.65,
        clearcoat: 0.18,
        clearcoatRoughness: 0.42,
      }),
    );
    ped.receiveShadow = true;
    ped.position.y = -0.05;
    scene.add(ped);

    const contactShadow = createSoftContactShadow(0.68, 0.3);
    contactShadow.position.y = 0.004;
    scene.add(contactShadow);

    const pivot = new THREE.Group();
    scene.add(pivot);

    let yaw = 0.45;
    let pitch = 0.24;
    let dist = 2.75;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let disposed = false;

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        applyTactileObjectRealism(model, modelUrl);
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z, 0.01);
        const scale = 1.32 / maxDim;
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -box.min.y * scale + 0.02, -center.z * scale);
        pivot.add(model);
        setLoading(false);
      },
      undefined,
      () => setLoading(false),
    );

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.012;
      pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastY) * 0.009, -0.35, 1.05);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dist = THREE.MathUtils.clamp(dist + e.deltaY * 0.0025, 1.45, 4.8);
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointercancel', onUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (!dragging) yaw += 0.007;
      const horiz = Math.cos(pitch) * dist;
      camera.position.set(Math.sin(yaw) * horiz, 0.62 + Math.sin(pitch) * dist, Math.cos(yaw) * horiz);
      camera.lookAt(0, 0.56, 0);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      disposeStudioEnv();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, [modelUrl]);

  return (
    <div style={{ position: 'relative', width: '100%', height: 245, borderRadius: 20, overflow: 'hidden', background: '#FAF4E8', border: '1.5px solid rgba(40,30,20,0.08)' }}>
      <div ref={hostRef} style={{ width: '100%', height: '100%', cursor: 'grab' }} />
      {loading && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12.5, fontWeight: 800, color: '#6b5e50' }}>
          Loading 3D model...
        </div>
      )}
      <div style={{ position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)', background: 'rgba(20,18,22,0.68)', color: '#fff', fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999, pointerEvents: 'none' }}>
        Drag to spin 360° · Scroll to zoom
      </div>
    </div>
  );
};

interface CollectionEncyclopediaProps {
  inventoryItems: Array<{ instance_id: string; item_definition_id: string; quantity: number }>;
  roomPlacements: Array<{ id: string; room_id?: string; item_definition_id: string }>;
  shopItems?: Array<{ itemDefinitionId: string; priceCoins: number; tag?: string }>;
  starCoins?: number;
  busy?: boolean;
  onEatFood?: (itemDefinitionId: string, itemName: string) => void;
  onSwapFurniture?: (slotId: string, itemDefinitionId: string | 'base', label: string) => void;
  onBuyShopItem?: (itemDefinitionId: string) => void;
}

export const CollectionEncyclopedia: React.FC<CollectionEncyclopediaProps> = ({
  inventoryItems,
  roomPlacements,
  shopItems = [],
  starCoins = 0,
  busy = false,
  onEatFood,
  onSwapFurniture,
  onBuyShopItem,
}) => {
  const [cat, setCat] = useState<CollectionCategory>('all');
  const [ownershipFilter, setOwnershipFilter] = useState<'all' | 'owned' | 'locked'>('all');
  const [inspectItem, setInspectItem] = useState<MasterCollectionItem | null>(null);

  const qtyByDef = new Map<string, number>();
  for (const it of inventoryItems) {
    qtyByDef.set(it.item_definition_id, (qtyByDef.get(it.item_definition_id) ?? 0) + Number(it.quantity || 1));
  }

  const getOwnedQty = (item: MasterCollectionItem): number => {
    if (item.alwaysUnlocked) return 1;
    let sum = 0;
    for (const alias of item.inventoryIds) {
      sum += qtyByDef.get(alias) ?? 0;
    }
    return sum;
  };

  const placedBySlot = new Map<string, string>();
  for (const p of roomPlacements) {
    if (p.room_id) placedBySlot.set(p.room_id, p.item_definition_id);
  }

  const ownedTotal = MASTER_COLLECTION.filter((it) => getOwnedQty(it) > 0).length;
  const lockedTotal = MASTER_COLLECTION.length - ownedTotal;
  const visibleItems = MASTER_COLLECTION.filter((it) => {
    const matchesCat = cat === 'all' || it.category === cat;
    if (!matchesCat) return false;
    const isOwned = getOwnedQty(it) > 0;
    if (ownershipFilter === 'owned') return isOwned;
    if (ownershipFilter === 'locked') return !isOwned;
    return true;
  });

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
        <div>
          <div className="section-kicker">Complete Game Inventory</div>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 900 }}>
            Collection ({ownedTotal}/{MASTER_COLLECTION.length} Unlocked)
          </h3>
        </div>
        <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)' }}>
          Click any item to inspect in 3D
        </span>
      </div>

      {/* Ownership Filter Pills (All / Owned / Locked) */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        {(
          [
            ['all', `All (${MASTER_COLLECTION.length})`],
            ['owned', `✓ Owned (${ownedTotal})`],
            ['locked', `🔒 Locked (${lockedTotal})`],
          ] as Array<['all' | 'owned' | 'locked', string]>
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={ownershipFilter === k ? 'btn-black' : 'btn-mist'}
            style={{ padding: '6px 11px', fontSize: 11.5, minHeight: 32 }}
            onClick={() => setOwnershipFilter(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Category Filter Pills */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        {(
          [
            ['all', 'All Types'],
            ['treasure', '💎 Treasures'],
            ['food', '🍽️ Meals'],
            ['furniture', '🛋️ Furniture'],
            ['toy', '🧸 Toys'],
            ['kit', '🎒 Gear'],
          ] as Array<[CollectionCategory, string]>
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={cat === k ? 'btn-black' : 'btn-mist'}
            style={{ padding: '6px 11px', fontSize: 11.5, minHeight: 32 }}
            onClick={() => setCat(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Full Color (Owned) vs Grayscale (Locked) Grid - ALL items inspectable in 3D space! */}
      {visibleItems.length === 0 ? (
        <div
          style={{
            padding: '28px 16px',
            textAlign: 'center',
            borderRadius: 16,
            background: 'var(--mist)',
            color: 'var(--muted)',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          No items match this filter yet.
        </div>
      ) : (
      <div className="collection-grid">
        {visibleItems.map((item) => {
          const qty = getOwnedQty(item);
          const owned = qty > 0;
          const isPlaced = Boolean(item.roomSlotId && placedBySlot.get(item.roomSlotId) === item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`collection-card ${owned ? 'owned' : 'locked'}`}
              onClick={() => setInspectItem(item)}
              title={owned ? `Inspect ${item.name} in 3D` : `Preview ${item.name} in 3D (Not yet owned)`}
            >
              <div className="collection-card-top">
                <span className={`collection-rarity ${item.rarity}`}>{item.rarity}</span>
                {owned ? (
                  <span className="collection-qty">{isPlaced ? 'In Room' : `×${qty}`}</span>
                ) : (
                  <span className="collection-lock">🔒</span>
                )}
              </div>
              <div className="collection-thumb-wrap">
                <img src={item.iconUrl} alt={item.name} className="collection-thumb" />
              </div>
              <div className="collection-name">{item.name}</div>
              <div className="collection-hint">{owned ? 'Tap for 3D View' : '🔒 Preview 3D'}</div>
            </button>
          );
        })}
      </div>
      )}

      {/* Interactive 3D Space Model Inspector Modal (Works for BOTH Owned & Unowned Preview!) */}
      {inspectItem && (() => {
        const inspectOwned = getOwnedQty(inspectItem) > 0;
        const shopMatch = shopItems.find((s) => s.itemDefinitionId === inspectItem.id);
        const canAffordShop = shopMatch ? starCoins >= Number(shopMatch.priceCoins) : false;
        return createPortal(
        <div className="modal-backdrop" style={{ zIndex: 10050 }} onClick={() => setInspectItem(null)}>
          <div className="fs-interactive-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div>
                <div className="section-kicker">
                  3D Item Inspector · {inspectItem.rarity} {inspectOwned ? '· Owned' : '· Preview Only'}
                </div>
                <h2 className="section-heading">
                  {inspectItem.emoji} {inspectItem.name}
                </h2>
              </div>
              <button type="button" className="icon-circle" onClick={() => setInspectItem(null)} aria-label="Close 3D inspector">
                ✕
              </button>
            </div>

            <ThreeItemInspectorCanvas modelUrl={inspectItem.modelUrl} />

            <p style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--ink)', margin: '12px 0 14px' }}>
              {inspectItem.description}
            </p>

            {!inspectOwned && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 14,
                  background: '#f3f4f6',
                  color: '#4b5563',
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 12,
                }}
              >
                {shopMatch
                  ? `Available in the Star Coin Shop for ${shopMatch.priceCoins} Star Coins (you have ${starCoins}).`
                  : 'You do not own this item yet. Discover it while exploring open worlds or visiting landmarks!'}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {!inspectOwned && shopMatch && onBuyShopItem && (
                <button
                  type="button"
                  className={canAffordShop ? 'btn-black' : 'btn-mist'}
                  disabled={busy || !canAffordShop}
                  style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                  onClick={() => {
                    onBuyShopItem(inspectItem.id);
                    setInspectItem(null);
                  }}
                >
                  <span>{canAffordShop ? 'Buy & Place ·' : 'Need'}</span>
                  <CoinValue amount={shopMatch.priceCoins} size={14} />
                </button>
              )}

              {inspectOwned && inspectItem.edible && onEatFood && (
                <button
                  type="button"
                  className="btn-black"
                  disabled={busy}
                  style={{ flex: 1 }}
                  onClick={() => {
                    onEatFood(inspectItem.id, inspectItem.name);
                    setInspectItem(null);
                  }}
                >
                  🍽️ Serve & Eat ({getOwnedQty(inspectItem)} left)
                </button>
              )}

              {inspectOwned && inspectItem.roomSlotId && onSwapFurniture && (
                placedBySlot.get(inspectItem.roomSlotId) === inspectItem.id ? (
                  <button
                    type="button"
                    className="btn-mist"
                    disabled={busy}
                    style={{ flex: 1 }}
                    onClick={() => {
                      onSwapFurniture(inspectItem.roomSlotId!, 'base', inspectItem.name);
                      setInspectItem(null);
                    }}
                  >
                    ↩️ Switch Back to Base Furniture
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-black"
                    disabled={busy}
                    style={{ flex: 1 }}
                    onClick={() => {
                      onSwapFurniture(inspectItem.roomSlotId!, inspectItem.id, inspectItem.name);
                      setInspectItem(null);
                    }}
                  >
                    🏡 Place / Swap into Room
                  </button>
                )
              )}

              <button type="button" className="btn-mist" onClick={() => setInspectItem(null)}>
                Close
              </button>
            </div>
          </div>
        </div>,
        getModalPortalRoot(),
        );
      })()}
    </div>
  );
};
