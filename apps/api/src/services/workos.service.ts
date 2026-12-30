import crypto from 'node:crypto';
import { generateId, type DbClient } from '@piku/db';
import type { WorkosAuditRecord, WorkosIdentityStatus } from '@piku/shared';
import { recordConnectorCalls } from './memory-brain.service.js';

export interface WorkosConfig {
  clientId: string;
  apiKey: string;
  organizationId: string | null;
  redirectUri: string;
  webOrigin: string;
  configured: boolean;
}

export function loadWorkosConfigFromEnv(): WorkosConfig {
  const clientId = (process.env.WORKOS_CLIENT_ID || '').trim();
  const apiKey = (process.env.WORKOS_API_KEY || '').trim();
  const organizationId = (process.env.WORKOS_ORGANIZATION_ID || '').trim() || null;
  const apiBase = (process.env.API_BASE_URL || 'http://localhost:4000').replace(/\/+$/, '');
  const redirectUri = (process.env.WORKOS_REDIRECT_URI || `${apiBase}/api/auth/workos/callback`).trim();
  const webOrigin = (process.env.WEB_ORIGIN || 'http://localhost:5173').replace(/\/+$/, '');
  return {
    clientId,
    apiKey,
    organizationId,
    redirectUri,
    webOrigin,
    configured: Boolean(clientId && apiKey),
  };
}

export function buildWorkosAuthKitUrl(config: WorkosConfig, state?: string): string | null {
  if (!config.clientId) return null;
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    provider: 'authkit',
  });
  if (state) params.set('state', state);
  return `https://api.workos.com/user_management/authorize?${params.toString()}`;
}

export async function exchangeWorkosAuthCode(
  config: WorkosConfig,
  code: string,
): Promise<{
  ok: boolean;
  workosUserId?: string;
  email?: string;
  displayName?: string;
  errorMessage?: string;
}> {
  if (!config.configured) {
    return { ok: false, errorMessage: 'WORKOS_CLIENT_ID and WORKOS_API_KEY are not configured.' };
  }
  try {
    const res = await fetch('https://api.workos.com/user_management/authenticate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.apiKey,
        grant_type: 'authorization_code',
        code,
      }),
    });
    if (!res.ok) {
      const errText = (await res.text()).slice(0, 220);
      return { ok: false, errorMessage: `WorkOS authenticate HTTP ${res.status}: ${errText}` };
    }
    const data = (await res.json()) as {
      user?: { id?: string; email?: string; first_name?: string | null; last_name?: string | null };
    };
    const u = data.user;
    if (!u?.id || !u.email) {
      return { ok: false, errorMessage: 'WorkOS response missing user profile.' };
    }
    const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
    return {
      ok: true,
      workosUserId: u.id,
      email: u.email.toLowerCase(),
      displayName: fullName || u.email.split('@')[0],
    };
  } catch (err) {
    return { ok: false, errorMessage: err instanceof Error ? err.message : 'WorkOS authentication failed' };
  }
}

function mapAuditRow(row: Record<string, unknown>): WorkosAuditRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    companionId: row.companion_id ? String(row.companion_id) : null,
    action: String(row.action),
    actorType: row.actor_type as WorkosAuditRecord['actorType'],
    targetType: String(row.target_type),
    targetId: String(row.target_id),
    metadata: (row.metadata_json as Record<string, unknown>) ?? {},
    workosEventId: row.workos_event_id ? String(row.workos_event_id) : null,
    status: row.status as WorkosAuditRecord['status'],
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function recordWorkosAuditEvent(
  db: DbClient,
  params: {
    userId: string;
    userEmail?: string;
    companionId?: string | null;
    spriteId?: string;
    action: string;
    actorType: 'caretaker' | 'sprite_agent';
    targetType: string;
    targetId: string;
    metadata?: Record<string, unknown>;
  },
): Promise<WorkosAuditRecord> {
  const config = loadWorkosConfigFromEnv();
  const started = Date.now();
  const now = new Date().toISOString();
  const id = generateId('wka');
  let workosEventId: string | null = null;
  let status: WorkosAuditRecord['status'] = config.configured && config.organizationId ? 'fallback' : 'recorded';
  let errorMessage: string | null = null;

  if (config.apiKey && config.organizationId) {
    try {
      const idempKey = `piku_${id}`;
      // WorkOS Audit Logs metadata requires primitive string | number | boolean values only
      const flatMetadata: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(params.metadata ?? {})) {
        const cleanKey = k.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
        if (!cleanKey) continue;
        if (typeof v === 'string') flatMetadata[cleanKey] = v.slice(0, 480);
        else if (typeof v === 'number' || typeof v === 'boolean') flatMetadata[cleanKey] = v;
        else if (Array.isArray(v)) flatMetadata[cleanKey] = v.map(String).join(', ').slice(0, 480);
        else if (v !== null && v !== undefined) flatMetadata[cleanKey] = String(v).slice(0, 480);
      }
      const res = await fetch('https://api.workos.com/audit_logs/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
          'Idempotency-Key': idempKey,
        },
        body: JSON.stringify({
          organization_id: config.organizationId,
          event: {
            action: params.action,
            occurred_at: now,
            actor: {
              id: params.actorType === 'sprite_agent' ? (params.spriteId || 'sprite_agent') : params.userId,
              type: params.actorType,
              name: params.userEmail || params.userId,
              metadata: {},
            },
            targets: [
              {
                id: params.targetId,
                type: params.targetType,
                metadata: {},
              },
            ],
            context: {
              location: '127.0.0.1',
            },
            metadata: flatMetadata,
          },
        }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { id?: string };
        workosEventId = data.id || idempKey;
        status = 'synced_workos';
      } else {
        const errBody = (await res.text().catch(() => '')).slice(0, 220);
        errorMessage = `WorkOS Audit HTTP ${res.status}: ${errBody}`;
      }
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : 'WorkOS Audit network error';
    }
  }

  await db.query(
    `INSERT INTO workos_audit_events
      (id, user_id, companion_id, action, actor_type, target_type, target_id, metadata_json, workos_event_id, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11)`,
    [
      id,
      params.userId,
      params.companionId ?? null,
      params.action,
      params.actorType,
      params.targetType,
      params.targetId,
      JSON.stringify(params.metadata ?? {}),
      workosEventId,
      status,
      now,
    ],
  );

  if (params.companionId) {
    await recordConnectorCalls(db, [
      {
        id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
        companionId: params.companionId,
        spriteId: params.spriteId || 'local',
        provider: 'workos',
        connectionId: config.clientId || 'unconfigured',
        taskType: 'auth_audit',
        gatewayUrl: 'https://api.workos.com/audit_logs/events',
        model: params.action,
        status: status === 'synced_workos' ? 'success' : 'fallback',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage,
        createdAt: now,
      },
    ]);
  }

  return {
    id,
    userId: params.userId,
    companionId: params.companionId ?? null,
    action: params.action,
    actorType: params.actorType,
    targetType: params.targetType,
    targetId: params.targetId,
    metadata: params.metadata ?? {},
    workosEventId,
    status,
    createdAt: now,
  };
}

export async function getWorkosIdentityStatus(
  db: DbClient,
  params: {
    userId: string;
    companionId: string | null;
    spriteId: string;
  },
): Promise<WorkosIdentityStatus> {
  const config = loadWorkosConfigFromEnv();
  const [userRes, auditRes] = await Promise.all([
    db.query<{ email: string; workos_user_id: string | null; auth_provider: string | null }>(
      'SELECT email, workos_user_id, auth_provider FROM users WHERE id = $1',
      [params.userId],
    ),
    db.query<Record<string, unknown>>(
      'SELECT * FROM workos_audit_events WHERE user_id = $1 ORDER BY created_at DESC LIMIT 15',
      [params.userId],
    ),
  ]);

  const u = userRes.rows[0];
  const allowedConnectors: string[] = ['openrouter', 'pinecone', 'deepgram', 'box', 'workos'];
  const grantedScopes: string[] = [
    'companion:care',
    'memory:pinecone.namespace',
    'voice:deepgram.tts_stt',
    'vault:box.keepsakes',
    'audit:workos.delegated',
  ];

  return {
    configured: config.configured,
    provider: 'workos',
    clientId: config.clientId || 'unconfigured',
    organizationId: config.organizationId,
    redirectUri: config.redirectUri,
    authKitUrl: buildWorkosAuthKitUrl(config),
    linkedWorkosUserId: u?.workos_user_id ?? null,
    authProvider: u?.auth_provider === 'workos_authkit' ? 'workos_authkit' : 'local',
    agentBlueprint: {
      blueprintId: `bp_piku_${params.companionId ? params.companionId.slice(-8) : 'egg'}`,
      spriteId: params.spriteId || 'local',
      delegatedCaretakerEmail: u?.email ?? 'caretaker@piku.local',
      allowedConnectors,
      grantedScopes,
      zeroRawKeysOnSprite: true,
    },
    recentAuditEvents: auditRes.rows.map(mapAuditRow),
  };
}
