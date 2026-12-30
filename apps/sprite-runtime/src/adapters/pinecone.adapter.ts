import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  DESTINATIONS,
  type ConnectorCallRecord,
  type MemoryPatternInsight,
  type MemoryRecord,
  type SemanticMemoryHit,
} from '@piku/shared';

const execFileAsync = promisify(execFile);

export interface PineconeConnectorConfig {
  provider: 'pinecone';
  connectionId: string;
  gatewayBaseUrl: string;
  indexName: string;
  documentsIndexName?: string;
  embedModel: string;
  apiVersion: string;
  spriteExecName?: string;
  timeoutMs?: number;
}

export const WORLD_COLLECTIVE_NAMESPACE = 'world_collective';

export function loadPineconeConfigFromEnv(): PineconeConnectorConfig {
  return {
    provider: 'pinecone',
    connectionId: (process.env.SPRITES_PINECONE_CONNECTION_ID || '').trim(),
    gatewayBaseUrl: (
      process.env.SPRITES_CONNECTOR_GATEWAY_BASE || 'https://api.sprites.dev/v1/gateway'
    ).replace(/\/+$/, ''),
    indexName: (process.env.PINECONE_INDEX_NAME || 'piku-memories').trim(),
    documentsIndexName: (process.env.PINECONE_DOCUMENTS_INDEX || '').trim() || undefined,
    embedModel: (process.env.PINECONE_EMBED_MODEL || 'llama-text-embed-v2').trim(),
    apiVersion: (process.env.PINECONE_API_VERSION || '2026-10').trim(),
    spriteExecName: process.env.PIKU_LIVE_SPRITE_NAME || undefined,
    timeoutMs: 20_000,
  };
}

export function buildPineconeNamespace(companionId: string): string {
  const safe = companionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return `comp_${safe}`;
}

export function buildPineconeGatewayUrl(config: PineconeConnectorConfig, path: string): string {
  const cleanPath = path.replace(/^\/+/, '');
  const connId = config.connectionId || 'unconfigured';
  return `${config.gatewayBaseUrl}/${config.provider}/${connId}/${cleanPath}`;
}

interface GatewayResponse<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  errorMessage: string | null;
  latencyMs: number;
}

async function pineconeGatewayRequest<T = Record<string, unknown>>(params: {
  config: PineconeConnectorConfig;
  method: 'GET' | 'POST';
  path: string;
  body?: Record<string, unknown>;
  apiVersionOverride?: string;
}): Promise<GatewayResponse<T>> {
  const started = Date.now();
  const url = buildPineconeGatewayUrl(params.config, params.path);
  const apiVersion = params.apiVersionOverride ?? params.config.apiVersion;
  const serializedBody = params.body ? JSON.stringify(params.body) : undefined;

  // Notice: ZERO raw Pinecone API keys ever enter the Sprite or local app.
  // Fly.io Sprites Gateway authenticates the Sprite identity and injects the org-stored Pinecone key.
  if (params.config.spriteExecName) {
    try {
      let cmd: string;
      if (params.method === 'POST' && serializedBody !== undefined) {
        const b64 = Buffer.from(serializedBody, 'utf8').toString('base64');
        cmd = `echo ${b64} | base64 -d | curl -fsS -X POST '${url}' -H 'Content-Type: application/json' -H 'X-Pinecone-Api-Version: ${apiVersion}' --data-binary @-`;
      } else {
        cmd = `curl -fsS -X GET '${url}' -H 'X-Pinecone-Api-Version: ${apiVersion}'`;
      }
      const { stdout } = await execFileAsync(
        'sprite',
        ['exec', '-s', params.config.spriteExecName, '--', 'bash', '-c', cmd],
        { timeout: params.config.timeoutMs ?? 20_000, maxBuffer: 2 * 1024 * 1024 },
      );
      const latencyMs = Date.now() - started;
      const jsonStart = stdout.indexOf('{');
      const rawJson = jsonStart >= 0 ? stdout.slice(jsonStart) : stdout.trim();
      const parsed = rawJson ? (JSON.parse(rawJson) as T) : ({} as T);
      return { ok: true, status: 200, data: parsed, errorMessage: null, latencyMs };
    } catch (err) {
      return {
        ok: false,
        status: 502,
        data: null,
        errorMessage: err instanceof Error ? err.message : 'Live Sprite Pinecone gateway error',
        latencyMs: Date.now() - started,
      };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.config.timeoutMs ?? 15_000);
  try {
    const res = await fetch(url, {
      method: params.method,
      headers: {
        'Content-Type': 'application/json',
        'X-Pinecone-Api-Version': apiVersion,
      },
      body: serializedBody,
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      const errText = (await res.text()).slice(0, 260);
      return {
        ok: false,
        status: res.status,
        data: null,
        errorMessage: `Pinecone Gateway HTTP ${res.status}: ${errText}`,
        latencyMs,
      };
    }
    const data = (await res.json().catch(() => ({}))) as T;
    return { ok: true, status: res.status, data, errorMessage: null, latencyMs };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      errorMessage: err instanceof Error ? err.message : 'Pinecone gateway request failed',
      latencyMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function buildMemoryPassageText(memory: MemoryRecord): string {
  const destName = memory.destinationId
    ? DESTINATIONS[memory.destinationId]?.name ?? memory.destinationId
    : 'Home Sanctuary';
  const tagsText = memory.tags.length > 0 ? ` Tags: ${memory.tags.join(', ')}.` : '';
  const moodText = memory.emotionalContext ? ` Mood: ${memory.emotionalContext}.` : '';
  return `[${memory.category}] At ${destName}: ${memory.summary}${moodText}${tagsText}`;
}

// Local semantic TF + character trigram cosine fallback used cleanly when SPRITES_PINECONE_CONNECTION_ID
// is not yet configured in local dev or CI tests, ensuring deterministic semantic recall everywhere.
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'was', 'were', 'are', 'you',
  'your', 'about', 'what', 'when', 'where', 'into', 'they', 'their', 'just', 'like', 'very',
  'really', 'some', 'more', 'today', 'yesterday', 'remember', 'tell', 'did', 'does', 'how',
]);

function buildSparseSemanticVector(text: string): Map<string, number> {
  const clean = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  const tokens = clean.split(/\s+/).filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  const vec = new Map<string, number>();

  for (const tok of tokens) {
    vec.set(`w:${tok}`, (vec.get(`w:${tok}`) ?? 0) + 2.2);
    // Stem-like prefix for morphological matches (crafted/crafting, explored/exploring)
    if (tok.length >= 5) {
      const stem = tok.slice(0, 5);
      vec.set(`s:${stem}`, (vec.get(`s:${stem}`) ?? 0) + 1.4);
    }
    // Character 3-grams catch fuzzy typos and compound words (mosslight / moss)
    for (let i = 0; i <= tok.length - 3; i++) {
      const tri = tok.slice(i, i + 3);
      vec.set(`g:${tri}`, (vec.get(`g:${tri}`) ?? 0) + 0.45);
    }
  }
  // Word bigrams capture phrase meaning ("whisker cafe", "apple tart", "starlight arcade")
  for (let i = 0; i < tokens.length - 1; i++) {
    const bi = `${tokens[i]}_${tokens[i + 1]}`;
    vec.set(`b:${bi}`, (vec.get(`b:${bi}`) ?? 0) + 2.8);
  }
  return vec;
}

function cosineSparse(a: Map<string, number>, b: Map<string, number>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, va] of a) {
    normA += va * va;
    const vb = b.get(k);
    if (vb !== undefined) dot += va * vb;
  }
  for (const vb of b.values()) normB += vb * vb;
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export function localSemanticSearchMemories(params: {
  memories: MemoryRecord[];
  query: string;
  topK?: number;
  category?: string;
  destinationId?: string;
}): SemanticMemoryHit[] {
  const topK = params.topK ?? 6;
  const qVec = buildSparseSemanticVector(params.query);
  const nowMs = Date.now();

  const filtered = params.memories.filter((m) => {
    if (params.category && m.category !== params.category) return false;
    if (params.destinationId && m.destinationId !== params.destinationId) return false;
    return true;
  });

  return filtered
    .map((m) => {
      const passage = buildMemoryPassageText(m);
      const mVec = buildSparseSemanticVector(passage);
      const sim = cosineSparse(qVec, mVec);
      const ageDays = Math.max(0, (nowMs - new Date(m.occurredAt).getTime()) / (1000 * 60 * 60 * 24));
      const recency = Math.exp(-ageDays / 21);
      // Calibrated 0..1 semantic score combining vector match + importance + gentle recency
      const blended = Math.min(0.99, Math.max(0.05, sim * 0.78 + m.importance * 0.14 + recency * 0.08));
      return {
        memoryId: m.id,
        summary: m.summary,
        category: m.category,
        destinationId: m.destinationId,
        emotionalContext: m.emotionalContext,
        occurredAt: m.occurredAt,
        importance: m.importance,
        score: Math.round(blended * 1000) / 1000,
        source: 'local_semantic' as const,
        tags: m.tags,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

export async function embedTextsWithPinecone(params: {
  companionId: string;
  spriteId: string;
  texts: string[];
  inputType: 'passage' | 'query';
  config: PineconeConnectorConfig;
}): Promise<{
  ok: boolean;
  embeddings: number[][];
  record: ConnectorCallRecord;
}> {
  const started = Date.now();
  const gatewayUrl = buildPineconeGatewayUrl(params.config, 'embed');
  const recordBase = {
    id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
    companionId: params.companionId,
    spriteId: params.config.spriteExecName || params.spriteId,
    provider: 'pinecone',
    connectionId: params.config.connectionId || 'unconfigured',
    taskType: 'memory_embed' as const,
    gatewayUrl,
    model: params.config.embedModel,
    createdAt: new Date().toISOString(),
  };

  if (!params.config.connectionId) {
    return {
      ok: false,
      embeddings: [],
      record: {
        ...recordBase,
        status: 'fallback',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: 'SPRITES_PINECONE_CONNECTION_ID not configured; using local semantic memory vector fallback.',
      },
    };
  }

  const res = await pineconeGatewayRequest<{
    data?: Array<{ values?: number[] }>;
    usage?: { total_tokens?: number };
  }>({
    config: params.config,
    method: 'POST',
    path: 'embed',
    body: {
      model: params.config.embedModel,
      parameters: {
        input_type: params.inputType,
        truncate: 'END',
      },
      inputs: params.texts.map((text) => ({ text })),
    },
  });

  const embeddings = (res.data?.data ?? [])
    .map((d) => d.values ?? [])
    .filter((v) => v.length > 0);

  if (!res.ok || embeddings.length !== params.texts.length) {
    return {
      ok: false,
      embeddings: [],
      record: {
        ...recordBase,
        status: 'error',
        latencyMs: res.latencyMs,
        tokenUsage: null,
        errorMessage: res.errorMessage ?? `Unexpected embedding count (${embeddings.length}/${params.texts.length})`,
      },
    };
  }

  const totalTokens = res.data?.usage?.total_tokens ?? 0;
  return {
    ok: true,
    embeddings,
    record: {
      ...recordBase,
      status: 'success',
      latencyMs: res.latencyMs,
      tokenUsage: totalTokens > 0 ? { prompt: totalTokens, completion: 0, total: totalTokens } : null,
      errorMessage: null,
    },
  };
}

export async function upsertMemoriesToPinecone(params: {
  companionId: string;
  spriteId: string;
  memories: MemoryRecord[];
  config: PineconeConnectorConfig;
}): Promise<{
  ok: boolean;
  upsertedCount: number;
  namespace: string;
  records: ConnectorCallRecord[];
}> {
  const namespace = buildPineconeNamespace(params.companionId);
  const started = Date.now();
  const upsertPath = `indexes/${params.config.indexName}/vectors/upsert`;
  const gatewayUrl = buildPineconeGatewayUrl(params.config, upsertPath);

  if (params.memories.length === 0) {
    return { ok: true, upsertedCount: 0, namespace, records: [] };
  }

  const batch = params.memories.slice(0, 32);
  const texts = batch.map(buildMemoryPassageText);
  const embedRes = await embedTextsWithPinecone({
    companionId: params.companionId,
    spriteId: params.spriteId,
    texts,
    inputType: 'passage',
    config: params.config,
  });

  if (!embedRes.ok) {
    return {
      ok: false,
      upsertedCount: 0,
      namespace,
      records: [embedRes.record],
    };
  }

  const vectors = batch.map((mem, idx) => ({
    id: mem.id,
    values: embedRes.embeddings[idx],
    metadata: {
      companionId: mem.companionId,
      category: mem.category,
      destinationId: mem.destinationId ?? 'home',
      emotionalContext: mem.emotionalContext ?? 'calm',
      importance: mem.importance,
      occurredAt: mem.occurredAt,
      privacyScope: mem.privacyScope,
      tags: mem.tags.slice(0, 10),
      summary: mem.summary.slice(0, 500),
    },
  }));

  const upsertRes = await pineconeGatewayRequest<{ upsertedCount?: number }>({
    config: params.config,
    method: 'POST',
    path: upsertPath,
    body: { vectors, namespace },
  });

  const upsertRecord: ConnectorCallRecord = {
    id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
    companionId: params.companionId,
    spriteId: params.config.spriteExecName || params.spriteId,
    provider: 'pinecone',
    connectionId: params.config.connectionId || 'unconfigured',
    taskType: 'memory_upsert',
    gatewayUrl,
    model: `${params.config.indexName}/${namespace}`,
    status: upsertRes.ok ? 'success' : 'error',
    latencyMs: upsertRes.latencyMs || Date.now() - started,
    tokenUsage: null,
    errorMessage: upsertRes.errorMessage,
    createdAt: new Date().toISOString(),
  };

  return {
    ok: upsertRes.ok,
    upsertedCount: upsertRes.ok ? (upsertRes.data?.upsertedCount ?? vectors.length) : 0,
    namespace,
    records: [embedRes.record, upsertRecord],
  };
}

export async function queryMemoriesFromPinecone(params: {
  companionId: string;
  spriteId: string;
  query: string;
  fallbackMemories: MemoryRecord[];
  topK?: number;
  category?: string;
  destinationId?: string;
  config: PineconeConnectorConfig;
}): Promise<{
  hits: SemanticMemoryHit[];
  source: 'pinecone' | 'local_semantic';
  namespace: string;
  records: ConnectorCallRecord[];
}> {
  const topK = params.topK ?? 6;
  const namespace = buildPineconeNamespace(params.companionId);
  const queryPath = `indexes/${params.config.indexName}/query`;
  const gatewayUrl = buildPineconeGatewayUrl(params.config, queryPath);

  const embedRes = await embedTextsWithPinecone({
    companionId: params.companionId,
    spriteId: params.spriteId,
    texts: [params.query],
    inputType: 'query',
    config: params.config,
  });

  if (!embedRes.ok || embedRes.embeddings.length === 0) {
    const localHits = localSemanticSearchMemories({
      memories: params.fallbackMemories,
      query: params.query,
      topK,
      category: params.category,
      destinationId: params.destinationId,
    });
    return {
      hits: localHits,
      source: 'local_semantic',
      namespace,
      records: [embedRes.record],
    };
  }

  const filter: Record<string, unknown> = {};
  if (params.category) filter.category = { $eq: params.category };
  if (params.destinationId) filter.destinationId = { $eq: params.destinationId };

  const queryBody: Record<string, unknown> = {
    vector: embedRes.embeddings[0],
    topK,
    includeMetadata: true,
    namespace,
  };
  if (Object.keys(filter).length > 0) {
    queryBody.filter = filter;
  }

  const queryRes = await pineconeGatewayRequest<{
    matches?: Array<{
      id: string;
      score?: number;
      metadata?: Record<string, unknown>;
    }>;
  }>({
    config: params.config,
    method: 'POST',
    path: queryPath,
    body: queryBody,
  });

  const queryRecord: ConnectorCallRecord = {
    id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
    companionId: params.companionId,
    spriteId: params.config.spriteExecName || params.spriteId,
    provider: 'pinecone',
    connectionId: params.config.connectionId || 'unconfigured',
    taskType: 'memory_search',
    gatewayUrl,
    model: `${params.config.indexName}/${namespace}`,
    status: queryRes.ok ? 'success' : 'error',
    latencyMs: queryRes.latencyMs,
    tokenUsage: null,
    errorMessage: queryRes.errorMessage,
    createdAt: new Date().toISOString(),
  };

  if (!queryRes.ok) {
    const localHits = localSemanticSearchMemories({
      memories: params.fallbackMemories,
      query: params.query,
      topK,
      category: params.category,
      destinationId: params.destinationId,
    });
    return {
      hits: localHits,
      source: 'local_semantic',
      namespace,
      records: [embedRes.record, queryRecord],
    };
  }

  const memById = new Map(params.fallbackMemories.map((m) => [m.id, m]));
  const matches = queryRes.data?.matches ?? [];
  if (matches.length === 0 && params.fallbackMemories.length > 0) {
    // Index may not have been backfilled yet; provide graceful local semantic matches alongside Pinecone call record
    const localHits = localSemanticSearchMemories({
      memories: params.fallbackMemories,
      query: params.query,
      topK,
      category: params.category,
      destinationId: params.destinationId,
    });
    return {
      hits: localHits,
      source: 'local_semantic',
      namespace,
      records: [embedRes.record, queryRecord],
    };
  }

  const hits: SemanticMemoryHit[] = matches.map((m) => {
    const local = memById.get(m.id);
    const meta = m.metadata ?? {};
    const rawScore = Number(m.score ?? 0);
    const imp = local?.importance ?? Number(meta.importance ?? 0.5);
    const combined = Math.min(0.99, Math.max(0.05, rawScore * 0.84 + imp * 0.16));
    return {
      memoryId: m.id,
      summary: local?.summary ?? String(meta.summary ?? ''),
      category: local?.category ?? String(meta.category ?? 'event'),
      destinationId: local?.destinationId ?? (meta.destinationId ? String(meta.destinationId) : null),
      emotionalContext: local?.emotionalContext ?? (meta.emotionalContext ? String(meta.emotionalContext) : null),
      occurredAt: local?.occurredAt ?? String(meta.occurredAt ?? new Date().toISOString()),
      importance: imp,
      score: Math.round(combined * 1000) / 1000,
      source: 'pinecone' as const,
      tags: local?.tags ?? (Array.isArray(meta.tags) ? meta.tags.map(String) : []),
    };
  });

  return {
    hits,
    source: 'pinecone',
    namespace,
    records: [embedRes.record, queryRecord],
  };
}

export interface CollectiveSwarmTrace {
  id: string;
  companionId: string;
  companionName: string;
  speciesId: string;
  destinationId: string | null;
  category: string;
  summary: string;
  emotionalContext: string | null;
  tags: string[];
  occurredAt: string;
  importance: number;
}

export interface CollectiveSwarmHit {
  traceId: string;
  companionId: string;
  companionName: string;
  speciesId: string;
  destinationId: string | null;
  category: string;
  summary: string;
  emotionalContext: string | null;
  occurredAt: string;
  score: number;
  source: 'pinecone_swarm' | 'pinecone_documents_2026_10' | 'local_hybrid';
  tags: string[];
}

function lexicalKeywordScore(query: string, documentText: string): number {
  const qTokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s@_-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  if (qTokens.length === 0) return 0;
  const docLower = documentText.toLowerCase();
  let matched = 0;
  let exactPhraseBoost = docLower.includes(query.toLowerCase().trim()) && query.trim().length >= 4 ? 0.35 : 0;
  for (const tok of qTokens) {
    if (docLower.includes(tok)) matched += 1;
  }
  return Math.min(1, (matched / qTokens.length) * 0.8 + exactPhraseBoost);
}

/**
 * Publishes shareable (non-private) world discoveries and social traces into Pinecone's
 * global `world_collective` swarm slice so every companion's Sprite can learn from other pets.
 */
export async function upsertCollectiveTracesToPinecone(params: {
  companionId: string;
  spriteId: string;
  traces: CollectiveSwarmTrace[];
  config: PineconeConnectorConfig;
}): Promise<{
  ok: boolean;
  upsertedCount: number;
  namespace: string;
  records: ConnectorCallRecord[];
}> {
  const namespace = WORLD_COLLECTIVE_NAMESPACE;
  if (params.traces.length === 0) {
    return { ok: true, upsertedCount: 0, namespace, records: [] };
  }
  const batch = params.traces.slice(0, 24);
  const texts = batch.map((t) => {
    const destName = t.destinationId
      ? DESTINATIONS[t.destinationId as keyof typeof DESTINATIONS]?.name ?? t.destinationId
      : 'Sanctuary Village';
    return `[${t.category}] ${t.companionName} at ${destName}: ${t.summary} ${t.tags.join(' ')}`.trim();
  });

  const embedRes = await embedTextsWithPinecone({
    companionId: params.companionId,
    spriteId: params.spriteId,
    texts,
    inputType: 'passage',
    config: params.config,
  });

  if (!embedRes.ok) {
    return { ok: false, upsertedCount: 0, namespace, records: [embedRes.record] };
  }

  const upsertPath = `indexes/${params.config.indexName}/vectors/upsert`;
  const gatewayUrl = buildPineconeGatewayUrl(params.config, upsertPath);
  const vectors = batch.map((t, idx) => ({
    id: `swarm_${t.id}`,
    values: embedRes.embeddings[idx],
    metadata: {
      companionId: t.companionId,
      companionName: t.companionName,
      speciesId: t.speciesId,
      destinationId: t.destinationId ?? 'park',
      category: t.category,
      emotionalContext: t.emotionalContext ?? 'happy',
      occurredAt: t.occurredAt,
      importance: t.importance,
      tags: t.tags.slice(0, 10),
      summary: t.summary.slice(0, 500),
    },
  }));

  const upsertRes = await pineconeGatewayRequest<{ upsertedCount?: number }>({
    config: params.config,
    method: 'POST',
    path: upsertPath,
    body: { vectors, namespace },
  });

  const upsertRecord: ConnectorCallRecord = {
    id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
    companionId: params.companionId,
    spriteId: params.config.spriteExecName || params.spriteId,
    provider: 'pinecone',
    connectionId: params.config.connectionId || 'unconfigured',
    taskType: 'memory_upsert',
    gatewayUrl,
    model: `${params.config.indexName}/${namespace}`,
    status: upsertRes.ok ? 'success' : 'error',
    latencyMs: upsertRes.latencyMs,
    tokenUsage: null,
    errorMessage: upsertRes.errorMessage,
    createdAt: new Date().toISOString(),
  };

  return {
    ok: upsertRes.ok,
    upsertedCount: upsertRes.ok ? (upsertRes.data?.upsertedCount ?? vectors.length) : 0,
    namespace,
    records: [embedRes.record, upsertRecord],
  };
}

/**
 * Fan-out Dual-Layer Hybrid Search:
 * Runs parallel queries across (1) the companion's private slice (`comp_<id>`) with Hybrid RRF
 * (Pinecone dense vector + lexical BM25 fusion) and (2) the shared global `world_collective`
 * swarm namespace (plus Pinecone 2026-10 Documents API when a Documents index is configured).
 */
export async function querySwarmHybridMemories(params: {
  companionId: string;
  spriteId: string;
  query: string;
  scope?: 'personal' | 'collective' | 'hybrid';
  fallbackMemories: MemoryRecord[];
  fallbackCollectiveTraces: CollectiveSwarmTrace[];
  topK?: number;
  category?: string;
  destinationId?: string;
  config: PineconeConnectorConfig;
}): Promise<{
  personalHits: SemanticMemoryHit[];
  collectiveHits: CollectiveSwarmHit[];
  searchMode: 'pinecone_documents_2026_10' | 'pinecone_hybrid_swarm' | 'local_hybrid';
  namespace: string;
  collectiveNamespace: string;
  records: ConnectorCallRecord[];
}> {
  const scope = params.scope ?? 'hybrid';
  const topK = params.topK ?? 6;
  const personalNs = buildPineconeNamespace(params.companionId);
  const records: ConnectorCallRecord[] = [];

  const localCollectiveSearch = (): CollectiveSwarmHit[] => {
    const qVec = buildSparseSemanticVector(params.query);
    return params.fallbackCollectiveTraces
      .filter((t) => t.companionId !== params.companionId)
      .filter((t) => !params.destinationId || t.destinationId === params.destinationId)
      .map((t) => {
        const passage = `${t.companionName} ${t.destinationId ?? ''} ${t.summary} ${t.tags.join(' ')}`;
        const sem = cosineSparse(qVec, buildSparseSemanticVector(passage));
        const lex = lexicalKeywordScore(params.query, passage);
        const fused = Math.min(0.99, Math.max(0.08, sem * 0.58 + lex * 0.34 + t.importance * 0.08));
        return {
          traceId: t.id,
          companionId: t.companionId,
          companionName: t.companionName,
          speciesId: t.speciesId,
          destinationId: t.destinationId,
          category: t.category,
          summary: t.summary,
          emotionalContext: t.emotionalContext,
          occurredAt: t.occurredAt,
          score: Math.round(fused * 1000) / 1000,
          source: 'local_hybrid' as const,
          tags: t.tags,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  };

  // Optional native Pinecone 2026-10 Documents API Hybrid Search when PINECONE_DOCUMENTS_INDEX is configured
  if (params.config.connectionId && params.config.documentsIndexName) {
    const docPath = `indexes/${params.config.documentsIndexName}/namespaces/${WORLD_COLLECTIVE_NAMESPACE}/documents/search`;
    const docRes = await pineconeGatewayRequest<{
      result?: { hits?: Array<{ _id?: string; _score?: number; fields?: Record<string, unknown> }> };
    }>({
      config: params.config,
      method: 'POST',
      path: docPath,
      apiVersionOverride: '2026-10',
      body: {
        score_by: [{ fields: ['summary', 'tags'], query: params.query, type: 'text' }],
        top_k: topK,
      },
    });
    records.push({
      id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
      companionId: params.companionId,
      spriteId: params.config.spriteExecName || params.spriteId,
      provider: 'pinecone',
      connectionId: params.config.connectionId,
      taskType: 'memory_search',
      gatewayUrl: buildPineconeGatewayUrl(params.config, docPath),
      model: `${params.config.documentsIndexName}/documents_2026_10`,
      status: docRes.ok ? 'success' : 'error',
      latencyMs: docRes.latencyMs,
      tokenUsage: null,
      errorMessage: docRes.errorMessage,
      createdAt: new Date().toISOString(),
    });
    if (docRes.ok && (docRes.data?.result?.hits?.length ?? 0) > 0) {
      const docHits: CollectiveSwarmHit[] = (docRes.data?.result?.hits ?? []).map((h) => {
        const f = h.fields ?? {};
        return {
          traceId: String(h._id ?? crypto.randomUUID()),
          companionId: String(f.companionId ?? 'swarm'),
          companionName: String(f.companionName ?? 'Village Friend'),
          speciesId: String(f.speciesId ?? 'easter_bunny'),
          destinationId: f.destinationId ? String(f.destinationId) : null,
          category: String(f.category ?? 'world'),
          summary: String(f.summary ?? ''),
          emotionalContext: f.emotionalContext ? String(f.emotionalContext) : 'happy',
          occurredAt: String(f.occurredAt ?? new Date().toISOString()),
          score: Math.round(Math.min(0.99, Math.max(0.1, Number(h._score ?? 0.6))) * 1000) / 1000,
          source: 'pinecone_documents_2026_10',
          tags: Array.isArray(f.tags) ? f.tags.map(String) : [],
        };
      });
      const personal =
        scope === 'collective'
          ? { hits: [], records: [] as ConnectorCallRecord[] }
          : await queryMemoriesFromPinecone({
              companionId: params.companionId,
              spriteId: params.spriteId,
              query: params.query,
              fallbackMemories: params.fallbackMemories,
              topK,
              category: params.category,
              destinationId: params.destinationId,
              config: params.config,
            });
      records.push(...personal.records);
      return {
        personalHits: personal.hits,
        collectiveHits: docHits,
        searchMode: 'pinecone_documents_2026_10',
        namespace: personalNs,
        collectiveNamespace: WORLD_COLLECTIVE_NAMESPACE,
        records,
      };
    }
  }

  // Parallel fan-out: embed once, then query BOTH private slice + global world_collective slice concurrently!
  const embedRes = await embedTextsWithPinecone({
    companionId: params.companionId,
    spriteId: params.spriteId,
    texts: [params.query],
    inputType: 'query',
    config: params.config,
  });
  records.push(embedRes.record);

  if (!embedRes.ok || embedRes.embeddings.length === 0) {
    const personalLocal =
      scope === 'collective'
        ? []
        : localSemanticSearchMemories({
            memories: params.fallbackMemories,
            query: params.query,
            topK,
            category: params.category,
            destinationId: params.destinationId,
          }).map((h) => {
            const lex = lexicalKeywordScore(params.query, `${h.summary} ${h.tags.join(' ')}`);
            return { ...h, score: Math.round(Math.min(0.99, h.score * 0.72 + lex * 0.28) * 1000) / 1000 };
          });
    return {
      personalHits: personalLocal,
      collectiveHits: scope === 'personal' ? [] : localCollectiveSearch(),
      searchMode: 'local_hybrid',
      namespace: personalNs,
      collectiveNamespace: WORLD_COLLECTIVE_NAMESPACE,
      records,
    };
  }

  const queryVec = embedRes.embeddings[0];
  const queryPath = `indexes/${params.config.indexName}/query`;
  const personalFilter: Record<string, unknown> = {};
  if (params.category) personalFilter.category = { $eq: params.category };
  if (params.destinationId) personalFilter.destinationId = { $eq: params.destinationId };

  const collectiveFilter: Record<string, unknown> = {
    companionId: { $ne: params.companionId },
  };
  if (params.destinationId) collectiveFilter.destinationId = { $eq: params.destinationId };

  const [personalRes, collectiveRes] = await Promise.all([
    scope === 'collective'
      ? Promise.resolve(null)
      : pineconeGatewayRequest<{
          matches?: Array<{ id: string; score?: number; metadata?: Record<string, unknown> }>;
        }>({
          config: params.config,
          method: 'POST',
          path: queryPath,
          body: {
            vector: queryVec,
            topK: topK + 2,
            includeMetadata: true,
            namespace: personalNs,
            ...(Object.keys(personalFilter).length > 0 ? { filter: personalFilter } : {}),
          },
        }),
    scope === 'personal'
      ? Promise.resolve(null)
      : pineconeGatewayRequest<{
          matches?: Array<{ id: string; score?: number; metadata?: Record<string, unknown> }>;
        }>({
          config: params.config,
          method: 'POST',
          path: queryPath,
          body: {
            vector: queryVec,
            topK: topK + 2,
            includeMetadata: true,
            namespace: WORLD_COLLECTIVE_NAMESPACE,
            filter: collectiveFilter,
          },
        }),
  ]);

  if (personalRes) {
    records.push({
      id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
      companionId: params.companionId,
      spriteId: params.config.spriteExecName || params.spriteId,
      provider: 'pinecone',
      connectionId: params.config.connectionId || 'unconfigured',
      taskType: 'memory_search',
      gatewayUrl: buildPineconeGatewayUrl(params.config, queryPath),
      model: `${params.config.indexName}/${personalNs} (hybrid)`,
      status: personalRes.ok ? 'success' : 'error',
      latencyMs: personalRes.latencyMs,
      tokenUsage: null,
      errorMessage: personalRes.errorMessage,
      createdAt: new Date().toISOString(),
    });
  }
  if (collectiveRes) {
    records.push({
      id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
      companionId: params.companionId,
      spriteId: params.config.spriteExecName || params.spriteId,
      provider: 'pinecone',
      connectionId: params.config.connectionId || 'unconfigured',
      taskType: 'memory_search',
      gatewayUrl: buildPineconeGatewayUrl(params.config, queryPath),
      model: `${params.config.indexName}/${WORLD_COLLECTIVE_NAMESPACE} (swarm)`,
      status: collectiveRes.ok ? 'success' : 'error',
      latencyMs: collectiveRes.latencyMs,
      tokenUsage: null,
      errorMessage: collectiveRes.errorMessage,
      createdAt: new Date().toISOString(),
    });
  }

  const memById = new Map(params.fallbackMemories.map((m) => [m.id, m]));
  let personalHits: SemanticMemoryHit[] = [];
  if (scope !== 'collective') {
    const matches = personalRes?.ok ? (personalRes.data?.matches ?? []) : [];
    if (matches.length > 0) {
      personalHits = matches
        .map((m) => {
          const local = memById.get(m.id);
          const meta = m.metadata ?? {};
          const summary = local?.summary ?? String(meta.summary ?? '');
          const tags = local?.tags ?? (Array.isArray(meta.tags) ? meta.tags.map(String) : []);
          const denseScore = Number(m.score ?? 0);
          const lexScore = lexicalKeywordScore(params.query, `${summary} ${tags.join(' ')}`);
          const imp = local?.importance ?? Number(meta.importance ?? 0.5);
          // Hybrid fusion: 62% Pinecone dense semantic + 26% exact full-text lexical + 12% importance
          const fused = Math.min(0.99, Math.max(0.08, denseScore * 0.62 + lexScore * 0.26 + imp * 0.12));
          return {
            memoryId: m.id,
            summary,
            category: local?.category ?? String(meta.category ?? 'event'),
            destinationId: local?.destinationId ?? (meta.destinationId ? String(meta.destinationId) : null),
            emotionalContext: local?.emotionalContext ?? (meta.emotionalContext ? String(meta.emotionalContext) : null),
            occurredAt: local?.occurredAt ?? String(meta.occurredAt ?? new Date().toISOString()),
            importance: imp,
            score: Math.round(fused * 1000) / 1000,
            source: 'pinecone' as const,
            tags,
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);
    } else if (params.fallbackMemories.length > 0) {
      personalHits = localSemanticSearchMemories({
        memories: params.fallbackMemories,
        query: params.query,
        topK,
        category: params.category,
        destinationId: params.destinationId,
      });
    }
  }

  let collectiveHits: CollectiveSwarmHit[] = [];
  if (scope !== 'personal') {
    const cMatches = collectiveRes?.ok ? (collectiveRes.data?.matches ?? []) : [];
    if (cMatches.length > 0) {
      collectiveHits = cMatches
        .map((m) => {
          const meta = m.metadata ?? {};
          const summary = String(meta.summary ?? '');
          const tags = Array.isArray(meta.tags) ? meta.tags.map(String) : [];
          const denseScore = Number(m.score ?? 0);
          const lexScore = lexicalKeywordScore(params.query, `${summary} ${tags.join(' ')}`);
          const fused = Math.min(0.99, Math.max(0.08, denseScore * 0.66 + lexScore * 0.34));
          return {
            traceId: m.id,
            companionId: String(meta.companionId ?? 'swarm'),
            companionName: String(meta.companionName ?? 'Village Friend'),
            speciesId: String(meta.speciesId ?? 'easter_bunny'),
            destinationId: meta.destinationId ? String(meta.destinationId) : null,
            category: String(meta.category ?? 'world'),
            summary,
            emotionalContext: meta.emotionalContext ? String(meta.emotionalContext) : 'happy',
            occurredAt: String(meta.occurredAt ?? new Date().toISOString()),
            score: Math.round(fused * 1000) / 1000,
            source: 'pinecone_swarm' as const,
            tags,
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);
    } else {
      collectiveHits = localCollectiveSearch();
    }
  }

  return {
    personalHits,
    collectiveHits,
    searchMode: 'pinecone_hybrid_swarm',
    namespace: personalNs,
    collectiveNamespace: WORLD_COLLECTIVE_NAMESPACE,
    records,
  };
}

export function detectSemanticLifePatterns(memories: MemoryRecord[]): MemoryPatternInsight[] {
  if (memories.length === 0) return [];
  const patterns: MemoryPatternInsight[] = [];

  const destCounts = new Map<string, number>();
  const moodCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();

  for (const m of memories) {
    if (m.destinationId && m.destinationId !== 'home') {
      destCounts.set(m.destinationId, (destCounts.get(m.destinationId) ?? 0) + 1);
    }
    if (m.emotionalContext) {
      moodCounts.set(m.emotionalContext, (moodCounts.get(m.emotionalContext) ?? 0) + 1);
    }
    categoryCounts.set(m.category, (categoryCounts.get(m.category) ?? 0) + 1);
  }

  const topDest = [...destCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topDest && topDest[1] >= 2) {
    const destName = DESTINATIONS[topDest[0] as keyof typeof DESTINATIONS]?.name ?? topDest[0];
    patterns.push({
      id: `pat_dest_${topDest[0]}`,
      label: `Favorite Hangout: ${destName}`,
      detail: `${topDest[1]} cherished memories formed at ${destName}.`,
      count: topDest[1],
      category: 'destination',
    });
  }

  const topMood = [...moodCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topMood && topMood[1] >= 2) {
    patterns.push({
      id: `pat_mood_${topMood[0]}`,
      label: `Dominant Feeling: ${topMood[0]}`,
      detail: `Often feels ${topMood[0]} across ${topMood[1]} stored life moments.`,
      count: topMood[1],
      category: 'emotion',
    });
  }

  const socialCount = categoryCounts.get('social') ?? 0;
  if (socialCount >= 2) {
    patterns.push({
      id: 'pat_social',
      label: 'Social Butterfly',
      detail: `Shared ${socialCount} memorable friend encounters & visits.`,
      count: socialCount,
      category: 'social',
    });
  }

  const worldCount = categoryCounts.get('world') ?? 0;
  if (worldCount >= 2) {
    patterns.push({
      id: 'pat_world',
      label: 'Curiosity Explorer',
      detail: `Logged ${worldCount} world discoveries, outings & keepsakes in long-term memory.`,
      count: worldCount,
      category: 'world',
    });
  }

  return patterns.slice(0, 4);
}
