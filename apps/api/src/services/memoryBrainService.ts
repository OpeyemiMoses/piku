import type { DbClient } from '@piku/db';
import {
  type ConnectorCallRecord,
  type DestinationId,
  type MemoryRecord,
  type PineconeMemoryStatus,
  type SemanticMemoryHit,
} from '@piku/shared';
import {
  buildPineconeGatewayUrl,
  buildPineconeNamespace,
  detectSemanticLifePatterns,
  loadPineconeConfigFromEnv,
  queryMemoriesFromPinecone,
  upsertMemoriesToPinecone,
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
