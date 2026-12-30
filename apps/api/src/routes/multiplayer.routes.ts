import { DESTINATIONS, type DestinationId } from '@piku/shared';
import {
  closeWorldMeetup,
  createNoticeboardNote,
  createWorldMeetup,
  deleteNoticeboardNote,
  getLiveWorldPeers,
  getOwnerChatMessages,
  heartbeatActiveHomeVisit,
  joinWorldMeetup,
  kickHomeVisitor,
  leaveActiveHomeVisit,
  listActiveHomeVisitorsForHost,
  listFriendRequests,
  listNoticeboardNotes,
  listOwnerChatThreads,
  listWorldChatMessages,
  listWorldMeetups,
  postWorldChatMessage,
  removeFriend,
  respondFriendRequest,
  searchRealPlayers,
  sendFriendRequest,
  sendOwnerDirectMessage,
  toggleNoticeboardLike,
  upsertLiveWorldPresence,
} from '../services/multiplayer.service.js';
import type { PikuApp, RouteDeps } from './context.js';

export function registerMultiplayerRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, requireAuth, getOwnedCompanionId } = deps;

  // ------------------------------------------------------------------
  // 1. LIVE SHARED WORLD PRESENCE (REAL PLAYERS ONLY, ZERO BOTS)
  // ------------------------------------------------------------------
  app.post('/api/world/live-presence', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      destinationId?: string;
      x?: number;
      z?: number;
      yaw?: number;
      animationClip?: string;
      outfitState?: string;
      isOnline?: boolean;
    };
    const destId = (DESTINATIONS[body.destinationId as DestinationId]?.id ?? 'park') as DestinationId;
    const result = await upsertLiveWorldPresence(db, c.get('userId'), compId, {
      destinationId: destId,
      x: Number(body.x ?? 0),
      z: Number(body.z ?? 0),
      yaw: Number(body.yaw ?? 0),
      animationClip: body.animationClip,
      outfitState: body.outfitState,
      isOnline: body.isOnline,
    });
    return c.json(result);
  });

  app.get('/api/world/live-presence', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const rawDest = c.req.query('destination') as DestinationId | undefined;
    const destId = (rawDest && DESTINATIONS[rawDest]?.id ? rawDest : 'park') as DestinationId;
    const peers = await getLiveWorldPeers(db, c.get('userId'), compId, destId);
    return c.json({ destinationId: destId, peers });
  });

  // ------------------------------------------------------------------
  // 2. REAL FRIENDS MANAGEMENT (SEARCH BY TAG, REQUESTS, REMOVE)
  // ------------------------------------------------------------------
  app.get('/api/friends/search', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const q = c.req.query('q') ?? '';
    const results = await searchRealPlayers(db, c.get('userId'), compId, q);
    return c.json({ results });
  });

  app.get('/api/friends/requests', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const data = await listFriendRequests(db, compId);
    return c.json(data);
  });

  app.post('/api/friends/requests', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { targetCompanionId?: string };
    if (!body.targetCompanionId) {
      return c.json({ error: 'VALIDATION_ERROR', message: 'targetCompanionId is required.' }, 400);
    }
    try {
      const res = await sendFriendRequest(db, c.get('userId'), compId, body.targetCompanionId);
      return c.json(res, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Friend request failed';
      if (msg.startsWith('TARGET_NOT_FOUND')) return c.json({ error: 'TARGET_NOT_FOUND', message: msg }, 404);
      if (msg.startsWith('ENCOUNTER_BLOCKED')) return c.json({ error: 'ENCOUNTER_BLOCKED', message: msg }, 403);
      return c.json({ error: 'FRIEND_REQUEST_ERROR', message: msg }, 400);
    }
  });

  app.post('/api/friends/requests/:id/respond', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { action?: 'accept' | 'decline' | 'cancel' };
    if (!body.action || !['accept', 'decline', 'cancel'].includes(body.action)) {
      return c.json({ error: 'VALIDATION_ERROR', message: 'action must be accept, decline, or cancel.' }, 400);
    }
    try {
      const res = await respondFriendRequest(db, c.get('userId'), compId, c.req.param('id'), body.action);
      return c.json(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not respond to request';
      if (msg.startsWith('FORBIDDEN')) return c.json({ error: 'FORBIDDEN', message: msg }, 403);
      if (msg.startsWith('REQUEST_NOT_FOUND')) return c.json({ error: 'REQUEST_NOT_FOUND', message: msg }, 404);
      return c.json({ error: 'FRIEND_REQUEST_ERROR', message: msg }, 400);
    }
  });

  app.delete('/api/friends/:companionId', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await removeFriend(db, compId, c.req.param('companionId'));
    return c.json(res);
  });

  // ------------------------------------------------------------------
  // 3. PERSISTENT SHARED COMMUNITY NOTICEBOARD
  // ------------------------------------------------------------------
  app.get('/api/world/noticeboard', requireAuth, async (c) => {
    const dest = c.req.query('destination');
    const notes = await listNoticeboardNotes(db, c.get('userId'), dest || undefined);
    return c.json({ notes });
  });

  app.post('/api/world/noticeboard', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { destinationId?: string; text?: string; color?: string };
    try {
      const note = await createNoticeboardNote(db, c.get('userId'), compId, {
        destinationId: body.destinationId ?? 'park',
        text: body.text ?? '',
        color: body.color,
      });
      return c.json({ note }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not post note';
      return c.json({ error: 'VALIDATION_ERROR', message: msg }, 400);
    }
  });

  app.post('/api/world/noticeboard/:id/like', requireAuth, async (c) => {
    try {
      const res = await toggleNoticeboardLike(db, c.get('userId'), c.req.param('id'));
      return c.json(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Note not found';
      return c.json({ error: 'NOTE_NOT_FOUND', message: msg }, 404);
    }
  });

  app.delete('/api/world/noticeboard/:id', requireAuth, async (c) => {
    try {
      const res = await deleteNoticeboardNote(db, c.get('userId'), c.req.param('id'));
      return c.json(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Not authorized';
      return c.json({ error: 'FORBIDDEN', message: msg }, 403);
    }
  });

  // ------------------------------------------------------------------
  // 4. OWNER-TO-OWNER DIRECT CHAT + LIVE WORLD OWNER CHAT
  // ------------------------------------------------------------------
  app.get('/api/owners/chat/threads', requireAuth, async (c) => {
    const data = await listOwnerChatThreads(db, c.get('userId'));
    return c.json(data);
  });

  app.get('/api/owners/chat/:otherUserId', requireAuth, async (c) => {
    const messages = await getOwnerChatMessages(db, c.get('userId'), c.req.param('otherUserId'));
    return c.json({ messages });
  });

  app.post('/api/owners/chat/:otherUserId', requireAuth, async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { body?: string };
    try {
      const message = await sendOwnerDirectMessage(db, c.get('userId'), c.req.param('otherUserId'), body.body ?? '');
      return c.json({ message }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Message failed';
      if (msg.startsWith('ENCOUNTER_BLOCKED')) return c.json({ error: 'ENCOUNTER_BLOCKED', message: msg }, 403);
      if (msg.startsWith('TARGET_NOT_FOUND')) return c.json({ error: 'TARGET_NOT_FOUND', message: msg }, 404);
      return c.json({ error: 'VALIDATION_ERROR', message: msg }, 400);
    }
  });

  app.get('/api/world/chat', requireAuth, async (c) => {
    const dest = c.req.query('destination') ?? 'park';
    const messages = await listWorldChatMessages(db, c.get('userId'), dest);
    return c.json({ destinationId: dest, messages });
  });

  app.post('/api/world/chat', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { destinationId?: string; body?: string };
    try {
      const message = await postWorldChatMessage(
        db,
        c.get('userId'),
        compId,
        body.destinationId ?? 'park',
        body.body ?? '',
      );
      return c.json({ message }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'World chat failed';
      return c.json({ error: 'VALIDATION_ERROR', message: msg }, 400);
    }
  });

  // ------------------------------------------------------------------
  // 5. OWNER MEETUPS (HOST, JOIN IN 1 CLICK, +20 STAR COIN BONUS)
  // ------------------------------------------------------------------
  app.get('/api/meetups', requireAuth, async (c) => {
    const meetups = await listWorldMeetups(db, c.get('userId'));
    return c.json({ meetups });
  });

  app.post('/api/meetups', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      destinationId?: string;
      title?: string;
      spotX?: number;
      spotZ?: number;
    };
    const meetup = await createWorldMeetup(db, c.get('userId'), compId, {
      destinationId: body.destinationId ?? 'park',
      title: body.title ?? '',
      spotX: body.spotX,
      spotZ: body.spotZ,
    });
    return c.json({ meetup }, 201);
  });

  app.post('/api/meetups/:id/join', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    try {
      const res = await joinWorldMeetup(db, c.get('userId'), compId, c.req.param('id'));
      return c.json(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not join meetup';
      if (msg.startsWith('MEETUP_NOT_FOUND')) return c.json({ error: 'MEETUP_NOT_FOUND', message: msg }, 404);
      return c.json({ error: 'MEETUP_ERROR', message: msg }, 400);
    }
  });

  app.post('/api/meetups/:id/close', requireAuth, async (c) => {
    try {
      const res = await closeWorldMeetup(db, c.get('userId'), c.req.param('id'));
      return c.json(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not close meetup';
      return c.json({ error: 'FORBIDDEN', message: msg }, 403);
    }
  });

  // ------------------------------------------------------------------
  // 6. LIVE MUTUAL HOME VISITS (HOST SEES GUESTS + CAN KICK OUT)
  // ------------------------------------------------------------------
  app.get('/api/social/home/visitors', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const visitors = await listActiveHomeVisitorsForHost(db, c.get('userId'), compId);
    return c.json({ visitors });
  });

  app.post('/api/social/home/visitors/:visitId/kick', requireAuth, async (c) => {
    try {
      const res = await kickHomeVisitor(db, c.get('userId'), c.req.param('visitId'));
      return c.json(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Visit not found';
      return c.json({ error: 'VISIT_NOT_FOUND', message: msg }, 404);
    }
  });

  app.post('/api/social/visit/:visitId/leave', requireAuth, async (c) => {
    const res = await leaveActiveHomeVisit(db, c.get('userId'), c.req.param('visitId'));
    return c.json(res);
  });

  app.post('/api/social/visit/:visitId/heartbeat', requireAuth, async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as {
      x?: number;
      z?: number;
      yaw?: number;
      animationClip?: string;
    };
    const res = await heartbeatActiveHomeVisit(db, c.get('userId'), c.req.param('visitId'), body);
    return c.json(res);
  });
}
