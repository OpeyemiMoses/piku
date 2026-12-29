import {
  ConversationRequestSchema,
  DESTINATIONS,
  type ConversationMessage,
  type DestinationId,
  type DiaryEntry,
  type MemoryRecord,
} from '@piku/shared';
import { retrieveRelevantMemories } from '@piku/engine';
import { converseWithConnector, loadConnectorConfigFromEnv } from '@piku/sprite-runtime';
import { generateId } from '@piku/db';
import { getCompanionSnapshot } from '../services/companionService.js';
import type { PikuApp, RouteDeps } from './context.js';

export function registerDiaryChatRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, requireAuth, getOwnedCompanionId } = deps;

  app.get('/api/diary', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const [res, picRes] = await Promise.all([
      db.query<Record<string, unknown>>(
        'SELECT * FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC, id DESC',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        'SELECT * FROM companion_photos WHERE companion_id = $1 ORDER BY created_at DESC',
        [compId],
      ),
    ]);
    const photoByDiary = new Map<string, Record<string, unknown>>();
    for (const p of picRes.rows) {
      if (p.diary_entry_id) photoByDiary.set(String(p.diary_entry_id), p);
    }
    const entries = res.rows.map((row) => ({
      ...row,
      photo: photoByDiary.get(String(row.id)) ?? null,
    }));
    const unreadCount = res.rows.filter((row) => !row.read_at).length;
    return c.json({ entries, unreadCount });
  });

  app.post('/api/diary/read-all', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    await db.query(
      'UPDATE diary_entries SET read_at = NOW() WHERE companion_id = $1 AND read_at IS NULL',
      [compId],
    );
    return c.json({ ok: true, unreadCount: 0 });
  });

  app.post('/api/diary/:id/read', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const entryId = c.req.param('id');
    await db.query(
      'UPDATE diary_entries SET read_at = COALESCE(read_at, NOW()) WHERE id = $1 AND companion_id = $2',
      [entryId, compId],
    );
    return c.json({ ok: true });
  });

  app.get('/api/diary/:id', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query('SELECT * FROM diary_entries WHERE id = $1 AND companion_id = $2', [
      c.req.param('id'),
      compId,
    ]);
    if (res.rows.length === 0) return c.json({ error: 'NOT_FOUND' }, 404);
    return c.json({ entry: res.rows[0] as unknown as DiaryEntry });
  });

  app.get('/api/conversation', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM conversations WHERE companion_id = $1 ORDER BY created_at ASC LIMIT 50',
      [compId],
    );
    return c.json({ messages: res.rows });
  });

  app.post('/api/conversation', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = ConversationRequestSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const snap = await getCompanionSnapshot(db, compId);
    if (!snap) return c.json({ error: 'NO_COMPANION' }, 404);

    const [memRes, histRes, diaryRes] = await Promise.all([
      db.query<Record<string, unknown>>(
        'SELECT * FROM companion_memories WHERE companion_id = $1 ORDER BY importance DESC, occurred_at DESC LIMIT 30',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        'SELECT * FROM conversations WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 12',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        'SELECT title FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 4',
        [compId],
      ),
    ]);

    const allMemories: MemoryRecord[] = memRes.rows.map((m) => ({
      id: String(m.id),
      companionId: compId,
      category: m.category as MemoryRecord['category'],
      sourceEventIds: (m.source_event_ids as string[]) ?? [],
      occurredAt: new Date(String(m.occurred_at)).toISOString(),
      participants: (m.participants as string[]) ?? [],
      destinationId: m.destination_id ? (String(m.destination_id) as DestinationId) : null,
      summary: String(m.summary),
      emotionalContext: m.emotional_context as MemoryRecord['emotionalContext'],
      importance: Number(m.importance),
      confidence: Number(m.confidence),
      tags: (m.tags as string[]) ?? [],
      privacyScope: m.privacy_scope as MemoryRecord['privacyScope'],
      retentionClass: m.retention_class as MemoryRecord['retentionClass'],
      createdAt: new Date(String(m.created_at)).toISOString(),
    }));

    const relevantMemories = retrieveRelevantMemories(allMemories, parsed.data.message, {
      limit: 5,
      includePrivate: true,
    });

    const recentMessages: ConversationMessage[] = histRes.rows.reverse().map((r) => ({
      id: String(r.id),
      companionId: compId,
      role: r.role as 'player' | 'companion',
      content: String(r.content),
      referencedMemoryIds: (r.referenced_memory_ids as string[]) ?? [],
      emotionAtTurn: r.emotion_at_turn as ConversationMessage['emotionAtTurn'],
      connectorUsed: r.connector_used ? String(r.connector_used) : null,
      createdAt: new Date(String(r.created_at)).toISOString(),
    }));

    const turn = await converseWithConnector({
      companion: snap.profile,
      spriteId: snap.runtime?.spriteId ?? 'local',
      personality: snap.personality,
      traits: snap.traits,
      emotion: snap.emotion,
      needs: snap.needs,
      currentDestination: DESTINATIONS[snap.currentDestination]?.name ?? snap.currentDestination,
      relevantMemories,
      recentDiaryTitles: diaryRes.rows.map((r) => String(r.title)),
      recentMessages,
      playerMessage: parsed.data.message,
      config: loadConnectorConfigFromEnv(),
    });

    const playerMsgId = generateId('msg');
    const compMsgId = generateId('msg');
    const now = new Date().toISOString();
    const refIds = relevantMemories.map((m) => m.id);

    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO conversations (id, companion_id, role, content, referenced_memory_ids, emotion_at_turn, connector_used, created_at)
         VALUES ($1, $2, 'player', $3, '[]'::jsonb, $4, NULL, $5)`,
        [playerMsgId, compId, parsed.data.message, snap.emotion.primary, now],
      );
      await tx.query(
        `INSERT INTO conversations (id, companion_id, role, content, referenced_memory_ids, emotion_at_turn, connector_used, created_at)
         VALUES ($1, $2, 'companion', $3, $4::jsonb, $5, $6, $7)`,
        [
          compMsgId,
          compId,
          turn.reply,
          JSON.stringify(refIds),
          snap.emotion.primary,
          turn.connectorUsed,
          new Date(Date.now() + 10).toISOString(),
        ],
      );
      const rec = turn.connectorRecord;
      await tx.query(
        `INSERT INTO connector_call_records
          (id, companion_id, sprite_id, provider, connection_id, task_type, gateway_url, model, status, latency_ms, token_usage_json, error_message, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13)`,
        [
          rec.id,
          compId,
          rec.spriteId,
          rec.provider,
          rec.connectionId,
          rec.taskType,
          rec.gatewayUrl,
          rec.model,
          rec.status,
          rec.latencyMs,
          rec.tokenUsage ? JSON.stringify(rec.tokenUsage) : null,
          rec.errorMessage,
          rec.createdAt,
        ],
      );
    });

    return c.json({
      reply: turn.reply,
      referencedMemories: relevantMemories,
      connectorUsed: turn.connectorUsed,
      connectorRecord: turn.connectorRecord,
    });
  });

  app.get('/api/photos', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM companion_photos WHERE companion_id = $1 ORDER BY created_at DESC',
      [compId],
    );
    return c.json({ photos: res.rows });
  });

  app.post('/api/photos', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      source?: string;
      destinationId?: string;
      caption?: string;
      friendName?: string | null;
      friendSpecies?: string | null;
      imageDataUrl?: string | null;
      hungOnWall?: boolean;
    };
    const id = generateId('pic');
    const source = String(body.source || 'player_camera');
    const destId = String(body.destinationId || 'park');
    const caption = String(body.caption || 'A cozy adventure memory!').slice(0, 180);
    const imgUrl =
      typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')
        ? body.imageDataUrl.slice(0, 2_500_000)
        : null;

    await db.query(
      `INSERT INTO companion_photos
        (id, companion_id, source, destination_id, caption, friend_name, friend_species, image_data_url, diary_entry_id, hung_on_wall, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, $9, NOW())`,
      [
        id,
        compId,
        source,
        destId,
        caption,
        body.friendName ?? null,
        body.friendSpecies ?? null,
        imgUrl,
        body.hungOnWall !== false,
      ],
    );
    const res = await db.query(
      'SELECT * FROM companion_photos WHERE companion_id = $1 ORDER BY created_at DESC',
      [compId],
    );
    return c.json({ ok: true, id, photos: res.rows }, 201);
  });
}
