import {
  EquipItemSchema,
  HomePlacementSchema,
  ITEM_CATALOGUE,
  KIT_CATALOGUE,
  SHOP_CATALOGUE,
  type EquipmentSlot,
} from '@piku/shared';
import { generateId } from '@piku/db';
import { getCompanionSnapshot } from '../services/companion.service.js';
import { recordCoinLedgerEntry } from '../services/economy.service.js';
import {
  buyBazaarListing,
  cancelBazaarListing,
  createBazaarListing,
  listBazaarMarketplace,
} from '../services/bazaar.service.js';
import type { PikuApp, RouteDeps } from './context.js';

const SLOT_BY_FURNITURE_ID: Record<string, string> = {
  item_royal_bed: 'slot_bed',
  item_starlight_rug: 'slot_rug',
  item_woven_rug: 'slot_rug',
  item_velvet_armchair: 'slot_armchair',
  item_cozy_armchair: 'slot_armchair',
  item_moonstone_lamp: 'slot_lamp',
  item_warm_lamp: 'slot_lamp',
  item_potted_fern: 'slot_plant',
  item_floor_cushion: 'slot_cushion',
  item_bookshelf: 'slot_bookshelf',
  item_wardrobe: 'slot_wardrobe',
  item_wall_clock: 'slot_clock',
  item_trophy_shelf: 'slot_trophy_shelf',
  item_display_pedestal: 'slot_pedestal',
  item_dining_table: 'slot_dining_table',
  toy_bouncy_ball: 'slot_ball',
  toy_plush_teddy: 'slot_teddy',
  toy_bubble_wand: 'slot_bubble_wand',
  toy_wooden_drum: 'slot_drum',
};

export function registerInventoryShopRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, requireAuth, getOwnedCompanionId } = deps;

  app.get('/api/inventory', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [
      compId,
    ]);
    return c.json({ items: res.rows, catalogue: ITEM_CATALOGUE });
  });

  app.post('/api/inventory/equip', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = EquipItemSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const [snap, itemRes] = await Promise.all([
      getCompanionSnapshot(db, compId),
      db.query<Record<string, unknown>>(
        'SELECT * FROM inventory_items WHERE instance_id = $1 AND companion_id = $2',
        [parsed.data.itemInstanceId, compId],
      ),
    ]);
    if (!snap || itemRes.rows.length === 0) {
      return c.json({ error: 'ITEM_NOT_OWNED', message: 'Item not found in companion inventory.' }, 404);
    }

    const itemDef = ITEM_CATALOGUE[String(itemRes.rows[0].item_definition_id)];
    if (!itemDef || !itemDef.slot) {
      return c.json({ error: 'NOT_EQUIPPABLE', message: 'This item cannot be equipped in a wearable slot.' }, 400);
    }
    if (!itemDef.compatibleRigs.includes(snap.profile.rigId)) {
      return c.json({ error: 'RIG_INCOMPATIBLE', message: 'Item is not compatible with companion rig.' }, 400);
    }

    const slot: EquipmentSlot = itemDef.slot;
    await db.transaction(async (tx) => {
      if (parsed.data.equip) {
        await tx.query('UPDATE inventory_items SET equipped_slot = NULL WHERE companion_id = $1 AND equipped_slot = $2', [
          compId,
          slot,
        ]);
        await tx.query('UPDATE inventory_items SET equipped_slot = $1 WHERE instance_id = $2', [
          slot,
          parsed.data.itemInstanceId,
        ]);
      } else {
        await tx.query('UPDATE inventory_items SET equipped_slot = NULL WHERE instance_id = $1', [
          parsed.data.itemInstanceId,
        ]);
      }
    });

    const updated = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1', [compId]);
    return c.json({ items: updated.rows });
  });

  app.get('/api/kits', requireAuth, (c) => c.json({ kits: Object.values(KIT_CATALOGUE) }));

  app.get('/api/shop', requireAuth, (c) => {
    const items = SHOP_CATALOGUE.map((entry) => ({
      ...entry,
      definition: ITEM_CATALOGUE[entry.itemDefinitionId],
    }));
    return c.json({ items });
  });

  app.post('/api/shop/buy', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { itemDefinitionId?: string };
    const itemId = String(body.itemDefinitionId ?? '').trim();
    const shopEntry = SHOP_CATALOGUE.find((s) => s.itemDefinitionId === itemId);
    const def = shopEntry ? ITEM_CATALOGUE[shopEntry.itemDefinitionId] : undefined;
    if (!shopEntry || !def) {
      return c.json({ error: 'ITEM_NOT_IN_SHOP', message: 'Item is not available in the Star Coin Shop.' }, 404);
    }

    const now = new Date().toISOString();
    let remainingCoins = 0;
    let purchasedInstanceId = '';
    let autoPlaced = false;

    try {
      await db.transaction(async (tx) => {
        const coinRes = await tx.query<{ instance_id: string; quantity: number }>(
          `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
          [compId],
        );
        const currentCoins = Number(coinRes.rows[0]?.quantity ?? 0);
        if (currentCoins < shopEntry.priceCoins) {
          throw new Error(`INSUFFICIENT_COINS:${currentCoins}:${shopEntry.priceCoins}`);
        }
        remainingCoins = currentCoins - shopEntry.priceCoins;
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
          remainingCoins,
          now,
          coinRes.rows[0].instance_id,
        ]);
        await recordCoinLedgerEntry(
          tx,
          compId,
          -shopEntry.priceCoins,
          remainingCoins,
          'shop_buy',
          `Bought ${def.name} from Star Coin Shop`,
        );

        const existing = await tx.query<{ instance_id: string; quantity: number }>(
          'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
          [compId, itemId],
        );
        if (existing.rows.length > 0) {
          purchasedInstanceId = existing.rows[0].instance_id;
          await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
            Number(existing.rows[0].quantity) + 1,
            now,
            existing.rows[0].instance_id,
          ]);
        } else {
          purchasedInstanceId = generateId('inv');
          await tx.query(
            `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
             VALUES ($1, $2, $3, 1, 'star_coin_shop', $4)`,
            [purchasedInstanceId, compId, itemId, now],
          );
        }

        const roomSlot = SLOT_BY_FURNITURE_ID[itemId];
        if (roomSlot && (def.category === 'furniture' || def.category === 'decoration' || def.category === 'toy')) {
          const alreadyPlaced = await tx.query(
            'SELECT id FROM home_placements WHERE companion_id = $1 AND room_id = $2',
            [compId, roomSlot],
          );
          if (alreadyPlaced.rows.length === 0) {
            await tx.query(
              `INSERT INTO home_placements (id, companion_id, room_id, item_instance_id, item_definition_id, position_json, rotation_json, scale, asset_version, updated_at)
               VALUES ($1, $2, $3, $4, $5, '{"x":0,"y":0,"z":0}'::jsonb, '{"x":0,"y":0,"z":0}'::jsonb, 1, $6, NOW())
               ON CONFLICT (item_instance_id)
               DO UPDATE SET room_id = EXCLUDED.room_id, updated_at = NOW()`,
              [generateId('plc'), compId, roomSlot, purchasedInstanceId, def.id, def.assetVersion],
            );
            autoPlaced = true;
          }
        }

        const evtId = generateId('evt');
        const summary = `Picked up a ${def.name} from the Star Coin Shop for ${shopEntry.priceCoins} Star Coins!`;
        await tx.query(
          `INSERT INTO companion_events
            (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
           VALUES ($1, $2, 'PLAYER_CARE', 'player', 'home', NULL, $3, $4::jsonb, 'happy', 0.45, $5, $5, $5)`,
          [evtId, compId, summary, JSON.stringify({ shopPurchase: itemId, priceCoins: shopEntry.priceCoins, autoPlaced }), now],
        );
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('INSUFFICIENT_COINS:')) {
        const [, have, need] = msg.split(':');
        return c.json(
          { error: 'INSUFFICIENT_COINS', message: `You have ${have} 🪙, but ${def.name} costs ${need} 🪙! Explore or play Arcade games to earn more.` },
          400,
        );
      }
      throw err;
    }

    const [updated, placementsRes] = await Promise.all([
      db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [compId]),
      db.query('SELECT * FROM home_placements WHERE companion_id = $1', [compId]),
    ]);
    return c.json(
      {
        ok: true,
        purchased: def.name,
        category: def.category,
        autoPlaced,
        remainingCoins,
        items: updated.rows,
        placements: placementsRes.rows,
      },
      201,
    );
  });

  app.post('/api/companion/eat-item', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { itemDefinitionId?: string };
    const itemId = String(body.itemDefinitionId ?? '').trim();
    const def = ITEM_CATALOGUE[itemId];
    if (!def || def.category !== 'consumable') {
      return c.json({ error: 'NOT_EDIBLE', message: 'This item cannot be eaten.' }, 400);
    }

    const invRes = await db.query<{ instance_id: string; quantity: number }>(
      'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
      [compId, itemId],
    );
    if (invRes.rows.length === 0 || Number(invRes.rows[0].quantity) <= 0) {
      return c.json({ error: 'NOT_OWNED', message: `You don't have any ${def.name} left in your pantry!` }, 400);
    }

    const snap = await getCompanionSnapshot(db, compId);
    if (!snap) return c.json({ error: 'NO_COMPANION' }, 404);
    const boost = def.needBoost ?? { hunger: 32, comfort: 14, energy: 8 };
    const clampNeed = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
    const nextNeeds = {
      hunger: clampNeed(snap.needs.hunger + (boost.hunger ?? 0)),
      energy: clampNeed(snap.needs.energy + (boost.energy ?? 0)),
      comfort: clampNeed(snap.needs.comfort + (boost.comfort ?? 0)),
      stimulation: clampNeed(snap.needs.stimulation + (boost.stimulation ?? 0)),
    };
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      const nextQty = Number(invRes.rows[0].quantity) - 1;
      if (nextQty <= 0) {
        await tx.query('DELETE FROM inventory_items WHERE instance_id = $1', [invRes.rows[0].instance_id]);
      } else {
        await tx.query('UPDATE inventory_items SET quantity = $1 WHERE instance_id = $2', [
          nextQty,
          invRes.rows[0].instance_id,
        ]);
      }
      await tx.query(
        `UPDATE companion_state_snapshots
         SET needs_json = $1::jsonb, owner_bond = LEAST(100, owner_bond + 2.5), updated_at = NOW()
         WHERE companion_id = $2`,
        [JSON.stringify(nextNeeds), compId],
      );
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'PLAYER_CARE', 'player', 'home', 'eat_snack', $3, $4::jsonb, 'happy', 0.55, $5, $5, $5)`,
        [generateId('evt'), compId, `Ate a delicious ${def.name} at home!`, JSON.stringify({ eatenItem: itemId }), now],
      );
    });

    const [updatedInv, freshSnap] = await Promise.all([
      db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [compId]),
      getCompanionSnapshot(db, compId),
    ]);
    return c.json({ ok: true, eaten: def.name, items: updatedInv.rows, companion: freshSnap });
  });

  app.post('/api/home/swap-slot', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { slotId?: string; itemDefinitionId?: string | null };
    const slotId = String(body.slotId ?? '').trim();
    if (!slotId.startsWith('slot_')) {
      return c.json({ error: 'INVALID_SLOT' }, 400);
    }

    const itemDefId = body.itemDefinitionId ? String(body.itemDefinitionId).trim() : null;
    await db.transaction(async (tx) => {
      await tx.query('DELETE FROM home_placements WHERE companion_id = $1 AND room_id = $2', [compId, slotId]);
      if (itemDefId && itemDefId !== 'base' && itemDefId !== 'none') {
        const inv = await tx.query<{ instance_id: string }>(
          'SELECT instance_id FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
          [compId, itemDefId],
        );
        if (inv.rows.length === 0) throw new Error('ITEM_NOT_OWNED');
        const def = ITEM_CATALOGUE[itemDefId];
        await tx.query(
          `INSERT INTO home_placements (id, companion_id, room_id, item_instance_id, item_definition_id, position_json, rotation_json, scale, asset_version, updated_at)
           VALUES ($1, $2, $3, $4, $5, '{"x":0,"y":0,"z":0}'::jsonb, '{"x":0,"y":0,"z":0}'::jsonb, 1, $6, NOW())
           ON CONFLICT (item_instance_id)
           DO UPDATE SET room_id = EXCLUDED.room_id, updated_at = NOW()`,
          [generateId('plc'), compId, slotId, inv.rows[0].instance_id, itemDefId, def?.assetVersion ?? '1.0.0'],
        );
      }
    });
    const placementsRes = await db.query('SELECT * FROM home_placements WHERE companion_id = $1', [compId]);
    return c.json({ ok: true, placements: placementsRes.rows });
  });

  app.get('/api/home/placements', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query('SELECT * FROM home_placements WHERE companion_id = $1', [compId]);
    return c.json({ placements: res.rows });
  });

  app.post('/api/home/placements', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = HomePlacementSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const invRes = await db.query<Record<string, unknown>>(
      'SELECT * FROM inventory_items WHERE instance_id = $1 AND companion_id = $2',
      [parsed.data.itemInstanceId, compId],
    );
    if (invRes.rows.length === 0) return c.json({ error: 'ITEM_NOT_OWNED' }, 404);
    const def = ITEM_CATALOGUE[String(invRes.rows[0].item_definition_id)];
    if (!def || (def.category !== 'furniture' && def.category !== 'decoration')) {
      return c.json({ error: 'NOT_PLACEABLE', message: 'Only furniture and decorations can be placed in home.' }, 400);
    }

    const id = generateId('plc');
    await db.query(
      `INSERT INTO home_placements (id, companion_id, room_id, item_instance_id, item_definition_id, position_json, rotation_json, scale, asset_version, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, NOW())
       ON CONFLICT (item_instance_id)
       DO UPDATE SET position_json = EXCLUDED.position_json, rotation_json = EXCLUDED.rotation_json, scale = EXCLUDED.scale, updated_at = NOW()`,
      [
        id,
        compId,
        parsed.data.roomId,
        parsed.data.itemInstanceId,
        def.id,
        JSON.stringify(parsed.data.position),
        JSON.stringify(parsed.data.rotation),
        parsed.data.scale,
        def.assetVersion,
      ],
    );
    const placements = await db.query('SELECT * FROM home_placements WHERE companion_id = $1', [compId]);
    return c.json({ placements: placements.rows }, 201);
  });

  app.delete('/api/home/placements/:id', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    await db.query('DELETE FROM home_placements WHERE id = $1 AND companion_id = $2', [c.req.param('id'), compId]);
    return c.json({ ok: true });
  });

  // ==================== PHASE 2: PLAYER-TO-PLAYER BAZAAR (ATOMIC ESCROW) ====================
  app.get('/api/bazaar', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const data = await listBazaarMarketplace(db, compId);
    return c.json(data);
  });

  app.post('/api/bazaar/listings', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      itemDefinitionId?: string;
      quantity?: number;
      priceCoins?: number;
      note?: string;
    };
    try {
      const res = await createBazaarListing(db, {
        sellerUserId: c.get('userId'),
        sellerCompanionId: compId,
        itemDefinitionId: String(body.itemDefinitionId ?? ''),
        quantity: body.quantity,
        priceCoins: Number(body.priceCoins ?? 0),
        note: body.note,
      });
      return c.json(res, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Listing failed';
      return c.json({ error: msg.split(':')[0], message: msg.replace(/^[A-Z_]+:\s*/, '') }, 400);
    }
  });

  app.post('/api/bazaar/listings/:id/buy', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    try {
      const res = await buyBazaarListing(db, {
        buyerUserId: c.get('userId'),
        buyerCompanionId: compId,
        listingId: c.req.param('id'),
      });
      return c.json(res, 200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Purchase failed';
      return c.json({ error: msg.split(':')[0], message: msg.replace(/^[A-Z_]+:\s*/, '') }, 400);
    }
  });

  app.post('/api/bazaar/listings/:id/cancel', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    try {
      const res = await cancelBazaarListing(db, compId, c.req.param('id'));
      return c.json(res, 200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cancel failed';
      return c.json({ error: msg.split(':')[0], message: msg.replace(/^[A-Z_]+:\s*/, '') }, 400);
    }
  });
}
