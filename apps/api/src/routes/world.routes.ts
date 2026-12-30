import {
  ACTIVITIES,
  ASSET_MANIFEST,
  DESTINATIONS,
  getSpeciesPerk,
  ITEM_CATALOGUE,
  KIT_CATALOGUE,
  StartAdventureSchema,
  type DestinationId,
} from '@piku/shared';
import { deriveWorldConditions } from '@piku/engine';
import { generateId } from '@piku/db';
import { loadBoxConfigFromEnv, sanitizeBoxFileName, uploadFileToBoxVault } from '@piku/sprite-runtime';
import { getCompanionSnapshot } from '../services/companion.service.js';
import {
  DAILY_ARCADE_COIN_CAP,
  getRemainingDailyCoinAllowance,
  recordCoinLedgerEntry,
} from '../services/economy.service.js';
import { advanceWishProgress, awardGrowthXpAndStreak } from '../services/expansion.service.js';
import { recordConnectorCalls } from '../services/memory-brain.service.js';
import {
  getOrGeneratePartnerVault,
  PARTNER_VAULT_META,
  solvePartnerVaultChallenge,
  type PartnerPlaceKey,
} from '../services/partner-vault.service.js';
import type { PikuApp, RouteDeps } from './context.js';

export function registerWorldRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, requireAuth, getOwnedCompanionId } = deps;

  app.get('/api/world/destinations', (c) =>
    c.json({ destinations: Object.values(DESTINATIONS), activities: Object.values(ACTIVITIES) }),
  );

  app.get('/api/world/conditions', (c) =>
    c.json({ conditions: deriveWorldConditions(new Date().toISOString()) }),
  );

  app.get('/api/world/assets', (c) => c.json({ manifest: ASSET_MANIFEST }));

  app.post('/api/world/collect', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      itemId?: string;
      itemName?: string;
      destinationId?: string;
      emoji?: string;
    };
    const rawItemId = String(body.itemId ?? '').replace(/[^a-z0-9_]/gi, '').toLowerCase();
    if (!rawItemId) return c.json({ error: 'VALIDATION_ERROR', message: 'itemId is required.' }, 400);

    const defId = ITEM_CATALOGUE[`world_${rawItemId}`] ? `world_${rawItemId}` : rawItemId;
    const itemDef = ITEM_CATALOGUE[defId];
    const itemName = String(body.itemName ?? itemDef?.name ?? rawItemId);
    const destId = (DESTINATIONS[body.destinationId as DestinationId]?.id ?? 'park') as DestinationId;
    const destName = DESTINATIONS[destId]?.name ?? destId;
    const now = new Date().toISOString();
    const evtId = generateId('evt');
    const memId = generateId('mem');
    const isRareFind =
      itemDef?.rarity === 'rare' ||
      rawItemId.startsWith('partner_logo_') ||
      ['diamond', 'mini_crown', 'ruby_ring', 'gold_key', 'pocket_watch', 'camera'].includes(rawItemId);
    const snapForPerk = await getCompanionSnapshot(db, compId);
    const speciesPerk = getSpeciesPerk(snapForPerk?.profile.speciesId);
    const baseCoins = isRareFind ? 25 : 10;
    const bonusCoins = Math.round(baseCoins * (1 + speciesPerk.coinBonusPct / 100));

    let totalCoins = bonusCoins;
    let itemQty = 1;

    await db.transaction(async (tx) => {
      const exItem = await tx.query<{ instance_id: string; quantity: number }>(
        'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
        [compId, defId],
      );
      if (exItem.rows.length > 0) {
        itemQty = Number(exItem.rows[0].quantity) + 1;
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
          itemQty,
          now,
          exItem.rows[0].instance_id,
        ]);
      } else {
        await tx.query(
          `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
           VALUES ($1, $2, $3, 1, 'open_world_find', $4)`,
          [generateId('inv'), compId, defId, now],
        );
      }

      const exCoins = await tx.query<{ instance_id: string; quantity: number }>(
        `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
        [compId],
      );
      if (exCoins.rows.length > 0) {
        totalCoins = Number(exCoins.rows[0].quantity) + bonusCoins;
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
          totalCoins,
          now,
          exCoins.rows[0].instance_id,
        ]);
      } else {
        await tx.query(
          `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
           VALUES ($1, $2, 'currency_star_coin', $3, 'open_world_find', $4)`,
          [generateId('inv'), compId, bonusCoins, now],
        );
      }
      await recordCoinLedgerEntry(
        tx,
        compId,
        bonusCoins,
        totalCoins,
        isRareFind ? 'rare_find' : 'world_find',
        `Discovered ${itemName} in ${destName}`,
      );

      const summary = `I explored ${destName} and discovered a ${itemName}!`;
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'WORLD_ITEM_COLLECTED', 'companion', $3, NULL, $4, $5::jsonb, 'excited', 0.72, $6, $6, $6)`,
        [
          evtId,
          compId,
          destId,
          summary,
          JSON.stringify({ itemId: rawItemId, itemDefinitionId: defId, itemName, destinationId: destId, bonusCoins }),
          now,
        ],
      );

      await tx.query(
        `INSERT INTO companion_memories
          (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
         VALUES ($1, $2, 'world', $3::jsonb, $4, '[]'::jsonb, $5, $6, 'excited', 0.74, 0.95, $7::jsonb, 'owner_private', 'standard', $4)`,
        [
          memId,
          compId,
          JSON.stringify([evtId]),
          now,
          destId,
          summary,
          JSON.stringify([destId, rawItemId, 'discovery', 'treasure', itemName.toLowerCase()]),
        ],
      );

      await tx.query(
        `UPDATE companion_state_snapshots
         SET owner_bond = LEAST(100, owner_bond + 1), current_destination = $1, updated_at = NOW()
         WHERE companion_id = $2`,
        [destId, compId],
      );
    });

    await advanceWishProgress(db, compId, 'explore', 1);
    await awardGrowthXpAndStreak(db, compId, isRareFind ? 25 : 15, true, 'explore');

    const invRes = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [
      compId,
    ]);
    return c.json(
      { ok: true, itemDefinitionId: defId, quantity: itemQty, earnedCoins: bonusCoins, totalCoins, items: invRes.rows },
      201,
    );
  });

  app.post('/api/world/activity', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      destinationId?: string;
      activityTitle?: string;
      summary?: string;
      emoji?: string;
      coins?: number;
      weather?: string;
    };
    const title = String(body.activityTitle ?? 'Open World Activity').slice(0, 100);
    const rawSummary = String(body.summary ?? `I had fun with ${title}!`).slice(0, 260);
    const destId = (DESTINATIONS[body.destinationId as DestinationId]?.id ?? 'arcade') as DestinationId;
    const destName = DESTINATIONS[destId]?.name ?? destId;
    const rawCoins = Math.max(0, Math.min(100, Math.round(Number(body.coins ?? 15))));
    const rawWeather = typeof body.weather === 'string' ? body.weather.trim().toLowerCase().slice(0, 24) : '';
    const weather = ['sunny', 'rain', 'rainy', 'snow', 'autumn', 'breezy', 'cloudy', 'starry'].includes(rawWeather)
      ? rawWeather
      : undefined;

    // Anti-farming cooldown: each world landmark/activity can only pay Star Coins once every 10 minutes
    const COOLDOWN_MS = 10 * 60_000;
    const recentRewardRes = await db.query<{ occurred_at: string }>(
      `SELECT occurred_at
       FROM companion_events
       WHERE companion_id = $1
         AND type = 'WORLD_ACTIVITY_COMPLETED'
         AND destination_id = $2
         AND facts_json->>'activityTitle' = $3
         AND COALESCE((facts_json->>'earnedCoins')::int, 0) > 0
         AND occurred_at > NOW() - INTERVAL '10 minutes'
       ORDER BY occurred_at DESC
       LIMIT 1`,
      [compId, destId, title],
    );
    let cooldownActive = false;
    let cooldownRemainingSeconds = 0;
    if (recentRewardRes.rows.length > 0) {
      const lastMs = new Date(String(recentRewardRes.rows[0].occurred_at)).getTime();
      const remMs = COOLDOWN_MS - (Date.now() - lastMs);
      if (remMs > 0) {
        cooldownActive = true;
        cooldownRemainingSeconds = Math.ceil(remMs / 1000);
      }
    }

    const remainingArcadeAllowance = cooldownActive
      ? 0
      : await getRemainingDailyCoinAllowance(db, compId, 'arcade_game', DAILY_ARCADE_COIN_CAP);
    const earnedCoins = cooldownActive ? 0 : Math.min(rawCoins, remainingArcadeAllowance);
    const now = new Date().toISOString();
    const evtId = generateId('evt');
    const memId = generateId('mem');

    let totalCoins = 0;
    const curCoinRes = await db.query<{ quantity: number }>(
      `SELECT quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
      [compId],
    );
    totalCoins = Number(curCoinRes.rows[0]?.quantity ?? 0);

    await db.transaction(async (tx) => {
      if (earnedCoins > 0) {
        const exCoins = await tx.query<{ instance_id: string; quantity: number }>(
          `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
          [compId],
        );
        if (exCoins.rows.length > 0) {
          totalCoins = Number(exCoins.rows[0].quantity) + earnedCoins;
          await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
            totalCoins,
            now,
            exCoins.rows[0].instance_id,
          ]);
        } else {
          totalCoins = earnedCoins;
          await tx.query(
            `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
             VALUES ($1, $2, 'currency_star_coin', $3, 'world_activity', $4)`,
            [generateId('inv'), compId, earnedCoins, now],
          );
        }
        await recordCoinLedgerEntry(
          tx,
          compId,
          earnedCoins,
          totalCoins,
          'arcade_game',
          `Completed ${title} at ${destName}`,
        );
      }

      if (!cooldownActive) {
        const memSummary = `At ${destName}, I enjoyed ${title}: ${rawSummary}`;
        await tx.query(
          `INSERT INTO companion_events
            (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
           VALUES ($1, $2, 'WORLD_ACTIVITY_COMPLETED', 'companion', $3, NULL, $4, $5::jsonb, 'happy', 0.70, $6, $6, $6)`,
          [
            evtId,
            compId,
            destId,
            memSummary,
            JSON.stringify({
              activityTitle: title,
              summary: rawSummary,
              destinationId: destId,
              earnedCoins,
              ...(weather ? { weather } : {}),
            }),
            now,
          ],
        );

        await tx.query(
          `INSERT INTO companion_memories
            (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
           VALUES ($1, $2, 'world', $3::jsonb, $4, '[]'::jsonb, $5, $6, 'happy', 0.72, 0.95, $7::jsonb, 'owner_private', 'standard', $4)`,
          [
            memId,
            compId,
            JSON.stringify([evtId]),
            now,
            destId,
            memSummary,
            JSON.stringify([destId, 'activity', 'minigame', title.toLowerCase()]),
          ],
        );

        await tx.query(
          `UPDATE companion_state_snapshots
           SET owner_bond = LEAST(100, owner_bond + 1), current_destination = $1, updated_at = NOW()
           WHERE companion_id = $2`,
          [destId, compId],
        );
      }
    });

    if (!cooldownActive) {
      await advanceWishProgress(db, compId, 'explore', 1);
      await awardGrowthXpAndStreak(db, compId, 18, true, 'explore');
    }

    const invRes = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [
      compId,
    ]);
    return c.json(
      {
        ok: true,
        earnedCoins,
        totalCoins,
        cooldownActive,
        cooldownRemainingSeconds,
        dailyCapReached: !cooldownActive && rawCoins > 0 && earnedCoins === 0,
        items: invRes.rows,
      },
      201,
    );
  });

  app.get('/api/adventures', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query('SELECT * FROM adventures WHERE companion_id = $1 ORDER BY started_at DESC LIMIT 25', [
      compId,
    ]);
    return c.json({ adventures: res.rows });
  });

  app.post('/api/adventures', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = StartAdventureSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const { destinationId, kitId, objective, durationMinutes = 60 } = parsed.data;
    if (kitId) {
      const kit = KIT_CATALOGUE[kitId];
      if (!kit) return c.json({ error: 'INVALID_KIT', message: 'Unknown kit ID.' }, 400);
      if (!kit.eligibleDestinations.includes(destinationId)) {
        return c.json(
          { error: 'INCOMPATIBLE_KIT', message: `${kit.name} is not compatible with ${DESTINATIONS[destinationId].name}.` },
          400,
        );
      }
    }

    const activeCheck = await db.query(
      `SELECT id FROM adventures WHERE companion_id = $1 AND status IN ('PLANNED', 'PREPARING', 'IN_PROGRESS', 'RESOLVING')`,
      [compId],
    );
    if (activeCheck.rows.length > 0) {
      return c.json({ error: 'ADVENTURE_ACTIVE', message: 'An adventure is already in progress.' }, 409);
    }

    const advId = generateId('adv');
    const evtId = generateId('evt');
    const now = new Date();
    const endsAt = new Date(now.getTime() + durationMinutes * 60_000).toISOString();
    const snap = await getCompanionSnapshot(db, compId);

    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO adventures
          (id, companion_id, destination_id, initiated_by, status, objective, kit_id, started_at, ends_at)
         VALUES ($1, $2, $3, 'player', 'IN_PROGRESS', $4, $5, $6, $7)`,
        [advId, compId, destinationId, objective ?? null, kitId ?? null, now.toISOString(), endsAt],
      );
      await tx.query(
        `UPDATE companion_state_snapshots SET current_destination = $1, updated_at = NOW() WHERE companion_id = $2`,
        [destinationId, compId],
      );
      await tx.query(
        `UPDATE companion_presence SET destination_id = $1, updated_at = NOW() WHERE companion_id = $2`,
        [destinationId, compId],
      );
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'ADVENTURE_STARTED', 'player', $3, NULL, $4, $5::jsonb, 'excited', 0.65, $6, $6, $6)`,
        [
          evtId,
          compId,
          destinationId,
          `${snap?.profile.name ?? 'PIKU'} set off on an adventure to ${DESTINATIONS[destinationId].name}${kitId ? ` with the ${KIT_CATALOGUE[kitId].name}` : ''}.`,
          JSON.stringify({ adventureId: advId, destinationId, kitId: kitId ?? null, objective: objective ?? null }),
          now.toISOString(),
        ],
      );
    });

    const created = await db.query('SELECT * FROM adventures WHERE id = $1', [advId]);
    return c.json({ adventure: created.rows[0] }, 201);
  });

  app.post('/api/adventures/:id/cancel', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const advId = c.req.param('id');
    const res = await db.query(
      `UPDATE adventures SET status = 'CANCELLED', completed_at = NOW()
       WHERE id = $1 AND companion_id = $2 AND status IN ('PLANNED', 'PREPARING', 'IN_PROGRESS')
       RETURNING *`,
      [advId, compId],
    );
    if (res.rows.length === 0) return c.json({ error: 'NOT_FOUND_OR_NOT_CANCELLABLE' }, 404);
    await db.transaction(async (tx) => {
      await tx.query(
        `UPDATE companion_state_snapshots SET current_destination = 'home', updated_at = NOW() WHERE companion_id = $1`,
        [compId],
      );
      await tx.query(
        `UPDATE companion_presence SET destination_id = 'home', updated_at = NOW() WHERE companion_id = $1`,
        [compId],
      );
    });
    return c.json({ adventure: res.rows[0], destination: 'home' });
  });

  app.post('/api/companion/return-home', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    let cancelledCount = 0;
    await db.transaction(async (tx) => {
      const cancelled = await tx.query(
        `UPDATE adventures SET status = 'CANCELLED', completed_at = NOW()
         WHERE companion_id = $1 AND status IN ('PLANNED', 'PREPARING', 'IN_PROGRESS', 'RESOLVING')
         RETURNING id`,
        [compId],
      );
      cancelledCount = cancelled.rows.length;
      await tx.query(
        `UPDATE companion_state_snapshots SET current_destination = 'home', updated_at = NOW() WHERE companion_id = $1`,
        [compId],
      );
      await tx.query(
        `UPDATE companion_presence SET destination_id = 'home', updated_at = NOW() WHERE companion_id = $1`,
        [compId],
      );
    });
    return c.json({ ok: true, destination: 'home', cancelledAdventures: cancelledCount });
  });

  // Partner Landmark First-Visit Souvenir Award (idempotent: awards 3D keepsake trophy once + logs cozy visit memory)
  app.post('/api/world/partner-visit', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      placeId?: string;
      placeName?: string;
      keepsakeItemId?: string;
      destinationId?: string;
    };
    const placeId = String(body.placeId ?? '').replace(/[^a-z0-9_]/gi, '').slice(0, 64);
    const keepsakeId = String(body.keepsakeItemId ?? '').replace(/[^a-z0-9_]/gi, '').slice(0, 64);
    if (!placeId || !keepsakeId || !ITEM_CATALOGUE[keepsakeId]) {
      return c.json({ error: 'VALIDATION_ERROR', message: 'Valid placeId and keepsakeItemId are required.' }, 400);
    }
    const keepsakeDef = ITEM_CATALOGUE[keepsakeId];
    const placeName = String(body.placeName ?? 'Village Landmark').slice(0, 100);
    const destId = (DESTINATIONS[body.destinationId as DestinationId]?.id ?? 'park') as DestinationId;
    const destName = DESTINATIONS[destId]?.name ?? destId;
    const now = new Date().toISOString();

    const existing = await db.query<{ instance_id: string; quantity: number }>(
      'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
      [compId, keepsakeId],
    );
    if (existing.rows.length > 0 && Number(existing.rows[0].quantity) > 0) {
      return c.json({
        ok: true,
        firstVisit: false,
        awardedKeepsake: null,
        earnedCoins: 0,
      });
    }

    const bonusCoins = 15;
    const evtId = generateId('evt');
    const memId = generateId('mem');

    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
         VALUES ($1, $2, $3, 1, 'partner_landmark', $4)`,
        [generateId('inv'), compId, keepsakeId, now],
      );
      const exCoins = await tx.query<{ instance_id: string; quantity: number }>(
        `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
        [compId],
      );
      if (exCoins.rows.length > 0) {
        const nextBal = Number(exCoins.rows[0].quantity) + bonusCoins;
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
          nextBal,
          now,
          exCoins.rows[0].instance_id,
        ]);
        await recordCoinLedgerEntry(tx, compId, bonusCoins, nextBal, 'partner_landmark', `First visit to ${placeName}`);
      } else {
        await tx.query(
          `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
           VALUES ($1, $2, 'currency_star_coin', $3, 'partner_landmark', $4)`,
          [generateId('inv'), compId, bonusCoins, now],
        );
        await recordCoinLedgerEntry(tx, compId, bonusCoins, bonusCoins, 'partner_landmark', `First visit to ${placeName}`);
      }

      const summary = `I visited ${placeName} in ${destName} and received a ${keepsakeDef.name} souvenir!`;
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'PARTNER_LANDMARK_VISITED', 'companion', $3, NULL, $4, $5::jsonb, 'happy', 0.78, $6, $6, $6)`,
        [evtId, compId, destId, summary, JSON.stringify({ placeId, placeName, keepsakeId, bonusCoins }), now],
      );
      await tx.query(
        `INSERT INTO companion_memories
          (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
         VALUES ($1, $2, 'world', $3::jsonb, $4, '[]'::jsonb, $5, $6, 'happy', 0.78, 0.96, $7::jsonb, 'owner_private', 'standard', $4)`,
        [memId, compId, JSON.stringify([evtId]), now, destId, summary, JSON.stringify([destId, placeId, keepsakeId, 'souvenir'])],
      );
    });

    await awardGrowthXpAndStreak(db, compId, 18, true, 'explore');
    const invRes = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [
      compId,
    ]);
    return c.json(
      {
        ok: true,
        firstVisit: true,
        awardedKeepsake: { id: keepsakeId, name: keepsakeDef.name },
        earnedCoins: bonusCoins,
        items: invRes.rows,
      },
      201,
    );
  });

  // Box Post Office: Your pet mails a real postcard TO a friend's pet (or Village Pen-Pal), archived in Box!
  app.post('/api/world/partner-postcard', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      recipientCompanionId?: string;
      recipientName?: string;
      message?: string;
      destinationId?: string;
    };
    const recipientName = String(body.recipientName ?? 'Village Pen-Pal').trim().slice(0, 60) || 'Village Pen-Pal';
    const message = String(body.message ?? '').trim().slice(0, 400);
    if (!message) {
      return c.json({ error: 'VALIDATION_ERROR', message: 'Postcard message is required.' }, 400);
    }
    const destId = (DESTINATIONS[body.destinationId as DestinationId]?.id ?? 'marketplace') as DestinationId;
    const snap = await getCompanionSnapshot(db, compId);
    const petName = snap?.profile.name ?? 'Piku';
    const now = new Date().toISOString();
    const dateStamp = now.slice(0, 10);
    const safeRec = sanitizeBoxFileName(recipientName).slice(0, 28);
    const fileName = `${dateStamp}_Postcard_to_${safeRec}_${generateId('pc').slice(-5)}.md`;
    const postcardMd = [
      `# Postcard from ${petName} to ${recipientName}`,
      ``,
      `- **Mailed from:** Box Post Office, Bramble Market`,
      `- **Date:** ${now}`,
      ``,
      `> ${message}`,
      ``,
      `With warm paws, ${petName}`,
    ].join('\n');

    let syncedToBox = false;
    let boxFileId: string | null = null;
    const boxCfg = loadBoxConfigFromEnv();
    if (boxCfg.connectionId) {
      try {
        const up = await uploadFileToBoxVault({
          companionId: compId,
          spriteId: snap?.runtime?.spriteId ?? `local_${compId}`,
          companionName: petName,
          folder: 'Mailbox',
          fileName,
          contentBuffer: Buffer.from(postcardMd, 'utf8'),
          contentType: 'text/markdown',
          config: boxCfg,
        });
        syncedToBox = up.ok;
        boxFileId = up.boxFileId;
        if (up.record) await recordConnectorCalls(db, [up.record]);
      } catch {
        // Keep cozy postcard saved locally if Box network is momentarily unavailable
      }
    }

    const evtId = generateId('evt');
    const memId = generateId('mem');
    const summary = `I mailed a postcard from Box Post Office to ${recipientName}: "${message.slice(0, 120)}"`;

    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO box_vault_files
          (id, companion_id, folder, file_name, box_file_id, source_type, source_ref_id, content_preview, synced_to_box, read_by_companion, companion_reaction, created_at)
         VALUES ($1, $2, 'Mailbox', $3, $4, 'companion_reply', $5, $6, $7, TRUE, $8, $9)`,
        [
          generateId('bvf'),
          compId,
          fileName,
          boxFileId,
          body.recipientCompanionId ?? null,
          `Postcard to ${recipientName}: ${message.slice(0, 140)}`,
          syncedToBox,
          `Stamped & mailed from Box Post Office to ${recipientName}!`,
          now,
        ],
      );
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'POSTCARD_SENT', 'companion', $3, NULL, $4, $5::jsonb, 'happy', 0.72, $6, $6, $6)`,
        [evtId, compId, destId, summary, JSON.stringify({ recipientName, recipientCompanionId: body.recipientCompanionId ?? null, syncedToBox }), now],
      );
      await tx.query(
        `INSERT INTO companion_memories
          (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
         VALUES ($1, $2, 'social', $3::jsonb, $4, $5::jsonb, $6, $7, 'happy', 0.74, 0.95, $8::jsonb, 'owner_private', 'standard', $4)`,
        [
          memId,
          compId,
          JSON.stringify([evtId]),
          now,
          JSON.stringify(body.recipientCompanionId ? [body.recipientCompanionId] : []),
          destId,
          summary,
          JSON.stringify(['postcard', 'box_post', recipientName.toLowerCase()]),
        ],
      );
      await tx.query(
        `UPDATE companion_state_snapshots SET owner_bond = LEAST(100, owner_bond + 1), updated_at = NOW() WHERE companion_id = $1`,
        [compId],
      );
    });

    return c.json({ ok: true, fileName, recipientName, syncedToBox, boxFileId }, 201);
  });

  // Progressive Partner Emblem Vault: random partner-specific riddles & encoded ciphers (scaling difficulty)
  app.get('/api/world/partner-vault/:placeId', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const placeId = c.req.param('placeId') as PartnerPlaceKey;
    if (!PARTNER_VAULT_META[placeId]) {
      return c.json({ error: 'UNKNOWN_PARTNER_PLACE' }, 400);
    }
    const vault = await getOrGeneratePartnerVault(db, compId, placeId, false);
    return c.json(vault);
  });

  app.post('/api/world/partner-vault/:placeId/reroll', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const placeId = c.req.param('placeId') as PartnerPlaceKey;
    if (!PARTNER_VAULT_META[placeId]) {
      return c.json({ error: 'UNKNOWN_PARTNER_PLACE' }, 400);
    }
    const vault = await getOrGeneratePartnerVault(db, compId, placeId, true);
    return c.json(vault);
  });

  app.post('/api/world/partner-vault/:placeId/solve', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const placeId = c.req.param('placeId') as PartnerPlaceKey;
    if (!PARTNER_VAULT_META[placeId]) {
      return c.json({ error: 'UNKNOWN_PARTNER_PLACE' }, 400);
    }
    const body = (await c.req.json().catch(() => ({}))) as { answer?: string };
    const result = await solvePartnerVaultChallenge(db, compId, placeId, String(body.answer ?? ''));
    if (!result.correct) {
      return c.json(result, 200);
    }
    const invRes = await db.query(
      'SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC',
      [compId],
    );
    const updatedVault = await getOrGeneratePartnerVault(db, compId, placeId, false);
    return c.json({
      ...result,
      items: invRes.rows,
      vault: updatedVault,
    });
  });
}
