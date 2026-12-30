import {
  ACTIVITIES,
  ASSET_MANIFEST,
  DESTINATIONS,
  ITEM_CATALOGUE,
  KIT_CATALOGUE,
  StartAdventureSchema,
  type DestinationId,
} from '@piku/shared';
import { deriveWorldConditions } from '@piku/engine';
import { generateId } from '@piku/db';
import { getCompanionSnapshot } from '../services/companionService.js';
import { advanceWishProgress, awardGrowthXpAndStreak } from '../services/expansionService.js';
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
    const itemName = String(body.itemName ?? ITEM_CATALOGUE[defId]?.name ?? rawItemId);
    const destId = (DESTINATIONS[body.destinationId as DestinationId]?.id ?? 'park') as DestinationId;
    const destName = DESTINATIONS[destId]?.name ?? destId;
    const now = new Date().toISOString();
    const evtId = generateId('evt');
    const memId = generateId('mem');
    const bonusCoins = 10;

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
    await awardGrowthXpAndStreak(db, compId, 15, true, 'explore');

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
    };
    const title = String(body.activityTitle ?? 'Open World Activity').slice(0, 100);
    const rawSummary = String(body.summary ?? `I had fun with ${title}!`).slice(0, 260);
    const destId = (DESTINATIONS[body.destinationId as DestinationId]?.id ?? 'arcade') as DestinationId;
    const destName = DESTINATIONS[destId]?.name ?? destId;
    const earnedCoins = Math.max(0, Math.min(100, Math.round(Number(body.coins ?? 15))));
    const now = new Date().toISOString();
    const evtId = generateId('evt');
    const memId = generateId('mem');

    let totalCoins = earnedCoins;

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
          await tx.query(
            `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
             VALUES ($1, $2, 'currency_star_coin', $3, 'world_activity', $4)`,
            [generateId('inv'), compId, earnedCoins, now],
          );
        }
      }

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
          JSON.stringify({ activityTitle: title, summary: rawSummary, destinationId: destId, earnedCoins }),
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
    });

    await advanceWishProgress(db, compId, 'explore', 1);
    await awardGrowthXpAndStreak(db, compId, 18, true, 'explore');

    const invRes = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [
      compId,
    ]);
    return c.json({ ok: true, earnedCoins, totalCoins, items: invRes.rows }, 201);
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
}
