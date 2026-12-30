import { MASTER_COLLECTION } from '../../features/closet/CollectionEncyclopedia.tsx';
import { getAdventureKitLoadout } from '../../features/stage/models.constants.ts';

const DIRECT_ICON_MAP: Record<string, string> = {
  world_apple: '/item-icons/apple.png',
  food_honey_apple: '/item-icons/food_honey_apple.png',
  food_frosted_donut: '/item-icons/food_frosted_donut.png',
  food_berry_smoothie: '/item-icons/food_berry_smoothie.png',
  food_starlight_cupcake: '/item-icons/food_starlight_cupcake.png',
  food_pancake_stack: '/item-icons/food_pancake_stack.png',
  food_ramen_bowl: '/item-icons/food_ramen_bowl.png',
  food_berry_pie: '/item-icons/food_berry_pie.png',
  food_croissant: '/item-icons/croissant.png',
  food_crafted_apple_tart: '/item-icons/crafted_apple_tart.png',
  food_crafted_forest_cocoa: '/item-icons/crafted_forest_cocoa.png',
  food_crafted_starlight_elixir: '/item-icons/crafted_starlight_elixir.png',
  item_berry_tart: '/item-icons/crafted_apple_tart.png',
  // Interactive 3D Room Toys (exact rendered 3D thumbnails)
  toy_plush_teddy: '/item-icons/toy_plush_teddy.png',
  toy_bouncy_ball: '/item-icons/toy_bouncy_ball.png',
  toy_bubble_wand: '/item-icons/toy_bubble_wand.png',
  toy_wooden_drum: '/item-icons/toy_wooden_drum.png',
  // Home Furniture (exact rendered 3D thumbnails)
  item_royal_bed: '/item-icons/furn_royal_bed.png',
  item_starlight_rug: '/item-icons/furn_starlight_rug.png',
  item_velvet_armchair: '/item-icons/velvet_armchair.png',
  item_cozy_armchair: '/item-icons/furn_cozy_armchair.png',
  item_moonstone_lamp: '/item-icons/moonstone_lamp.png',
  item_warm_lamp: '/item-icons/furn_warm_lamp.png',
  item_woven_rug: '/item-icons/furn_woven_rug.png',
  item_potted_fern: '/item-icons/furn_potted_fern.png',
  item_floor_cushion: '/item-icons/furn_floor_cushion.png',
  item_wall_clock: '/item-icons/furn_wall_clock.png',
  item_bookshelf: '/item-icons/furn_bookshelf.png',
  item_wardrobe: '/item-icons/furn_wardrobe.png',
  item_trophy_shelf: '/item-icons/furn_trophy_shelf.png',
  item_dining_table: '/item-icons/furn_dining_table.png',
  item_display_pedestal: '/item-icons/furn_display_pedestal.png',
  world_backpack: '/item-icons/backpack.png',
  item_trail_pack: '/item-icons/backpack.png',
  world_bell: '/item-icons/bell.png',
  world_book: '/item-icons/book.png',
  world_camera: '/item-icons/camera.png',
  world_compass: '/item-icons/compass.png',
  world_croissant: '/item-icons/croissant.png',
  world_diamond: '/item-icons/diamond.png',
  item_amethyst_geode: '/item-icons/diamond.png',
  item_sky_rune_shard: '/item-icons/diamond.png',
  world_fountain_pen: '/item-icons/fountain_pen.png',
  world_gift_box: '/item-icons/gift_box.png',
  world_gold_coin: '/item-icons/gold_coin.png',
  currency_star_coin: '/item-icons/gold_coin.png',
  world_gold_key: '/item-icons/gold_key.png',
  world_headphones: '/item-icons/headphones.png',
  world_lantern: '/item-icons/lantern.png',
  world_mini_crown: '/item-icons/mini_crown.png',
  world_mug: '/item-icons/mug.png',
  world_paintbrush: '/item-icons/paintbrush.png',
  world_potion: '/item-icons/potion.png',
  item_crafted_starlight_elixir: '/item-icons/crafted_starlight_elixir.png',
  item_crafted_apple_tart: '/item-icons/crafted_apple_tart.png',
  item_crafted_forest_cocoa: '/item-icons/crafted_forest_cocoa.png',
  item_crafted_memory_charm: '/item-icons/crafted_friendship_charm.png',
  world_ruby_ring: '/item-icons/ruby_ring.png',
  world_scroll: '/item-icons/scroll.png',
  item_star_chart: '/item-icons/scroll.png',
  world_seashell: '/item-icons/seashell.png',
  world_sunglasses: '/item-icons/sunglasses.png',
  world_telescope: '/item-icons/telescope.png',
  world_pocket_watch: '/item-icons/wristwatch.png',
  world_wristwatch: '/item-icons/wristwatch.png',
  item_partner_logo_box: '/item-icons/partner_logo_box.png',
  item_partner_logo_pinecone: '/item-icons/partner_logo_pinecone.png',
  item_partner_logo_deepgram: '/item-icons/partner_logo_deepgram.png',
  item_partner_logo_flyio: '/item-icons/partner_logo_flyio.png',
  item_partner_logo_workos: '/item-icons/partner_logo_workos.png',
  item_keep_box_parcel: '/item-icons/keep_box_parcel.png',
  item_keep_pinecone_acorn: '/item-icons/keep_pinecone_acorn.png',
  item_keep_deepgram_mic: '/item-icons/keep_deepgram_mic.png',
  item_keep_flyio_balloon: '/item-icons/keep_flyio_balloon.png',
  item_keep_workos_compass: '/item-icons/keep_workos_compass.png',
  fest_winter_snow_globe: '/item-icons/fest_winter_snow_globe.png',
  fest_gingerbread_cookie: '/item-icons/fest_gingerbread_cookie.png',
  fest_peppermint_cocoa: '/item-icons/fest_peppermint_cocoa.png',
  fest_2027_star_lantern: '/item-icons/fest_2027_star_lantern.png',
  fest_golden_mochi: '/item-icons/fest_golden_mochi.png',
};

export function getItemThumbnailUrl(itemDefinitionId: string): string | undefined {
  if (!itemDefinitionId) return undefined;
  if (DIRECT_ICON_MAP[itemDefinitionId]) return DIRECT_ICON_MAP[itemDefinitionId];

  const found = MASTER_COLLECTION.find(
    (m) => m.id === itemDefinitionId || m.inventoryIds.includes(itemDefinitionId),
  );
  if (found?.iconUrl) return found.iconUrl;

  const stripped = itemDefinitionId.replace(/^world_/, '');
  if (DIRECT_ICON_MAP[`world_${stripped}`]) return DIRECT_ICON_MAP[`world_${stripped}`];

  return '/item-icons/gift_box.png';
}

export function getKitThumbnailUrl(kitId: string): string | undefined {
  if (!kitId) return '/kit-icons/explorer_pack.png';
  const kit = getAdventureKitLoadout(kitId);
  if (kit?.container?.iconUrl) return kit.container.iconUrl;
  return '/kit-icons/explorer_pack.png';
}
