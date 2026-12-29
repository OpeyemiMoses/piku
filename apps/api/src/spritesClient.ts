import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RuntimeAssignment } from '@piku/shared';
import { generateId, type DbClient } from '@piku/db';

export interface SpritesControlPlaneConfig {
  token: string;
  apiBase: string;
  apiVersion: string;
  connectorProvider: string;
  connectorConnectionId: string | null;
}

const REMOTE_RUNTIME_DIR = '/home/sprite/piku-runtime';
const REMOTE_BUNDLE_PATH = `${REMOTE_RUNTIME_DIR}/bundle.mjs`;
const REMOTE_LEGACY_CLI_PATH = `${REMOTE_RUNTIME_DIR}/apps/sprite-runtime/dist/cli.js`;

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

export function resolveLocalSpriteBundlePath(): string | null {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    process.env.PIKU_SPRITE_BUNDLE_PATH || '',
    path.resolve(here, '../../sprite-runtime/dist/bundle.mjs'),
    path.resolve(here, '../../../sprite-runtime/dist/bundle.mjs'),
    path.resolve(process.cwd(), 'apps/sprite-runtime/dist/bundle.mjs'),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * Uploads the self-contained @piku/sprite-runtime bundle.mjs onto a Fly.io Sprite
 * so newly provisioned per-companion Sprites can run `run-cycle` immediately with
 * zero missing workspace dependencies.
 */
export async function bootstrapFlySpriteRuntime(
  spriteName: string,
  config = loadSpritesControlConfig(),
): Promise<{ ok: boolean; bytes?: number; error?: string }> {
  if (!config.token) return { ok: false, error: 'SPRITES_TOKEN not configured' };
  const bundlePath = resolveLocalSpriteBundlePath();
  if (!bundlePath) {
    return { ok: false, error: 'Local sprite-runtime dist/bundle.mjs not found; run npm run build --workspace=@piku/sprite-runtime' };
  }

  try {
    const raw = fs.readFileSync(bundlePath);
    const b64 = raw.toString('base64');
    // Write in safe 48KB chunks so shell command length stays comfortably within limits
    const chunkSize = 48_000;
    const totalChunks = Math.ceil(b64.length / chunkSize);

    for (let i = 0; i < totalChunks; i++) {
      const slice = b64.slice(i * chunkSize, (i + 1) * chunkSize);
      const redir = i === 0 ? '>' : '>>';
      const cmd =
        i === 0
          ? `mkdir -p ${REMOTE_RUNTIME_DIR} && printf '%s' '${slice}' ${redir} ${REMOTE_RUNTIME_DIR}/bundle.b64`
          : `printf '%s' '${slice}' ${redir} ${REMOTE_RUNTIME_DIR}/bundle.b64`;
      const res = await fetch(`${config.apiBase}/v1/sprites/${spriteName}/exec`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.token}`,
          'Sprites-Api-Version': config.apiVersion,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ command: cmd }),
      });
      if (!res.ok) {
        return { ok: false, error: `Bootstrap chunk ${i + 1}/${totalChunks} HTTP ${res.status}` };
      }
    }

    const finalize = await fetch(`${config.apiBase}/v1/sprites/${spriteName}/exec`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Sprites-Api-Version': config.apiVersion,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        command: `base64 -d ${REMOTE_RUNTIME_DIR}/bundle.b64 > ${REMOTE_BUNDLE_PATH} && rm -f ${REMOTE_RUNTIME_DIR}/bundle.b64 && chmod +x ${REMOTE_BUNDLE_PATH}`,
      }),
    });
    if (!finalize.ok) {
      return { ok: false, error: `Bootstrap finalize HTTP ${finalize.status}` };
    }
    return { ok: true, bytes: raw.length };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Sprite bootstrap failed' };
  }
}

/**
 * Destroys a provisioned Fly.io Sprite via the Sprites Control Plane API
 * (invoked cleanly on account deletion per Spec §17.2).
 */
export async function deleteFlySprite(
  spriteName: string,
  config = loadSpritesControlConfig(),
): Promise<{ deleted: boolean; status?: number; error?: string }> {
  if (!config.token) return { deleted: false, error: 'SPRITES_TOKEN not configured' };
  try {
    const res = await fetch(`${config.apiBase}/v1/sprites/${encodeURIComponent(spriteName)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Sprites-Api-Version': config.apiVersion,
      },
    });
    if (res.ok || res.status === 404) {
      return { deleted: true, status: res.status };
    }
    return { deleted: false, status: res.status, error: `Sprite delete HTTP ${res.status}` };
  } catch (err) {
    return { deleted: false, error: err instanceof Error ? err.message : 'Sprite delete failed' };
  }
}

export async function cleanupUserSprites(
  db: DbClient,
  userId: string,
  config = loadSpritesControlConfig(),
): Promise<Array<{ spriteName: string; deleted: boolean; error?: string }>> {
  const res = await db.query<{ sprite_name: string; mode: string }>(
    `SELECT ra.sprite_name, ra.mode
     FROM companion_runtime_assignments ra
     JOIN companions c ON c.id = ra.companion_id
     WHERE c.owner_user_id = $1`,
    [userId],
  );
  const results: Array<{ spriteName: string; deleted: boolean; error?: string }> = [];
  for (const row of res.rows) {
    if (row.mode === 'fly_sprite' && config.token) {
      const del = await deleteFlySprite(row.sprite_name, config);
      results.push({ spriteName: row.sprite_name, deleted: del.deleted, error: del.error });
    } else {
      results.push({ spriteName: row.sprite_name, deleted: true });
    }
  }
  return results;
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

        // Auto-bootstrap self-contained runtime bundle onto the newly provisioned Sprite!
        const boot = await bootstrapFlySpriteRuntime(spriteName, config);
        if (!boot.ok) {
          lastError = `Sprite created; bootstrap note: ${boot.error}`;
        }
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

  // Support both newly bootstrapped self-contained bundle.mjs and legacy monorepo path cleanly
  const runCmd = `if [ -f ${REMOTE_BUNDLE_PATH} ]; then ${envPrefix} node ${REMOTE_BUNDLE_PATH} run-cycle; elif [ -f ${REMOTE_LEGACY_CLI_PATH} ]; then ${envPrefix} node ${REMOTE_LEGACY_CLI_PATH} run-cycle; else echo "PIKU_RUNTIME_MISSING" >&2; exit 127; fi`;

  try {
    let res = await fetch(`${config.apiBase}/v1/sprites/${params.assignment.spriteName}/exec`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Sprites-Api-Version': config.apiVersion,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ command: runCmd }),
    });

    let text = await res.text();
    // Self-heal once if the Sprite doesn't have bundle.mjs installed yet!
    if (!res.ok && text.includes('PIKU_RUNTIME_MISSING')) {
      const boot = await bootstrapFlySpriteRuntime(params.assignment.spriteName, config);
      if (boot.ok) {
        res = await fetch(`${config.apiBase}/v1/sprites/${params.assignment.spriteName}/exec`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.token}`,
            'Sprites-Api-Version': config.apiVersion,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ command: `${envPrefix} node ${REMOTE_BUNDLE_PATH} run-cycle` }),
        });
        text = await res.text();
      }
    }

    if (!res.ok) {
      return { dispatched: false, error: `Sprite exec HTTP ${res.status}: ${text.slice(0, 200)}` };
    }
    return { dispatched: true, stdout: text };
  } catch (err) {
    return { dispatched: false, error: err instanceof Error ? err.message : 'Sprite exec failed' };
  }
}
