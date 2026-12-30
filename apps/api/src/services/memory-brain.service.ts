import type { DbClient } from '@piku/db';
import {
  type ConnectorCallRecord,
  type DestinationId,
  type MemoryRecord,
  type PineconeMemoryStatus,
  type SemanticMemoryHit,
} from '@piku/shared';
import {
  WORLD_COLLECTIVE_NAMESPACE,
  buildPineconeGatewayUrl,
  buildPineconeNamespace,
  detectSemanticLifePatterns,
  loadPineconeConfigFromEnv,
  queryMemoriesFromPinecone,
  querySwarmHybridMemories,
  upsertCollectiveTracesToPinecone,
  upsertMemoriesToPinecone,
  type CollectiveSwarmHit,
  type CollectiveSwarmTrace,
} from '@piku/sprite-runtime';

function mapMemoryRow(row: Record<string, unknown>, companionId: string): MemoryRecord {
  return {
    id: String(row.id),
    companionId,
    category: row.category as MemoryRecord['category'],
    sourceEventIds: (row.source_event_ids as string[]) ?? [],
    occurredAt: new Date(String(row.occurred_at)).toISOString(),
    participants: (row.participants as string[]) ?? [],
    destinationId: row.destination_id ? (String(row.destination_id) as DestinationId) : null,
    summary: String(row.summary),
    emotionalContext: row.emotional_context as MemoryRecord['emotionalContext'],
    importance: Number(row.importance ?? 0.5),
    confidence: Number(row.confidence ?? 0.85),
    tags: (row.tags as string[]) ?? [],
    privacyScope: (row.privacy_scope as MemoryRecord['privacyScope']) ?? 'owner_private',
    retentionClass: (row.retention_class as MemoryRecord['retentionClass']) ?? 'standard',
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function recordConnectorCalls(db: DbClient, records: ConnectorCallRecord[]): Promise<void> {
  for (const rec of records) {
    try {
      await db.query(
        `INSERT INTO connector_call_records
          (id, companion_id, sprite_id, provider, connection_id, task_type, gateway_url, model, status, latency_ms, token_usage_json, error_message, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13)
         ON CONFLICT (id) DO NOTHING`,
        [
          rec.id,
          rec.companionId,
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
    } catch {
      // Telemetry write failures must never break companion gameplay
    }
  }
}

export async function loadCompanionMemories(
  db: DbClient,
  companionId: string,
  limit = 150,
): Promise<MemoryRecord[]> {
  const res = await db.query<Record<string, unknown>>(
    'SELECT * FROM companion_memories WHERE companion_id = $1 ORDER BY occurred_at DESC LIMIT $2',
    [companionId, limit],
  );
  return res.rows.map((r) => mapMemoryRow(r, companionId));
}

export async function syncMemoriesToPinecone(
  db: DbClient,
  companionId: string,
  spriteId: string,
  specificMemories?: MemoryRecord[],
): Promise<{
  ok: boolean;
  configured: boolean;
  syncedCount: number;
  totalAttempted: number;
  namespace: string;
  records: ConnectorCallRecord[];
}> {
  const config = loadPineconeConfigFromEnv();
  const namespace = buildPineconeNamespace(companionId);
  const targetMemories = specificMemories ?? (await loadCompanionMemories(db, companionId, 160));

  if (targetMemories.length === 0) {
    return {
      ok: true,
      configured: Boolean(config.connectionId),
      syncedCount: 0,
      totalAttempted: 0,
      namespace,
      records: [],
    };
  }

  let totalSynced = 0;
  let allOk = true;
  const allRecords: ConnectorCallRecord[] = [];

  for (let i = 0; i < targetMemories.length; i += 32) {
    const chunk = targetMemories.slice(i, i + 32);
    const res = await upsertMemoriesToPinecone({
      companionId,
      spriteId,
      memories: chunk,
      config,
    });
    allRecords.push(...res.records);
    if (res.ok) {
      totalSynced += res.upsertedCount;
    } else {
      allOk = false;
      // If unconfigured fallback, stop after first chunk to avoid redundant fallback records
      if (!config.connectionId) break;
    }
  }

  // Also publish non-private world discoveries & social hangout traces into the global `world_collective` swarm slice
  const compRow = await db.query<{ name: string; species_id: string }>(
    'SELECT name, species_id FROM companions WHERE id = $1',
    [companionId],
  );
  const compName = compRow.rows[0]?.name ?? 'Companion';
  const compSpecies = compRow.rows[0]?.species_id ?? 'easter_bunny';
  const shareableTraces: CollectiveSwarmTrace[] = targetMemories
    .filter((m) => m.privacyScope !== 'owner_private' || m.category === 'world' || m.category === 'social')
    .filter((m) => !m.tags.includes('caretaker_note'))
    .slice(0, 20)
    .map((m) => ({
      id: m.id,
      companionId,
      companionName: compName,
      speciesId: compSpecies,
      destinationId: m.destinationId,
      category: m.category,
      summary: m.summary,
      emotionalContext: m.emotionalContext ?? 'happy',
      tags: m.tags,
      occurredAt: m.occurredAt,
      importance: m.importance,
    }));

  if (shareableTraces.length > 0 && config.connectionId) {
    const swarmRes = await upsertCollectiveTracesToPinecone({
      companionId,
      spriteId,
      traces: shareableTraces,
      config,
    });
    allRecords.push(...swarmRes.records);
  }

  await recordConnectorCalls(db, allRecords);

  return {
    ok: allOk,
    configured: Boolean(config.connectionId),
    syncedCount: totalSynced,
    totalAttempted: targetMemories.length,
    namespace,
    records: allRecords,
  };
}

export function indexMemoriesInBackground(
  db: DbClient,
  companionId: string,
  spriteId: string,
  memories: MemoryRecord[],
): void {
  const config = loadPineconeConfigFromEnv();
  if (!config.connectionId || memories.length === 0) return;
  void syncMemoriesToPinecone(db, companionId, spriteId, memories).catch(() => {});
}

export async function recallSemanticMemories(
  db: DbClient,
  companionId: string,
  spriteId: string,
  query: string,
  options?: {
    topK?: number;
    category?: string;
    destinationId?: string;
    preloadedMemories?: MemoryRecord[];
  },
): Promise<{
  hits: SemanticMemoryHit[];
  memories: MemoryRecord[];
  source: 'pinecone' | 'local_semantic';
  namespace: string;
  records: ConnectorCallRecord[];
}> {
  const config = loadPineconeConfigFromEnv();
  const fallbackMemories = options?.preloadedMemories ?? (await loadCompanionMemories(db, companionId, 160));
  const res = await queryMemoriesFromPinecone({
    companionId,
    spriteId,
    query,
    fallbackMemories,
    topK: options?.topK ?? 5,
    category: options?.category,
    destinationId: options?.destinationId,
    config,
  });

  await recordConnectorCalls(db, res.records);

  const memById = new Map(fallbackMemories.map((m) => [m.id, m]));
  const memories: MemoryRecord[] = res.hits.map((h) => {
    const existing = memById.get(h.memoryId);
    if (existing) return existing;
    return {
      id: h.memoryId,
      companionId,
      category: h.category as MemoryRecord['category'],
      sourceEventIds: [],
      occurredAt: h.occurredAt,
      participants: [],
      destinationId: (h.destinationId as DestinationId | null) ?? null,
      summary: h.summary,
      emotionalContext: (h.emotionalContext as MemoryRecord['emotionalContext']) ?? 'happy',
      importance: h.importance,
      confidence: 0.9,
      tags: h.tags,
      privacyScope: 'owner_private',
      retentionClass: 'standard',
      createdAt: h.occurredAt,
    };
  });

  return {
    hits: res.hits,
    memories,
    source: res.source,
    namespace: res.namespace,
    records: res.records,
  };
}

export async function getMemoryBrainStatus(
  db: DbClient,
  companionId: string,
): Promise<{
  status: PineconeMemoryStatus;
  recentCalls: Array<Record<string, unknown>>;
}> {
  const config = loadPineconeConfigFromEnv();
  const namespace = buildPineconeNamespace(companionId);

  const [memories, callsRes, syncCountRes] = await Promise.all([
    loadCompanionMemories(db, companionId, 160),
    db.query<Record<string, unknown>>(
      `SELECT * FROM connector_call_records
       WHERE companion_id = $1 AND provider = 'pinecone'
       ORDER BY created_at DESC LIMIT 12`,
      [companionId],
    ),
    db.query<{ cnt: string; last_at: string | null }>(
      `SELECT COUNT(*)::text AS cnt, MAX(created_at)::text AS last_at
       FROM connector_call_records
       WHERE companion_id = $1 AND provider = 'pinecone' AND task_type = 'memory_upsert' AND status = 'success'`,
      [companionId],
    ),
  ]);

  const patterns = detectSemanticLifePatterns(memories);
  const successfulUpserts = Number(syncCountRes.rows[0]?.cnt ?? 0);
  const lastSyncedAt = syncCountRes.rows[0]?.last_at
    ? new Date(syncCountRes.rows[0].last_at).toISOString()
    : null;

  return {
    status: {
      configured: Boolean(config.connectionId),
      provider: 'pinecone',
      connectionId: config.connectionId || 'unconfigured',
      indexName: config.indexName,
      embedModel: config.embedModel,
      namespace,
      gatewayUrlPreview: buildPineconeGatewayUrl(config, `indexes/${config.indexName}/query`),
      totalMemories: memories.length,
      syncedMemories: config.connectionId && successfulUpserts > 0 ? memories.length : 0,
      lastSyncedAt,
      patterns,
    },
    recentCalls: callsRes.rows,
  };
}

export async function loadCollectiveWorldTraces(
  db: DbClient,
  excludeCompanionId: string,
  limit = 90,
): Promise<CollectiveSwarmTrace[]> {
  const res = await db.query<Record<string, unknown>>(
    `SELECT m.id, m.companion_id, m.category, m.destination_id, m.summary, m.emotional_context,
            m.tags, m.occurred_at, m.importance, c.name AS companion_name, c.species_id
     FROM companion_memories m
     JOIN companions c ON c.id = m.companion_id
     JOIN users u ON u.id = c.owner_user_id
     LEFT JOIN user_settings us ON us.user_id = u.id
     WHERE m.companion_id <> $1
       AND c.owner_user_id NOT LIKE 'seed_%'
       AND COALESCE(us.presence_visibility, 'public') <> 'private'
       AND m.category IN ('world', 'social', 'milestone')
     ORDER BY m.occurred_at DESC
     LIMIT $2`,
    [excludeCompanionId, limit],
  );
  return res.rows.map((r) => ({
    id: String(r.id),
    companionId: String(r.companion_id),
    companionName: String(r.companion_name ?? 'Village Friend'),
    speciesId: String(r.species_id ?? 'easter_bunny'),
    destinationId: r.destination_id ? String(r.destination_id) : null,
    category: String(r.category ?? 'world'),
    summary: String(r.summary ?? ''),
    emotionalContext: r.emotional_context ? String(r.emotional_context) : 'happy',
    tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
    occurredAt: new Date(String(r.occurred_at)).toISOString(),
    importance: Number(r.importance ?? 0.55),
  }));
}

export async function recallSwarmHybridMemories(
  db: DbClient,
  companionId: string,
  spriteId: string,
  query: string,
  options?: {
    scope?: 'personal' | 'collective' | 'hybrid';
    topK?: number;
    category?: string;
    destinationId?: string;
    preloadedMemories?: MemoryRecord[];
  },
): Promise<{
  personalHits: SemanticMemoryHit[];
  collectiveHits: CollectiveSwarmHit[];
  memories: MemoryRecord[];
  searchMode: 'pinecone_documents_2026_10' | 'pinecone_hybrid_swarm' | 'local_hybrid';
  namespace: string;
  collectiveNamespace: string;
  records: ConnectorCallRecord[];
}> {
  const config = loadPineconeConfigFromEnv();
  const [fallbackMemories, fallbackCollectiveTraces] = await Promise.all([
    options?.preloadedMemories ? Promise.resolve(options.preloadedMemories) : loadCompanionMemories(db, companionId, 160),
    options?.scope === 'personal' ? Promise.resolve([]) : loadCollectiveWorldTraces(db, companionId, 90),
  ]);

  const res = await querySwarmHybridMemories({
    companionId,
    spriteId,
    query,
    scope: options?.scope ?? 'hybrid',
    fallbackMemories,
    fallbackCollectiveTraces,
    topK: options?.topK ?? 6,
    category: options?.category,
    destinationId: options?.destinationId,
    config,
  });

  await recordConnectorCalls(db, res.records);

  const memById = new Map(fallbackMemories.map((m) => [m.id, m]));
  const memories: MemoryRecord[] = res.personalHits.map((h) => {
    const existing = memById.get(h.memoryId);
    if (existing) return existing;
    return {
      id: h.memoryId,
      companionId,
      category: h.category as MemoryRecord['category'],
      sourceEventIds: [],
      occurredAt: h.occurredAt,
      participants: [],
      destinationId: (h.destinationId as DestinationId | null) ?? null,
      summary: h.summary,
      emotionalContext: (h.emotionalContext as MemoryRecord['emotionalContext']) ?? 'happy',
      importance: h.importance,
      confidence: 0.9,
      tags: h.tags,
      privacyScope: 'owner_private',
      retentionClass: 'standard',
      createdAt: h.occurredAt,
    };
  });

  return {
    personalHits: res.personalHits,
    collectiveHits: res.collectiveHits,
    memories,
    searchMode: res.searchMode,
    namespace: res.namespace,
    collectiveNamespace: WORLD_COLLECTIVE_NAMESPACE,
    records: res.records,
  };
}

export interface KindredSpiritMatch {
  companionId: string;
  companionName: string;
  speciesId: string;
  ownerName: string;
  ownerUsername: string;
  compatibilityScore: number;
  sharedHangouts: string[];
  sharedVibes: string[];
  highlightMemory: string;
  isFriend: boolean;
}

export async function findKindredSpirits(
  db: DbClient,
  companionId: string,
  limit = 5,
): Promise<{
  matches: KindredSpiritMatch[];
  basedOnMemoriesCount: number;
}> {
  const myMemories = await loadCompanionMemories(db, companionId, 80);
  const myDestSet = new Set(myMemories.map((m) => m.destinationId).filter(Boolean) as string[]);
  const myTagSet = new Set(
    myMemories.flatMap((m) => [...m.tags, m.emotionalContext ?? '']).filter((t) => t && t.length >= 2),
  );

  const [othersRes, relRes] = await Promise.all([
    db.query<Record<string, unknown>>(
      `SELECT c.id, c.name, c.species_id, u.display_name, u.username
       FROM companions c
       JOIN users u ON u.id = c.owner_user_id
       LEFT JOIN user_settings us ON us.user_id = u.id
       WHERE c.id <> $1
         AND c.owner_user_id NOT LIKE 'seed_%'
         AND COALESCE(us.presence_visibility, 'public') <> 'private'
       ORDER BY u.last_seen_at DESC NULLS LAST, c.created_at DESC
       LIMIT 30`,
      [companionId],
    ),
    db.query<{ other_companion_id: string }>(
      `SELECT CASE WHEN companion_a_id = $1 THEN companion_b_id ELSE companion_a_id END AS other_companion_id
       FROM companion_relationships
       WHERE (companion_a_id = $1 OR companion_b_id = $1)
         AND stage IN ('friend', 'close_friend')`,
      [companionId],
    ),
  ]);

  const friendIds = new Set(relRes.rows.map((r) => String(r.other_companion_id)));
  const matches: KindredSpiritMatch[] = [];

  for (const row of othersRes.rows) {
    const otherId = String(row.id);
    const otherMemories = await loadCompanionMemories(db, otherId, 45);
    const otherDestSet = new Set(otherMemories.map((m) => m.destinationId).filter(Boolean) as string[]);
    const otherTagSet = new Set(
      otherMemories.flatMap((m) => [...m.tags, m.emotionalContext ?? '']).filter((t) => t && t.length >= 2),
    );

    const sharedHangouts = [...myDestSet].filter((d) => otherDestSet.has(d) && d !== 'home');
    const sharedVibes = [...myTagSet]
      .filter((t) => otherTagSet.has(t) && !['chat', 'caretaker_note', 'home'].includes(t))
      .slice(0, 4);

    const destOverlap = sharedHangouts.length / Math.max(1, new Set([...myDestSet, ...otherDestSet]).size);
    const vibeOverlap = sharedVibes.length / Math.max(1, Math.min(8, new Set([...myTagSet, ...otherTagSet]).size));
    const scorePct = Math.round(Math.min(98, Math.max(58, 56 + destOverlap * 28 + vibeOverlap * 22)));
    const topMem =
      otherMemories.find((m) => m.category === 'world' || m.category === 'social') ?? otherMemories[0] ?? null;

    matches.push({
      companionId: otherId,
      companionName: String(row.name ?? 'Friend'),
      speciesId: String(row.species_id ?? 'easter_bunny'),
      ownerName: String(row.display_name ?? 'Owner'),
      ownerUsername: String(row.username ?? String(row.display_name ?? 'owner').toLowerCase().replace(/[^a-z0-9_]/g, '')),
      compatibilityScore: scorePct,
      sharedHangouts,
      sharedVibes,
      highlightMemory: topMem?.summary ?? 'Loves wandering through the cozy worlds around Sanctuary Village.',
      isFriend: friendIds.has(otherId),
    });
  }

  matches.sort((a, b) => b.compatibilityScore - a.compatibilityScore);
  return {
    matches: matches.slice(0, limit),
    basedOnMemoriesCount: myMemories.length,
  };
}
