import { MASTER_COLLECTION } from '../../features/closet/CollectionEncyclopedia.tsx';
import { getAdventureKitLoadout } from '../../features/stage/models.constants.ts';

const DIRECT_ICON_MAP: Record<string, string> = {
  world_apple: '/item-icons/apple.png',
  food_honey_apple: '/item-icons/apple.png',
  world_backpack: '/item-icons/backpack.png',
  item_trail_pack: '/item-icons/backpack.png',
  world_bell: '/item-icons/bell.png',
  world_book: '/item-icons/book.png',
  world_camera: '/item-icons/camera.png',
  world_compass: '/item-icons/compass.png',
  world_croissant: '/item-icons/croissant.png',
  food_croissant: '/item-icons/croissant.png',
  food_berry_pie: '/item-icons/crafted_apple_tart.png',
  food_pancake_stack: '/item-icons/crafted_apple_tart.png',
  food_ramen_bowl: '/item-icons/mug.png',
  food_frosted_donut: '/item-icons/croissant.png',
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
  item_moonstone_lamp: '/item-icons/moonstone_lamp.png',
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
  item_velvet_armchair: '/item-icons/velvet_armchair.png',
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
