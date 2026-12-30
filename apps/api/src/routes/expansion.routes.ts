import {
  CRAFT_RECIPES,
  CraftItemSchema,
  CreateTradeSchema,
  RespondTradeSchema,
  UpdateHomeZoneSchema,
  UpdatePedestalSchema,
} from '@piku/shared';
import {
  claimDailyWish,
  craftRecipeItem,
  createTradeOffer,
  getNextStageThreshold,
  getOrCreateDailyWishes,
  getStageCoinMultiplier,
  getStageFloor,
  listTradeOffers,
  respondToTradeOffer,
  updateDisplayPedestal,
  updateHomeZone,
} from '../services/expansion.service.js';
import type { PikuApp, RouteDeps } from './context.js';

export function registerExpansionRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, requireAuth, getOwnedCompanionId } = deps;

  app.get('/api/companion/wishes', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const wishes = await getOrCreateDailyWishes(db, compId);
    const compRes = await db.query<{ growth_xp: number; growth_stage: string; care_streak_days: number }>(
      'SELECT growth_xp, growth_stage, care_streak_days FROM companions WHERE id = $1',
      [compId],
    );
    const row = compRes.rows[0];
    const stage = (row?.growth_stage ?? 'baby') as 'baby' | 'sprout' | 'grown' | 'radiant';
    return c.json({
      wishes,
      growth: {
        xp: Number(row?.growth_xp ?? 0),
        stage,
        stageFloor: getStageFloor(stage),
        nextThreshold: getNextStageThreshold(stage),
        coinMultiplier: getStageCoinMultiplier(stage),
        careStreakDays: Number(row?.care_streak_days ?? 1),
      },
    });
  });

  app.post('/api/companion/wishes/:id/claim', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    try {
      const result = await claimDailyWish(db, compId, c.req.param('id'));
      return c.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Claim failed';
      return c.json({ error: msg }, msg.includes('NOT_FOUND') ? 404 : 400);
    }
  });

  app.get('/api/craft/recipes', requireAuth, async (c) => {
    return c.json({ recipes: CRAFT_RECIPES });
  });

  app.post('/api/craft', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = CraftItemSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    try {
      const result = await craftRecipeItem(db, compId, parsed.data.recipeId);
      const invRes = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [compId]);
      return c.json({ ok: true, ...result, items: invRes.rows }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Crafting failed';
      return c.json({ error: msg }, 400);
    }
  });

  app.patch('/api/home/zone', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = UpdateHomeZoneSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    const homeZone = await updateHomeZone(db, compId, parsed.data.homeZone);
    return c.json({ ok: true, homeZone });
  });

  app.patch('/api/home/pedestal', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = UpdatePedestalSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    try {
      const displayPedestalItemId = await updateDisplayPedestal(db, compId, parsed.data.itemDefinitionId);
      return c.json({ ok: true, displayPedestalItemId });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pedestal update failed';
      return c.json({ error: msg }, 400);
    }
  });

  app.get('/api/social/trades', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const trades = await listTradeOffers(db, compId);
    return c.json({ trades });
  });

  app.post('/api/social/trades', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = CreateTradeSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    try {
      const trade = await createTradeOffer(db, compId, parsed.data);
      return c.json({ ok: true, trade }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Trade creation failed';
      return c.json({ error: msg }, msg.includes('BLOCKED') ? 403 : 400);
    }
  });

  app.post('/api/social/trades/:id/respond', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = RespondTradeSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    try {
      const trade = await respondToTradeOffer(db, compId, c.req.param('id'), parsed.data.action);
      return c.json({ ok: true, trade });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Trade response failed';
      return c.json({ error: msg }, msg.includes('FORBIDDEN') ? 403 : 400);
    }
  });
}
