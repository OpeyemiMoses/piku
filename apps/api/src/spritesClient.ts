import type { RuntimeAssignment } from '@piku/shared';
import { generateId, type DbClient } from '@piku/db';

export interface SpritesControlPlaneConfig {
  token: string;
  apiBase: string;
  apiVersion: string;
  connectorProvider: string;
  connectorConnectionId: string | null;
}

export function loadSpritesControlConfig(): SpritesControlPlaneConfig {
  return {
    token: process.env.SPRITES_TOKEN || '',
    apiBase: (process.env.SPRITES_API_BASE || 'https://api.sprites.dev').replace(/\/+$/, ''),
    apiVersion: process.env.SPRITES_API_VERSION || '2026-12-01',
    connectorProvider: process.env.SPRITES_CONNECTOR_PROVIDER || 'openrouter',
    connectorConnectionId: process.env.SPRITES_CONNECTOR_CONNECTION_ID || null,
  };
}

export function sanitizeSpriteName(companionId: string): string {
  const short = companionId.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 16);
  return `piku-${short}`;
}

export async function provisionCompanionSprite(
  db: DbClient,
  companionId: string,
  config = loadSpritesControlConfig(),
): Promise<RuntimeAssignment> {
  // Idempotent lookup
  const existing = await db.query<{
    id: string;
    companion_id: string;
    sprite_name: string;
    sprite_id: string;
    mode: 'fly_sprite' | 'local_dev_fallback';
    status: RuntimeAssignment['status'];
    connector_provider: string;
    connector_connection_id: string | null;
    last_woken_at: string | null;
    last_success_at: string | null;
    last_error: string | null;
    created_at: string;
  }>('SELECT * FROM companion_runtime_assignments WHERE companion_id = $1', [companionId]);

  if (existing.rows.length > 0) {
    const r = existing.rows[0];
    return {
      id: r.id,
      companionId: r.companion_id,
      spriteName: r.sprite_name,
      spriteId: r.sprite_id,
      mode: r.mode,
      status: r.status,
      connectorProvider: r.connector_provider,
      connectorConnectionId: r.connector_connection_id,
      lastWokenAt: r.last_woken_at,
      lastSuccessAt: r.last_success_at,
      lastError: r.last_error,
      createdAt: r.created_at,
    };
  }

  const spriteName = sanitizeSpriteName(companionId);
  let mode: 'fly_sprite' | 'local_dev_fallback' = 'local_dev_fallback';
  let spriteId = `local_${spriteName}`;
  let status: RuntimeAssignment['status'] = 'ready';
  let lastError: string | null = null;

  const liveSpriteOverride = process.env.PIKU_LIVE_SPRITE_NAME;
  if (liveSpriteOverride && !config.token) {
    mode = 'fly_sprite';
    spriteId = liveSpriteOverride;
    status = 'sleeping';
  } else if (config.token) {
    try {
      const res = await fetch(`${config.apiBase}/v1/sprites/${spriteName}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${config.token}`,
          'Sprites-Api-Version': config.apiVersion,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: spriteName,
          labels: {
            app: 'piku',
            companion_id: companionId,
          },
        }),
      });
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { id?: string; name?: string };
        mode = 'fly_sprite';
        spriteId = body.id || body.name || spriteName;
        status = 'sleeping';
      } else {
        lastError = `Fly Sprites provision HTTP ${res.status}`;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Fly Sprites provision failed';
    }
  }

  const id = generateId('rt');
  const now = new Date().toISOString();
  await db.query(
    `INSERT INTO companion_runtime_assignments
      (id, companion_id, sprite_name, sprite_id, mode, status, connector_provider, connector_connection_id, last_error, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
     ON CONFLICT (companion_id) DO NOTHING`,
    [
      id,
      companionId,
      spriteName,
      spriteId,
      mode,
      status,
      config.connectorProvider,
      config.connectorConnectionId,
      lastError,
      now,
    ],
  );

  return {
    id,
    companionId,
    spriteName,
    spriteId,
    mode,
    status,
    connectorProvider: config.connectorProvider,
    connectorConnectionId: config.connectorConnectionId,
    lastWokenAt: null,
    lastSuccessAt: null,
    lastError,
    createdAt: now,
  };
}

export async function wakeFlySpriteForJob(params: {
  assignment: RuntimeAssignment;
  jobId: string;
  spriteToken: string;
  apiBaseUrl: string;
  config?: SpritesControlPlaneConfig;
}): Promise<{ dispatched: boolean; stdout?: string; error?: string }> {
  const config = params.config ?? loadSpritesControlConfig();
  if (params.assignment.mode !== 'fly_sprite' || !config.token) {
    return { dispatched: false };
  }

  const envPrefix = [
    `PIKU_API_BASE=${JSON.stringify(params.apiBaseUrl)}`,
    `PIKU_SPRITE_TOKEN=${JSON.stringify(params.spriteToken)}`,
    `PIKU_JOB_ID=${JSON.stringify(params.jobId)}`,
    `PIKU_SPRITE_ID=${JSON.stringify(params.assignment.spriteId)}`,
    `SPRITES_CONNECTOR_PROVIDER=${JSON.stringify(config.connectorProvider)}`,
    `SPRITES_CONNECTOR_CONNECTION_ID=${JSON.stringify(config.connectorConnectionId ?? '')}`,
  ].join(' ');

  try {
    const res = await fetch(`${config.apiBase}/v1/sprites/${params.assignment.spriteName}/exec`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Sprites-Api-Version': config.apiVersion,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        command: `${envPrefix} node /home/sprite/piku-runtime/dist/cli.js run-cycle`,
      }),
    });

    if (!res.ok) {
      return { dispatched: false, error: `Sprite exec HTTP ${res.status}: ${(await res.text()).slice(0, 200)}` };
    }
    const text = await res.text();
    return { dispatched: true, stdout: text };
  } catch (err) {
    return { dispatched: false, error: err instanceof Error ? err.message : 'Sprite exec failed' };
  }
}
