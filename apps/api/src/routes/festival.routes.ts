import { z } from 'zod';
import {
  buyFestivalShopItem,
  claimFestivalDailyCheckIn,
  claimFestivalQuest,
  getLiveFestivalsStatus,
  isValidFestivalId,
  sealNewYearWishCapsule,
  sendNewYearFriendToast,
} from '../services/festival-events.service.js';
import type { PikuApp, RouteDeps } from './context.js';

export function registerFestivalRoutes(app: PikuApp, deps: RouteDeps) {
  const { db, requireAuth, getOwnedCompanionId } = deps;

  app.get('/api/festivals/status', requireAuth, async (c) => {
    const userId = c.get('userId');
    const compId = await getOwnedCompanionId(userId);
    if (!compId) return c.json({ error: 'NO_COMPANION', message: 'Hatch your companion first!' }, 404);
    const data = await getLiveFestivalsStatus(db, compId, userId);
    return c.json(data);
  });

  app.post('/api/festivals/:eventId/checkin', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const eventId = c.req.param('eventId');
    if (!isValidFestivalId(eventId)) return c.json({ error: 'INVALID_EVENT' }, 400);
    try {
      const result = await claimFestivalDailyCheckIn(db, compId, eventId);
      return c.json(result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Check-in failed';
      const status = msg.startsWith('EVENT_NOT_ACTIVE') ? 409 : 400;
      const code = msg.split(':')[0] || 'CHECKIN_ERROR';
      return c.json({ error: code, message: msg.replace(/^[A-Z_]+:\s*/, '') }, status);
    }
  });

  app.post('/api/festivals/:eventId/quests/:questId/claim', requireAuth, async (c) => {
    const userId = c.get('userId');
    const compId = await getOwnedCompanionId(userId);
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const eventId = c.req.param('eventId');
    const questId = c.req.param('questId');
    if (!isValidFestivalId(eventId)) return c.json({ error: 'INVALID_EVENT' }, 400);
    try {
      const result = await claimFestivalQuest(db, compId, userId, eventId, questId);
      return c.json(result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Quest claim failed';
      const status = msg.startsWith('EVENT_NOT_ACTIVE') ? 409 : 400;
      const code = msg.split(':')[0] || 'QUEST_CLAIM_ERROR';
      return c.json({ error: code, message: msg.replace(/^[A-Z_]+:\s*/, '') }, status);
    }
  });

  app.post('/api/festivals/:eventId/shop/buy', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const eventId = c.req.param('eventId');
    if (!isValidFestivalId(eventId)) return c.json({ error: 'INVALID_EVENT' }, 400);
    const parsed = z.object({ itemId: z.string().min(1) }).safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'INVALID_INPUT' }, 400);
    try {
      const result = await buyFestivalShopItem(db, compId, eventId, parsed.data.itemId);
      return c.json(result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Shop purchase failed';
      const status = msg.startsWith('EVENT_NOT_ACTIVE') ? 409 : 400;
      const code = msg.split(':')[0] || 'FESTIVAL_SHOP_ERROR';
      return c.json({ error: code, message: msg.replace(/^[A-Z_]+:\s*/, '') }, status);
    }
  });

  app.post('/api/festivals/new_year_2027/wish', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = z.object({ wishText: z.string().min(3).max(240) }).safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'INVALID_WISH', message: 'Please write a short 2027 wish (3-240 chars).' }, 400);
    try {
      const result = await sealNewYearWishCapsule(db, compId, parsed.data.wishText);
      return c.json(result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not seal wish';
      const status = msg.startsWith('EVENT_NOT_ACTIVE') ? 409 : 400;
      const code = msg.split(':')[0] || 'WISH_ERROR';
      return c.json({ error: code, message: msg.replace(/^[A-Z_]+:\s*/, '') }, status);
    }
  });

  app.post('/api/festivals/new_year_2027/toast', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = z
      .object({
        recipientCompanionId: z.string().min(1),
        message: z.string().max(160).optional(),
      })
      .safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'INVALID_INPUT' }, 400);
    try {
      const result = await sendNewYearFriendToast(db, compId, parsed.data.recipientCompanionId, parsed.data.message);
      return c.json(result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send toast';
      const status = msg.startsWith('EVENT_NOT_ACTIVE') ? 409 : 400;
      const code = msg.split(':')[0] || 'TOAST_ERROR';
      return c.json({ error: code, message: msg.replace(/^[A-Z_]+:\s*/, '') }, status);
    }
  });
}
