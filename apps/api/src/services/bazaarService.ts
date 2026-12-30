import {
  computeQuickSellPrice,
  formatPetHandle,
  ITEM_CATALOGUE,
  SHOP_CATALOGUE,
} from '@piku/shared';
import { generateId, type DbClient } from '@piku/db';
import { recordCoinLedgerEntry } from './economyService.js';

export interface BazaarListingView {
  id: string;
  sellerCompanionId: string;
  sellerCompanionName: string;
  sellerPetHandle: string;
  sellerOwnerName: string;
  itemDefinitionId: string;
  itemName: string;
  category: string;
  rarity: string;
  quantity: number;
  priceCoins: number;
  retailPriceCoins: number | null;
  discountPct: number | null;
  note: string | null;
  isOwnListing: boolean;
  createdAt: string;
}

export function getBazaarPriceBounds(itemDefinitionId: string): {
  minPrice: number;
  maxPrice: number;
  suggestedPrice: number;
  retailPrice: number | null;
} {
  const shop = SHOP_CATALOGUE.find((s) => s.itemDefinitionId === itemDefinitionId);
  if (shop) {
    // Second-hand shop items are always priced below retail so buying from players is a genuine bargain!
    const maxPrice = Math.max(3, Math.floor(shop.priceCoins * 0.85));
    const suggestedPrice = Math.max(2, Math.floor(shop.priceCoins * 0.65));
    return {
      minPrice: 2,
      maxPrice,
      suggestedPrice,
      retailPrice: shop.priceCoins,
    };
  }
  const quick = computeQuickSellPrice(itemDefinitionId);
  return {
    minPrice: 2,
    maxPrice: Math.max(20, quick * 3),
    suggestedPrice: Math.max(5, Math.round(quick * 1.25)),
    retailPrice: null,
  };
}

export async function listBazaarMarketplace(db: DbClient, viewerCompanionId: string) {
  const [listingsRes, invRes, plcRes] = await Promise.all([
    db.query<Record<string, unknown>>(
      `SELECT l.*,
              c.name AS seller_name,
              u.username AS seller_username,
              u.display_name AS seller_owner_name
       FROM marketplace_listings l
       JOIN companions c ON c.id = l.seller_companion_id
       JOIN users u ON u.id = l.seller_user_id
       WHERE l.status = 'OPEN'
       ORDER BY l.created_at DESC
       LIMIT 60`,
    ),
    db.query<{ instance_id: string; item_definition_id: string; quantity: number; equipped_slot: string | null }>(
      'SELECT instance_id, item_definition_id, quantity, equipped_slot FROM inventory_items WHERE companion_id = $1 AND quantity > 0 ORDER BY acquired_at DESC',
      [viewerCompanionId],
    ),
    db.query<{ item_definition_id: string }>(
      'SELECT item_definition_id FROM home_placements WHERE companion_id = $1',
      [viewerCompanionId],
    ),
  ]);

  const placedSet = new Set(plcRes.rows.map((r) => String(r.item_definition_id)));
  const starCoins = Number(
    invRes.rows.find((i) => i.item_definition_id === 'currency_star_coin')?.quantity ?? 0,
  );

  const listings: BazaarListingView[] = listingsRes.rows.map((r) => {
    const defId = String(r.item_definition_id);
    const def = ITEM_CATALOGUE[defId];
    const price = Number(r.price_coins);
    const retail = r.retail_price_coins != null ? Number(r.retail_price_coins) : null;
    const discountPct = retail && retail > price ? Math.round(((retail - price) / retail) * 100) : null;
    const sellerName = String(r.seller_name ?? 'Companion');
    const sellerUsername = r.seller_username ? String(r.seller_username) : '';
    return {
      id: String(r.id),
      sellerCompanionId: String(r.seller_companion_id),
      sellerCompanionName: sellerName,
      sellerPetHandle: sellerUsername ? `@${sellerUsername}` : sellerName,
      sellerOwnerName: String(r.seller_owner_name ?? 'Owner'),
      itemDefinitionId: defId,
      itemName: def?.name ?? defId.replace(/^world_/, '').replace(/_/g, ' '),
      category: def?.category ?? 'collectible',
      rarity: def?.rarity ?? 'uncommon',
      quantity: Number(r.quantity),
      priceCoins: price,
      retailPriceCoins: retail,
      discountPct,
      note: r.note ? String(r.note) : null,
      isOwnListing: String(r.seller_companion_id) === viewerCompanionId,
      createdAt: new Date(String(r.created_at)).toISOString(),
    };
  });

  const listableItems = invRes.rows
    .filter((row) => {
      const id = String(row.item_definition_id);
      if (id === 'currency_star_coin' || id === 'item_wall_clock') return false;
      if (row.equipped_slot) return false;
      const def = ITEM_CATALOGUE[id];
      if (!def) return false;
      if (def.category === 'clothing' || def.category === 'accessory') return false;
      const avail = placedSet.has(id) ? Math.max(0, Number(row.quantity) - 1) : Number(row.quantity);
      return avail > 0;
    })
    .map((row) => {
      const id = String(row.item_definition_id);
      const def = ITEM_CATALOGUE[id];
      const bounds = getBazaarPriceBounds(id);
      const avail = placedSet.has(id) ? Math.max(0, Number(row.quantity) - 1) : Number(row.quantity);
      return {
        itemDefinitionId: id,
        name: def?.name ?? id,
        category: def?.category ?? 'collectible',
        rarity: def?.rarity ?? 'common',
        availableQty: avail,
        ...bounds,
      };
    });

  return { listings, listableItems, starCoins };
}

export async function createBazaarListing(
  db: DbClient,
  params: {
    sellerUserId: string;
    sellerCompanionId: string;
    itemDefinitionId: string;
    quantity?: number;
    priceCoins: number;
    note?: string;
  },
): Promise<{ ok: true; listingId: string; itemName: string; priceCoins: number }> {
  const defId = String(params.itemDefinitionId ?? '').trim();
  const def = ITEM_CATALOGUE[defId];
  if (!def || defId === 'currency_star_coin' || defId === 'item_wall_clock') {
    throw new Error('INVALID_LISTING_ITEM: That item cannot be listed on the Player Bazaar.');
  }
  const qty = Math.max(1, Math.min(20, Math.floor(Number(params.quantity) || 1)));
  const bounds = getBazaarPriceBounds(defId);
  const priceCoins = Math.round(Number(params.priceCoins));
  if (!Number.isFinite(priceCoins) || priceCoins < bounds.minPrice || priceCoins > bounds.maxPrice * qty) {
    throw new Error(
      `INVALID_PRICE: Choose a fair bargain price between ${bounds.minPrice} and ${bounds.maxPrice * qty} Star Coins.`,
    );
  }

  const listingId = generateId('bzr');
  const note = params.note?.trim().slice(0, 120) || null;
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    const [invRes, plcRes] = await Promise.all([
      tx.query<{ instance_id: string; quantity: number; equipped_slot: string | null }>(
        'SELECT instance_id, quantity, equipped_slot FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
        [params.sellerCompanionId, defId],
      ),
      tx.query<{ id: string }>(
        'SELECT id FROM home_placements WHERE companion_id = $1 AND item_definition_id = $2',
        [params.sellerCompanionId, defId],
      ),
    ]);
    if (invRes.rows.length === 0) {
      throw new Error('ITEM_NOT_OWNED: You do not own this item.');
    }
    if (invRes.rows[0].equipped_slot) {
      throw new Error('ITEM_EQUIPPED: Unequip this item before listing it.');
    }
    const owned = Number(invRes.rows[0].quantity);
    const isPlaced = plcRes.rows.length > 0;
    const avail = isPlaced ? Math.max(0, owned - 1) : owned;
    if (avail < qty) {
      throw new Error(
        isPlaced
          ? 'ITEM_PLACED: Store this furniture away from your room before listing it on the Bazaar.'
          : 'INSUFFICIENT_QUANTITY: Not enough spare copies to list.',
      );
    }

    const remaining = owned - qty;
    if (remaining <= 0) {
      await tx.query('DELETE FROM inventory_items WHERE instance_id = $1', [invRes.rows[0].instance_id]);
    } else {
      await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
        remaining,
        now,
        invRes.rows[0].instance_id,
      ]);
    }

    await tx.query(
      `INSERT INTO marketplace_listings
        (id, seller_companion_id, seller_user_id, item_definition_id, quantity, price_coins, retail_price_coins, note, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'OPEN', $9)`,
      [
        listingId,
        params.sellerCompanionId,
        params.sellerUserId,
        defId,
        qty,
        priceCoins,
        bounds.retailPrice ? bounds.retailPrice * qty : null,
        note,
        now,
      ],
    );
  });

  return { ok: true, listingId, itemName: def.name, priceCoins };
}

export async function buyBazaarListing(
  db: DbClient,
  params: {
    buyerUserId: string;
    buyerCompanionId: string;
    listingId: string;
  },
): Promise<{ ok: true; itemName: string; priceCoins: number; remainingCoins: number; sellerName: string }> {
  const now = new Date().toISOString();
  let itemName = '';
  let priceCoins = 0;
  let remainingCoins = 0;
  let sellerName = 'Neighbor';

  await db.transaction(async (tx) => {
    const listRes = await tx.query<Record<string, unknown>>(
      `SELECT l.*, c.name AS seller_name
       FROM marketplace_listings l
       JOIN companions c ON c.id = l.seller_companion_id
       WHERE l.id = $1 AND l.status = 'OPEN'`,
      [params.listingId],
    );
    if (listRes.rows.length === 0) {
      throw new Error('LISTING_UNAVAILABLE: That listing was already sold or cancelled.');
    }
    const listing = listRes.rows[0];
    const sellerCompId = String(listing.seller_companion_id);
    const sellerUserId = String(listing.seller_user_id);
    if (sellerCompId === params.buyerCompanionId) {
      throw new Error('CANNOT_BUY_OWN: You cannot buy your own listing. Cancel it to take it back.');
    }

    const defId = String(listing.item_definition_id);
    const qty = Number(listing.quantity);
    priceCoins = Number(listing.price_coins);
    sellerName = String(listing.seller_name ?? 'Neighbor');
    const def = ITEM_CATALOGUE[defId];
    itemName = def?.name ?? defId;

    // Atomically lock listing as SOLD
    const claimRes = await tx.query(
      `UPDATE marketplace_listings
       SET status = 'SOLD', buyer_companion_id = $1, sold_at = $2
       WHERE id = $3 AND status = 'OPEN'
       RETURNING id`,
      [params.buyerCompanionId, now, params.listingId],
    );
    if (claimRes.rows.length === 0) {
      throw new Error('LISTING_UNAVAILABLE: Someone else just bought that item!');
    }

    // Deduct Star Coins from buyer
    const buyerCoins = await tx.query<{ instance_id: string; quantity: number }>(
      `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
      [params.buyerCompanionId],
    );
    const have = Number(buyerCoins.rows[0]?.quantity ?? 0);
    if (have < priceCoins) {
      throw new Error(`INSUFFICIENT_COINS: You have ${have} Star Coins, but need ${priceCoins}.`);
    }
    remainingCoins = have - priceCoins;
    await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
      remainingCoins,
      now,
      buyerCoins.rows[0].instance_id,
    ]);
    await recordCoinLedgerEntry(
      tx,
      params.buyerCompanionId,
      -priceCoins,
      remainingCoins,
      'bazaar_buy',
      `Bought ${qty}x ${itemName} from ${sellerName} at Player Bazaar`,
    );

    // Credit Star Coins to seller
    const sellerCoins = await tx.query<{ instance_id: string; quantity: number }>(
      `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
      [sellerCompId],
    );
    let nextSellerBal = priceCoins;
    if (sellerCoins.rows.length > 0) {
      nextSellerBal = Number(sellerCoins.rows[0].quantity) + priceCoins;
      await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
        nextSellerBal,
        now,
        sellerCoins.rows[0].instance_id,
      ]);
    } else {
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
         VALUES ($1, $2, 'currency_star_coin', $3, 'bazaar_sale', $4)`,
        [generateId('inv'), sellerCompId, priceCoins, now],
      );
    }
    await recordCoinLedgerEntry(
      tx,
      sellerCompId,
      priceCoins,
      nextSellerBal,
      'bazaar_sell',
      `Sold ${qty}x ${itemName} on Player Bazaar`,
    );

    // Deliver item to buyer's real inventory
    const buyerItem = await tx.query<{ instance_id: string; quantity: number }>(
      'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
      [params.buyerCompanionId, defId],
    );
    if (buyerItem.rows.length > 0) {
      await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
        Number(buyerItem.rows[0].quantity) + qty,
        now,
        buyerItem.rows[0].instance_id,
      ]);
    } else {
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
         VALUES ($1, $2, $3, $4, 'bazaar_buy', $5)`,
        [generateId('inv'), params.buyerCompanionId, defId, qty, now],
      );
    }

    // Notify seller so they see the sale when they log in!
    const buyerCompRes = await tx.query<{ name: string }>('SELECT name FROM companions WHERE id = $1', [
      params.buyerCompanionId,
    ]);
    const buyerName = buyerCompRes.rows[0]?.name ?? 'A fellow owner';
    await tx.query(
      `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
       VALUES ($1, $2, $3, 'social_encounter', $4, $5, NOW())`,
      [
        generateId('notif'),
        sellerUserId,
        sellerCompId,
        `Bazaar Sale: +${priceCoins} Star Coins!`,
        `${buyerName} bought your ${itemName} for ${priceCoins} Star Coins!`,
      ],
    );
  });

  return { ok: true, itemName, priceCoins, remainingCoins, sellerName };
}

export async function cancelBazaarListing(
  db: DbClient,
  sellerCompanionId: string,
  listingId: string,
): Promise<{ ok: true; returnedItemId: string; returnedQty: number }> {
  const now = new Date().toISOString();
  let returnedItemId = '';
  let returnedQty = 0;

  await db.transaction(async (tx) => {
    const res = await tx.query<Record<string, unknown>>(
      `UPDATE marketplace_listings
       SET status = 'CANCELLED'
       WHERE id = $1 AND seller_companion_id = $2 AND status = 'OPEN'
       RETURNING item_definition_id, quantity`,
      [listingId, sellerCompanionId],
    );
    if (res.rows.length === 0) {
      throw new Error('LISTING_NOT_CANCELLABLE: Listing not found or already sold.');
    }
    returnedItemId = String(res.rows[0].item_definition_id);
    returnedQty = Number(res.rows[0].quantity);

    const existing = await tx.query<{ instance_id: string; quantity: number }>(
      'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
      [sellerCompanionId, returnedItemId],
    );
    if (existing.rows.length > 0) {
      await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
        Number(existing.rows[0].quantity) + returnedQty,
        now,
        existing.rows[0].instance_id,
      ]);
    } else {
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
         VALUES ($1, $2, $3, $4, 'bazaar_cancel', $5)`,
        [generateId('inv'), sellerCompanionId, returnedItemId, returnedQty, now],
      );
    }
  });

  return { ok: true, returnedItemId, returnedQty };
}
