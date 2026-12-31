import {
  ConversationRequestSchema,
  DESTINATIONS,
  getPhotoCaptureCost,
  ITEM_CATALOGUE,
  type ConversationMessage,
  type DestinationId,
  type DiaryEntry,
  type MemoryRecord,
} from '@piku/shared';
import { retrieveRelevantMemories } from '@piku/engine';
import { converseWithConnector, loadConnectorConfigFromEnv } from '@piku/sprite-runtime';
import { generateId } from '@piku/db';
import { getCompanionSnapshot } from '../services/companion.service.js';
import { recordCoinLedgerEntry } from '../services/economy.service.js';
import { advanceWishProgress, awardGrowthXpAndStreak } from '../services/expansion.service.js';
import {
  findKindredSpirits,
  getMemoryBrainStatus,
  indexMemoriesInBackground,
  recallSemanticMemories,
  recallSwarmHybridMemories,
  syncMemoriesToPinecone,
} from '../services/memory-brain.service.js';
import {
  getDeepgramVoiceStatus,
  parseVoiceCommandIntent,
  speakAsCompanion,
  transcribeVoiceNote,
} from '../services/voice.service.js';
import {
  archiveScrapbookToBox,
  companionCheckBoxMailbox,
  dropCaretakerLetterInBox,
  dropReadingSatchelNoteInBox,
  getBoxVaultStatus,
  synthesizeBoxChronicle,
} from '../services/box-vault.service.js';
import { recordWorkosAuditEvent } from '../services/workos.service.js';
import { resolveDiscoveryPhotoUrl } from '../services/simulation.service.js';
import type { PikuApp, RouteDeps } from './context.js';

export function registerDiaryChatRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, requireAuth, getOwnedCompanionId } = deps;

  app.get('/api/diary', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const [res, picRes, discEvRes] = await Promise.all([
      db.query<Record<string, unknown>>(
        'SELECT * FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC, id DESC',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        'SELECT * FROM companion_photos WHERE companion_id = $1 ORDER BY created_at DESC',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        `SELECT id, type, destination_id, facts_json, occurred_at
         FROM companion_events
         WHERE companion_id = $1 AND type IN ('ITEM_DISCOVERED', 'WORLD_ITEM_COLLECTED')
         ORDER BY occurred_at DESC
         LIMIT 200`,
        [compId],
      ),
    ]);

    const photoPriority = (p: Record<string, unknown>): number => {
      const img = typeof p.image_data_url === 'string' ? p.image_data_url : '';
      if (img.startsWith('data:image/')) return 0; // Real taken camera / photo booth picture first
      if (String(p.source) === 'discovery') return 1; // Real 3D discovered item photo second
      if (String(p.source) === 'autonomous_friend') return 2;
      return 3;
    };

    const photosByDiary = new Map<string, Array<Record<string, unknown>>>();
    for (const p of picRes.rows) {
      if (!p.diary_entry_id) continue;
      const key = String(p.diary_entry_id);
      const list = photosByDiary.get(key) ?? [];
      list.push(p);
      photosByDiary.set(key, list);
    }

    const discEvById = new Map<string, Record<string, unknown>>();
    for (const ev of discEvRes.rows) {
      discEvById.set(String(ev.id), ev);
    }

    const entries = res.rows.map((row) => {
      const diaryId = String(row.id);
      const attached = [...(photosByDiary.get(diaryId) ?? [])];
      const hasDiscoveryAlready = attached.some((p) => String(p.source) === 'discovery');

      // Backfill discovery polaroids on the fly for any diary entry referencing discovered items
      if (!hasDiscoveryAlready && Array.isArray(row.source_event_ids)) {
        for (const evId of row.source_event_ids as string[]) {
          const ev = discEvById.get(String(evId));
          if (!ev) continue;
          const facts = (ev.facts_json ?? {}) as Record<string, unknown>;
          const itemDefId = typeof facts.itemDefinitionId === 'string' ? facts.itemDefinitionId : '';
          if (!itemDefId) continue;
          const itemName =
            typeof facts.itemName === 'string'
              ? facts.itemName
              : (ITEM_CATALOGUE[itemDefId]?.name ?? itemDefId.replace(/^(world_|item_)/, '').replace(/_/g, ' '));
          const destId = String(ev.destination_id ?? 'park');
          const destTitle = DESTINATIONS[destId as DestinationId]?.name ?? destId;
          attached.push({
            id: `disc_${diaryId}_${evId}`,
            companion_id: compId,
            source: 'discovery',
            destination_id: destId,
            caption: `Discovered ${itemName} at ${destTitle}!`,
            friend_name: null,
            friend_species: null,
            image_data_url: resolveDiscoveryPhotoUrl(itemDefId),
            diary_entry_id: diaryId,
            hung_on_wall: false,
            created_at: ev.occurred_at ?? row.created_at,
          });
          break;
        }
      }

      attached.sort((a, b) => photoPriority(a) - photoPriority(b));
      // Keep at most 2 cleanest pins per page (e.g., real photo + discovery, or discovery + friend)
      const trimmed = attached.slice(0, 2);
      return {
        ...row,
        photo: trimmed[0] ?? null,
        photos: trimmed,
      };
    });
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

    const spriteId = snap.runtime?.spriteId ?? 'local';
    const semantic = await recallSwarmHybridMemories(db, compId, spriteId, parsed.data.message, {
      scope: 'hybrid',
      topK: 4,
      preloadedMemories: allMemories,
    });
    const basePersonalMemories =
      semantic.memories.length > 0
        ? semantic.memories
        : retrieveRelevantMemories(allMemories, parsed.data.message, {
            limit: 4,
            includePrivate: true,
          });
    // Blend 1 relevant Village Collective discovery from another pet's Sprite so pets share real swarm tips!
    const topCollective = semantic.collectiveHits[0];
    const collectiveBonus: MemoryRecord[] =
      topCollective && topCollective.score >= 0.32
        ? [
            {
              id: `swarm_tip_${topCollective.traceId}`,
              companionId: compId,
              category: 'world',
              sourceEventIds: [],
              occurredAt: topCollective.occurredAt,
              participants: [topCollective.companionName],
              destinationId: (topCollective.destinationId as DestinationId | null) ?? null,
              summary: `Village word from ${topCollective.companionName}: ${topCollective.summary}`,
              emotionalContext: 'curious',
              importance: 0.7,
              confidence: 0.85,
              tags: ['village_swarm', ...topCollective.tags.slice(0, 3)],
              privacyScope: 'shared_encounter',
              retentionClass: 'standard',
              createdAt: topCollective.occurredAt,
            },
          ]
        : [];
    const relevantMemories = [...basePersonalMemories, ...collectiveBonus];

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
      spriteId,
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
    const trimmedPlayerMsg = parsed.data.message.trim();
    const shouldSaveChatMemory = trimmedPlayerMsg.length >= 18;
    const chatMemory: MemoryRecord | null = shouldSaveChatMemory
      ? {
          id: generateId('mem'),
          companionId: compId,
          category: 'social',
          sourceEventIds: [],
          occurredAt: now,
          participants: ['caretaker'],
          destinationId: snap.currentDestination,
          summary: `My caretaker told me: "${trimmedPlayerMsg.slice(0, 180)}"`,
          emotionalContext: snap.emotion.primary,
          importance: 0.68,
          confidence: 0.92,
          tags: ['chat', 'caretaker_note', snap.currentDestination],
          privacyScope: 'owner_private',
          retentionClass: 'standard',
          createdAt: now,
        }
      : null;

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
      if (chatMemory) {
        await tx.query(
          `INSERT INTO companion_memories
            (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
           VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)`,
          [
            chatMemory.id,
            compId,
            chatMemory.category,
            JSON.stringify(chatMemory.sourceEventIds),
            chatMemory.occurredAt,
            JSON.stringify(chatMemory.participants),
            chatMemory.destinationId,
            chatMemory.summary,
            chatMemory.emotionalContext,
            chatMemory.importance,
            chatMemory.confidence,
            JSON.stringify(chatMemory.tags),
            chatMemory.privacyScope,
            chatMemory.retentionClass,
            chatMemory.createdAt,
          ],
        );
      }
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

    if (chatMemory) {
      indexMemoriesInBackground(db, compId, spriteId, [chatMemory]);
    }

    await advanceWishProgress(db, compId, 'social', 1);
    await awardGrowthXpAndStreak(db, compId, 12, true, 'chat');

    return c.json({
      reply: turn.reply,
      referencedMemories: relevantMemories,
      semanticHits: semantic.personalHits,
      collectiveHits: semantic.collectiveHits,
      memoryRecallSource: semantic.searchMode.startsWith('pinecone') ? 'pinecone' : 'local_semantic',
      searchMode: semantic.searchMode,
      memoryNamespace: semantic.namespace,
      connectorUsed: turn.connectorUsed,
      connectorRecord: turn.connectorRecord,
    });
  });

  // =========================================================================
  // PINECONE SEMANTIC MEMORY BRAIN (Fly.io Sprites Pinecone Connector)
  // =========================================================================
  app.get('/api/memories/brain/status', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const data = await getMemoryBrainStatus(db, compId);
    return c.json(data);
  });

  app.post('/api/memories/brain/search', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      query?: string;
      scope?: 'personal' | 'collective' | 'hybrid';
      category?: string;
      destinationId?: string;
      topK?: number;
    };
    const query = String(body.query ?? '').trim();
    if (!query || query.length > 300) {
      return c.json({ error: 'VALIDATION_ERROR', message: 'Provide a search query between 1 and 300 characters.' }, 400);
    }
    const snap = await getCompanionSnapshot(db, compId);
    const spriteId = snap?.runtime?.spriteId ?? 'local';
    const topK = Math.max(1, Math.min(12, Number(body.topK) || 6));
    const scope =
      body.scope === 'personal' || body.scope === 'collective' || body.scope === 'hybrid' ? body.scope : 'hybrid';
    const res = await recallSwarmHybridMemories(db, compId, spriteId, query, {
      scope,
      topK,
      category: body.category ? String(body.category) : undefined,
      destinationId: body.destinationId ? String(body.destinationId) : undefined,
    });
    return c.json({
      query,
      scope,
      hits: res.personalHits,
      collectiveHits: res.collectiveHits,
      source: res.searchMode.startsWith('pinecone') ? 'pinecone' : 'local_semantic',
      searchMode: res.searchMode,
      namespace: res.namespace,
      collectiveNamespace: res.collectiveNamespace,
      connectorRecords: res.records,
    });
  });

  app.get('/api/memories/brain/kindred', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await findKindredSpirits(db, compId, 5);
    return c.json(res);
  });

  app.post('/api/memories/brain/sync', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const snap = await getCompanionSnapshot(db, compId);
    const spriteId = snap?.runtime?.spriteId ?? 'local';
    const res = await syncMemoriesToPinecone(db, compId, spriteId);
    return c.json(res);
  });

  // =========================================================================
  // DEEPGRAM CUTE COMPANION VOICE SUITE (Fly.io Sprites Deepgram Connector)
  // =========================================================================
  app.get('/api/voice/status', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const snap = await getCompanionSnapshot(db, compId);
    const speciesSlug = String(c.req.query('speciesSlug') || snap?.profile.speciesId || 'easter_bunny');
    const data = await getDeepgramVoiceStatus(db, compId, speciesSlug);
    return c.json(data);
  });

  app.post('/api/voice/speak', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      text?: string;
      emotion?: string;
      speciesSlug?: string;
    };
    const text = String(body.text ?? '').trim();
    if (!text || text.length > 1600) {
      return c.json({ error: 'VALIDATION_ERROR', message: 'Provide speech text between 1 and 1600 characters.' }, 400);
    }
    const snap = await getCompanionSnapshot(db, compId);
    const spriteId = snap?.runtime?.spriteId ?? 'local';
    const speciesSlug = String(body.speciesSlug || snap?.profile.speciesId || 'easter_bunny');
    const emotion = String(body.emotion || snap?.emotion.primary || 'happy');
    const res = await speakAsCompanion(db, {
      companionId: compId,
      spriteId,
      speciesSlug,
      text,
      emotion,
    });
    return c.json({
      ok: res.ok,
      source: res.source,
      audioBase64: res.audioBase64,
      mimeType: res.mimeType,
      preSlowedForChipmunk: res.preSlowedForChipmunk,
      voiceProfile: res.voiceProfile,
      emotion: res.emotion,
      emotionLabel: res.emotionLabel,
      emotionTone: res.emotionTone,
      emotionPitchDelta: res.emotionPitchDelta,
      emotionRateScale: res.emotionRateScale,
      connectorRecord: res.record,
    });
  });

  app.post('/api/voice/transcribe', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      audioBase64?: string;
      mimeType?: string;
      language?: string;
    };
    const audioBase64 = String(body.audioBase64 ?? '').trim();
    const mimeType = String(body.mimeType ?? 'audio/webm').trim();
    const language = body.language ? String(body.language).trim() : 'multi';
    if (!audioBase64) {
      return c.json({ error: 'VALIDATION_ERROR', message: 'audioBase64 is required.' }, 400);
    }
    const snap = await getCompanionSnapshot(db, compId);
    const spriteId = snap?.runtime?.spriteId ?? 'local';
    try {
      const res = await transcribeVoiceNote(db, {
        companionId: compId,
        spriteId,
        audioBase64,
        mimeType,
        language,
      });
      return c.json({
        ok: res.ok,
        source: res.source,
        transcript: res.transcript,
        confidence: res.confidence,
        detectedLanguage: res.detectedLanguage,
        connectorRecord: res.record,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'AUDIO_SIZE_INVALID') {
        return c.json({ error: 'AUDIO_SIZE_INVALID', message: 'Audio clip must be between 1 byte and 12 MB.' }, 400);
      }
      throw err;
    }
  });

  // Hands-free voice command endpoint (Deepgram Nova-3 multilingual STT -> 3D world action + Aura-2 spoken confirmation)
  app.post('/api/voice/command', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      audioBase64?: string;
      mimeType?: string;
      transcript?: string;
      language?: string;
    };
    const snap = await getCompanionSnapshot(db, compId);
    if (!snap) return c.json({ error: 'NO_COMPANION' }, 404);
    const spriteId = snap.runtime?.spriteId ?? 'local';
    const language = body.language ? String(body.language).trim() : 'multi';

    let transcript = String(body.transcript ?? '').trim();
    let detectedLanguage = language === 'multi' ? 'en' : language;
    let sttSource: 'deepgram' | 'fallback' | 'text' = 'text';

    if (!transcript && body.audioBase64) {
      try {
        const stt = await transcribeVoiceNote(db, {
          companionId: compId,
          spriteId,
          audioBase64: String(body.audioBase64),
          mimeType: String(body.mimeType ?? 'audio/webm'),
          language,
        });
        transcript = stt.transcript;
        detectedLanguage = stt.detectedLanguage;
        sttSource = stt.source;
      } catch (err) {
        if (err instanceof Error && err.message === 'AUDIO_SIZE_INVALID') {
          return c.json({ error: 'AUDIO_SIZE_INVALID', message: 'Audio clip must be between 1 byte and 12 MB.' }, 400);
        }
        throw err;
      }
    }

    if (!transcript) {
      return c.json({
        ok: false,
        transcript: '',
        detectedLanguage,
        sttSource,
        action: null,
        spokenReply: '',
        speechPayload: null,
      });
    }

    const action = parseVoiceCommandIntent(transcript, snap.profile.name, detectedLanguage);
    const commandEmotionMap: Record<string, string> = {
      care_sleep: 'sleepy',
      care_play: 'playful',
      care_feed: 'happy',
      care_clean: 'warm',
      travel: 'excited',
      take_photo: 'festive',
      read_diary: 'cozy',
      check_friends: 'warm',
      open_tab: 'curious',
      chat: snap.emotion.primary || 'auto',
    };
    let speechPayload: Record<string, unknown> | null = null;
    if (action.spokenAck) {
      const tts = await speakAsCompanion(db, {
        companionId: compId,
        spriteId,
        speciesSlug: snap.profile.speciesId,
        text: action.spokenAck,
        emotion: commandEmotionMap[action.type] ?? snap.emotion.primary,
      });
      speechPayload = {
        ok: tts.ok,
        source: tts.source,
        audioBase64: tts.audioBase64,
        mimeType: tts.mimeType,
        preSlowedForChipmunk: tts.preSlowedForChipmunk,
        voiceProfile: tts.voiceProfile,
        emotion: tts.emotion,
        emotionLabel: tts.emotionLabel,
        emotionTone: tts.emotionTone,
        emotionPitchDelta: tts.emotionPitchDelta,
        emotionRateScale: tts.emotionRateScale,
      };
    }

    return c.json({
      ok: true,
      transcript,
      detectedLanguage,
      sttSource,
      action,
      spokenReply: action.spokenAck,
      speechPayload,
    });
  });

  // =========================================================================
  // BOX LIVING KEEPSAKE VAULT & TWO-WAY MAILBOX (Fly.io Sprites Box Connector)
  // =========================================================================
  app.get('/api/vault/box/status', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const snap = await getCompanionSnapshot(db, compId);
    const data = await getBoxVaultStatus(db, compId, snap?.profile.name ?? 'Companion');
    return c.json(data);
  });

  app.post('/api/vault/box/sync', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const snap = await getCompanionSnapshot(db, compId);
    const res = await archiveScrapbookToBox(db, {
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
      companionName: snap?.profile.name ?? 'Companion',
    });
    await recordWorkosAuditEvent(db, {
      userId: c.get('userId'),
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
      action: 'box.scrapbook_archived',
      actorType: 'sprite_agent',
      targetType: 'box_vault',
      targetId: res.vaultPath,
      metadata: { archivedDiaries: res.archivedDiaries, archivedPhotos: res.archivedPhotos },
    });
    return c.json(res);
  });

  app.post('/api/vault/box/letter', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { title?: string; message?: string };
    const message = String(body.message ?? '').trim();
    if (!message || message.length > 2000) {
      return c.json({ error: 'VALIDATION_ERROR', message: 'Letter message must be between 1 and 2000 characters.' }, 400);
    }
    const snap = await getCompanionSnapshot(db, compId);
    const res = await dropCaretakerLetterInBox(db, {
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
      companionName: snap?.profile.name ?? 'Companion',
      title: String(body.title ?? 'Note from Caretaker'),
      message,
    });
    await recordWorkosAuditEvent(db, {
      userId: c.get('userId'),
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
      action: 'box.letter_dropped',
      actorType: 'caretaker',
      targetType: 'box_mailbox',
      targetId: res.letter.fileName,
      metadata: { syncedToBox: res.syncedToBox },
    });
    return c.json(res, 201);
  });

  app.post('/api/vault/box/check-mailbox', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const snap = await getCompanionSnapshot(db, compId);
    const res = await companionCheckBoxMailbox(db, {
      userId: c.get('userId'),
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
      companionName: snap?.profile.name ?? 'Companion',
    });
    return c.json(res);
  });

  app.post('/api/vault/box/reading', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { title?: string; note?: string };
    const note = String(body.note ?? '').trim();
    if (!note || note.length > 2000) {
      return c.json({ error: 'VALIDATION_ERROR', message: 'Reading note must be between 1 and 2000 characters.' }, 400);
    }
    const snap = await getCompanionSnapshot(db, compId);
    const res = await dropReadingSatchelNoteInBox(db, {
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
      companionName: snap?.profile.name ?? 'Companion',
      title: String(body.title ?? 'Travel Wish Note'),
      note,
    });
    return c.json(res, 201);
  });

  app.post('/api/vault/box/chronicle', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      friendCompanionId?: string;
      friendName?: string;
    };
    const snap = await getCompanionSnapshot(db, compId);
    const res = await synthesizeBoxChronicle(db, {
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
      companionName: snap?.profile.name ?? 'Companion',
      friendCompanionId: body.friendCompanionId ? String(body.friendCompanionId) : undefined,
      friendName: body.friendName ? String(body.friendName) : undefined,
    });
    await recordWorkosAuditEvent(db, {
      userId: c.get('userId'),
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
      action: res.mode === 'shared_friendship_almanac' ? 'box.shared_almanac_authored' : 'box.field_report_authored',
      actorType: 'sprite_agent',
      targetType: 'box_vault',
      targetId: res.boxPath,
      metadata: {
        filesReadCount: res.filesReadCount,
        suggestedDestination: res.suggestedDestination.id,
        syncedToBox: res.syncedToBox,
      },
    });
    return c.json(res, 201);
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

  app.patch('/api/photos/:id', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const photoId = c.req.param('id');
    const body = (await c.req.json().catch(() => ({}))) as {
      hungOnWall?: boolean;
      imageDataUrl?: string;
    };
    const hasPin = typeof body.hungOnWall === 'boolean';
    const validImg =
      typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')
        ? body.imageDataUrl.slice(0, 2_500_000)
        : null;
    if (!hasPin && !validImg) {
      return c.json({ error: 'VALIDATION_ERROR', message: 'Provide hungOnWall or a valid imageDataUrl.' }, 400);
    }

    const sets: string[] = [];
    const params: unknown[] = [];
    if (hasPin) {
      params.push(body.hungOnWall);
      sets.push(`hung_on_wall = $${params.length}`);
    }
    if (validImg) {
      params.push(validImg);
      sets.push(`image_data_url = COALESCE(image_data_url, $${params.length})`);
    }
    params.push(photoId, compId);

    const updated = await db.query(
      `UPDATE companion_photos
       SET ${sets.join(', ')}
       WHERE id = $${params.length - 1} AND companion_id = $${params.length}
       RETURNING *`,
      params,
    );
    if (updated.rows.length === 0) {
      return c.json({ error: 'PHOTO_NOT_FOUND' }, 404);
    }
    return c.json({ photo: updated.rows[0] });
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
    const costCoins = getPhotoCaptureCost(source);

    let remainingCoins: number | null = null;
    try {
      await db.transaction(async (tx) => {
        if (costCoins > 0) {
          const coinRes = await tx.query<{ instance_id: string; quantity: number }>(
            `SELECT instance_id, quantity FROM inventory_items
             WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
            [compId],
          );
          const currentCoins = Number(coinRes.rows[0]?.quantity ?? 0);
          if (currentCoins < costCoins) {
            throw new Error(
              `INSUFFICIENT_COINS: You need ${costCoins} Star Coins to take this picture (you have ${currentCoins}).`,
            );
          }
          remainingCoins = currentCoins - costCoins;
          await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = NOW() WHERE instance_id = $2', [
            remainingCoins,
            coinRes.rows[0].instance_id,
          ]);
          await recordCoinLedgerEntry(
            tx,
            compId,
            -costCoins,
            remainingCoins,
            'photo_capture',
            source === 'player_photobooth'
              ? `Photo Booth postcard at ${destId}`
              : `Field Camera snapshot at ${destId}`,
          );
        }

        // If this is a real taken picture and there is a recent diary entry from the last 12h without a real camera photo,
        // pin it right into that diary entry automatically (otherwise leave NULL so the next diary entry pins it!).
        let targetDiaryId: string | null = null;
        if (imgUrl) {
          const recentDiaryRes = await tx.query<{ id: string }>(
            `SELECT d.id
             FROM diary_entries d
             WHERE d.companion_id = $1
               AND d.created_at > NOW() - INTERVAL '12 hours'
               AND NOT EXISTS (
                 SELECT 1 FROM companion_photos p
                 WHERE p.diary_entry_id = d.id AND p.image_data_url LIKE 'data:image/%'
               )
             ORDER BY d.created_at DESC
             LIMIT 1`,
            [compId],
          );
          targetDiaryId = recentDiaryRes.rows[0]?.id ?? null;
        }

        await tx.query(
          `INSERT INTO companion_photos
            (id, companion_id, source, destination_id, caption, friend_name, friend_species, image_data_url, diary_entry_id, hung_on_wall, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())`,
          [
            id,
            compId,
            source,
            destId,
            caption,
            body.friendName ?? null,
            body.friendSpecies ?? null,
            imgUrl,
            targetDiaryId,
            body.hungOnWall !== false,
          ],
        );
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to take photo';
      if (msg.startsWith('INSUFFICIENT_COINS')) {
        return c.json({ error: 'INSUFFICIENT_COINS', message: msg.replace(/^INSUFFICIENT_COINS:\s*/, '') }, 400);
      }
      return c.json({ error: 'PHOTO_ERROR', message: msg }, 400);
    }

    const [photosRes, invRes] = await Promise.all([
      db.query('SELECT * FROM companion_photos WHERE companion_id = $1 ORDER BY created_at DESC', [compId]),
      db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [compId]),
    ]);
    return c.json(
      { ok: true, id, costCoins, remainingCoins, photos: photosRes.rows, items: invRes.rows },
      201,
    );
  });
}
