import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import type { ConnectorCallRecord } from '@piku/shared';

const execFileAsync = promisify(execFile);

function spriteExecWithStdin(
  spriteName: string,
  args: string[],
  stdinData: Buffer,
  timeoutMs = 30_000,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn('sprite', ['exec', '-s', spriteName, '--', ...args], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const outChunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    const timer = setTimeout(() => {
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
      reject(new Error(`Sprite exec timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    child.stdout.on('data', (c: Buffer) => outChunks.push(c));
    child.stderr.on('data', (c: Buffer) => errChunks.push(c));
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const stdout = Buffer.concat(outChunks).toString('utf8');
      const stderr = Buffer.concat(errChunks).toString('utf8');
      if (code === 0) resolve(stdout);
      else reject(new Error(stderr.trim() || `sprite exec exited with code ${code}`));
    });

    child.stdin.write(stdinData);
    child.stdin.end();
  });
}

export interface BoxConnectorConfig {
  provider: 'box';
  connectionId: string;
  gatewayBaseUrl: string;
  rootFolderName: string;
  spriteExecName?: string;
  timeoutMs?: number;
}

export function loadBoxConfigFromEnv(): BoxConnectorConfig {
  return {
    provider: 'box',
    connectionId: (process.env.SPRITES_BOX_CONNECTION_ID || '').trim(),
    gatewayBaseUrl: (
      process.env.SPRITES_CONNECTOR_GATEWAY_BASE || 'https://api.sprites.dev/v1/gateway'
    ).replace(/\/+$/, ''),
    rootFolderName: (process.env.BOX_VAULT_ROOT_FOLDER || 'PIKU').trim() || 'PIKU',
    spriteExecName: process.env.PIKU_LIVE_SPRITE_NAME || undefined,
    timeoutMs: 25_000,
  };
}

export function buildBoxGatewayUrl(config: BoxConnectorConfig, path: string): string {
  const cleanPath = path.replace(/^\/+/, '');
  const connId = config.connectionId || 'unconfigured';
  return `${config.gatewayBaseUrl}/${config.provider}/${connId}/${cleanPath}`;
}

export function sanitizeBoxFileName(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 96);
}

export function formatDiaryMarkdownForBox(params: {
  companionName: string;
  title: string;
  body: string;
  createdAt: string;
  entryType?: string;
  connectorUsed?: string | null;
}): string {
  const dateStr = new Date(params.createdAt).toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return [
    `# ${params.title}`,
    '',
    `- **Companion:** ${params.companionName}`,
    `- **Written:** ${dateStr}`,
    `- **Entry Type:** ${params.entryType || 'daily'}`,
    `- **Quill:** ${params.connectorUsed ? `Fly.io Sprite (${params.connectorUsed})` : 'Personal Companion Quill'}`,
    '',
    '---',
    '',
    params.body.trim(),
    '',
    `> *Archived automatically into your Box Keepsake Vault by PIKU on Fly.io Sprites.*`,
    '',
  ].join('\n');
}

interface BoxGatewayJsonResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  errorMessage: string | null;
  latencyMs: number;
}

async function boxGatewayJsonRequest<T = Record<string, unknown>>(params: {
  config: BoxConnectorConfig;
  method: 'GET' | 'POST';
  path: string;
  body?: Record<string, unknown>;
}): Promise<BoxGatewayJsonResult<T>> {
  const started = Date.now();
  const url = buildBoxGatewayUrl(params.config, params.path);
  const serialized = params.body ? JSON.stringify(params.body) : undefined;

  // Zero raw Box OAuth tokens inside Sprite or local backend: Fly.io Sprites Gateway injects credentials!
  if (params.config.spriteExecName) {
    try {
      const cmd =
        params.method === 'POST' && serialized
          ? `echo ${Buffer.from(serialized, 'utf8').toString('base64')} | base64 -d | curl -fsS -X POST '${url}' -H 'Content-Type: application/json' --data-binary @-`
          : `curl -fsS -X GET '${url}'`;
      const { stdout } = await execFileAsync(
        'sprite',
        ['exec', '-s', params.config.spriteExecName, '--', 'bash', '-c', cmd],
        { timeout: params.config.timeoutMs ?? 25_000, maxBuffer: 4 * 1024 * 1024 },
      );
      const idx = stdout.indexOf('{');
      const data = idx >= 0 ? (JSON.parse(stdout.slice(idx)) as T) : ({} as T);
      return { ok: true, status: 200, data, errorMessage: null, latencyMs: Date.now() - started };
    } catch (err) {
      return {
        ok: false,
        status: 502,
        data: null,
        errorMessage: err instanceof Error ? err.message : 'Live Sprite Box gateway error',
        latencyMs: Date.now() - started,
      };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.config.timeoutMs ?? 20_000);
  try {
    const res = await fetch(url, {
      method: params.method,
      headers: serialized ? { 'Content-Type': 'application/json' } : undefined,
      body: serialized,
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      const errText = (await res.text()).slice(0, 260);
      return {
        ok: false,
        status: res.status,
        data: null,
        errorMessage: `Box Gateway HTTP ${res.status}: ${errText}`,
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
      errorMessage: err instanceof Error ? err.message : 'Box gateway request failed',
      latencyMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function boxGatewayDownloadText(config: BoxConnectorConfig, fileId: string): Promise<{
  ok: boolean;
  text: string;
  errorMessage: string | null;
  latencyMs: number;
}> {
  const started = Date.now();
  const url = buildBoxGatewayUrl(config, `2.0/files/${encodeURIComponent(fileId)}/content`);
  if (config.spriteExecName) {
    try {
      const { stdout } = await execFileAsync(
        'sprite',
        ['exec', '-s', config.spriteExecName, '--', 'bash', '-c', `curl -fsSL '${url}'`],
        { timeout: config.timeoutMs ?? 25_000, maxBuffer: 2 * 1024 * 1024 },
      );
      return { ok: true, text: stdout, errorMessage: null, latencyMs: Date.now() - started };
    } catch (err) {
      return {
        ok: false,
        text: '',
        errorMessage: err instanceof Error ? err.message : 'Live Sprite Box download failed',
        latencyMs: Date.now() - started,
      };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs ?? 20_000);
  try {
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      return { ok: false, text: '', errorMessage: `Box download HTTP ${res.status}`, latencyMs };
    }
    const text = await res.text();
    return { ok: true, text, errorMessage: null, latencyMs };
  } catch (err) {
    return {
      ok: false,
      text: '',
      errorMessage: err instanceof Error ? err.message : 'Box download error',
      latencyMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}

// Strict Box multipart order: `attributes` part MUST precede `file` part!
// Routes through Fly.io Sprites Box upload path: `upload/files/content` (or `upload/files/<id>/content`).
export function buildBoxMultipartPayload(params: {
  fileName: string;
  parentFolderId: string;
  contentBuffer: Buffer;
  contentType: string;
  boundary?: string;
}): { body: Buffer; contentTypeHeader: string } {
  const boundary = params.boundary || `----PikuBoxBoundary${crypto.randomBytes(8).toString('hex')}`;
  const attrs = JSON.stringify({
    name: params.fileName,
    parent: { id: params.parentFolderId },
  });
  const head = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="attributes"\r\n` +
      `Content-Type: application/json\r\n\r\n` +
      `${attrs}\r\n` +
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="${params.fileName}"\r\n` +
      `Content-Type: ${params.contentType}\r\n\r\n`,
    'utf8',
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  return {
    body: Buffer.concat([head, params.contentBuffer, tail]),
    contentTypeHeader: `multipart/form-data; boundary=${boundary}`,
  };
}

async function ensureBoxSubfolder(
  config: BoxConnectorConfig,
  parentId: string,
  folderName: string,
): Promise<string | null> {
  const listRes = await boxGatewayJsonRequest<{
    entries?: Array<{ id: string; name: string; type: string }>;
  }>({
    config,
    method: 'GET',
    path: `2.0/folders/${encodeURIComponent(parentId)}/items?fields=id,name,type&limit=100`,
  });
  if (listRes.ok && listRes.data?.entries) {
    const found = listRes.data.entries.find(
      (e) => e.type === 'folder' && e.name.toLowerCase() === folderName.toLowerCase(),
    );
    if (found) return found.id;
  }

  const createRes = await boxGatewayJsonRequest<{ id?: string }>({
    config,
    method: 'POST',
    path: '2.0/folders',
    body: { name: folderName, parent: { id: parentId } },
  });
  if (createRes.ok && createRes.data?.id) {
    return createRes.data.id;
  }
  return null;
}

export async function ensureCompanionBoxFolders(
  config: BoxConnectorConfig,
  companionName: string,
): Promise<{
  ok: boolean;
  rootId: string | null;
  companionFolderId: string | null;
  diariesId: string | null;
  photosId: string | null;
  mailboxId: string | null;
  readingId: string | null;
  chroniclesId: string | null;
  sharedId: string | null;
}> {
  const safeComp = sanitizeBoxFileName(companionName || 'Companion');
  const rootId = await ensureBoxSubfolder(config, '0', config.rootFolderName);
  if (!rootId) {
    return {
      ok: false,
      rootId: null,
      companionFolderId: null,
      diariesId: null,
      photosId: null,
      mailboxId: null,
      readingId: null,
      chroniclesId: null,
      sharedId: null,
    };
  }
  const [companionFolderId, sharedId] = await Promise.all([
    ensureBoxSubfolder(config, rootId, safeComp),
    ensureBoxSubfolder(config, rootId, 'Shared'),
  ]);
  if (!companionFolderId) {
    return {
      ok: false,
      rootId,
      companionFolderId: null,
      diariesId: null,
      photosId: null,
      mailboxId: null,
      readingId: null,
      chroniclesId: null,
      sharedId,
    };
  }
  const [diariesId, photosId, mailboxId, readingId, chroniclesId] = await Promise.all([
    ensureBoxSubfolder(config, companionFolderId, 'Diaries'),
    ensureBoxSubfolder(config, companionFolderId, 'Photos'),
    ensureBoxSubfolder(config, companionFolderId, 'Mailbox'),
    ensureBoxSubfolder(config, companionFolderId, 'Reading'),
    ensureBoxSubfolder(config, companionFolderId, 'Chronicles'),
  ]);
  return {
    ok: Boolean(diariesId && photosId && mailboxId),
    rootId,
    companionFolderId,
    diariesId,
    photosId,
    mailboxId,
    readingId,
    chroniclesId,
    sharedId,
  };
}

export type BoxVaultFolderName = 'Diaries' | 'Photos' | 'Mailbox' | 'Reading' | 'Chronicles' | 'Shared';

export async function uploadFileToBoxVault(params: {
  companionId: string;
  spriteId: string;
  companionName: string;
  folder: BoxVaultFolderName;
  fileName: string;
  contentBuffer: Buffer;
  contentType: string;
  config: BoxConnectorConfig;
}): Promise<{
  ok: boolean;
  boxFileId: string | null;
  record: ConnectorCallRecord;
}> {
  const started = Date.now();
  const uploadPath = 'upload/files/content';
  const gatewayUrl = buildBoxGatewayUrl(params.config, uploadPath);
  const safeFile = sanitizeBoxFileName(params.fileName);
  const folderPathDisplay =
    params.folder === 'Shared'
      ? `${params.config.rootFolderName}/Shared/${safeFile}`
      : `${params.config.rootFolderName}/${sanitizeBoxFileName(params.companionName)}/${params.folder}/${safeFile}`;

  const recordBase = {
    id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
    companionId: params.companionId,
    spriteId: params.config.spriteExecName || params.spriteId,
    provider: 'box',
    connectionId: params.config.connectionId || 'unconfigured',
    taskType: 'vault_sync' as const,
    gatewayUrl,
    model: folderPathDisplay,
    createdAt: new Date().toISOString(),
  };

  if (!params.config.connectionId) {
    return {
      ok: false,
      boxFileId: null,
      record: {
        ...recordBase,
        status: 'fallback',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: 'SPRITES_BOX_CONNECTION_ID not configured; saved locally in Keepsake Vault mirror.',
      },
    };
  }

  const folders = await ensureCompanionBoxFolders(params.config, params.companionName);
  const targetFolderId =
    params.folder === 'Diaries'
      ? folders.diariesId
      : params.folder === 'Photos'
        ? folders.photosId
        : params.folder === 'Mailbox'
          ? folders.mailboxId
          : params.folder === 'Reading'
            ? folders.readingId
            : params.folder === 'Chronicles'
              ? folders.chroniclesId
              : folders.sharedId;

  if (!targetFolderId) {
    return {
      ok: false,
      boxFileId: null,
      record: {
        ...recordBase,
        status: 'error',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: 'Could not locate or create PIKU Vault folders inside Box.',
      },
    };
  }

  // Check if file already exists in target folder so we upload a new version instead of 409 conflict
  const listRes = await boxGatewayJsonRequest<{
    entries?: Array<{ id: string; name: string; type: string }>;
  }>({
    config: params.config,
    method: 'GET',
    path: `2.0/folders/${encodeURIComponent(targetFolderId)}/items?fields=id,name,type&limit=100`,
  });
  const existingFile = listRes.data?.entries?.find(
    (e) => e.type === 'file' && e.name.toLowerCase() === safeFile.toLowerCase(),
  );

  const effectivePath = existingFile
    ? `upload/files/${encodeURIComponent(existingFile.id)}/content`
    : uploadPath;
  const effectiveUrl = buildBoxGatewayUrl(params.config, effectivePath);
  const mp = buildBoxMultipartPayload({
    fileName: safeFile,
    parentFolderId: targetFolderId,
    contentBuffer: params.contentBuffer,
    contentType: params.contentType,
  });

  if (params.config.spriteExecName) {
    try {
      // Pipe multipart binary directly via stdin so large PNG Polaroids never hit shell ARG_MAX limits!
      const stdout = await spriteExecWithStdin(
        params.config.spriteExecName,
        ['curl', '-fsS', '-X', 'POST', effectiveUrl, '-H', `Content-Type: ${mp.contentTypeHeader}`, '--data-binary', '@-'],
        mp.body,
        params.config.timeoutMs ?? 30_000,
      );
      const idx = stdout.indexOf('{');
      const parsed = idx >= 0 ? (JSON.parse(stdout.slice(idx)) as { entries?: Array<{ id: string }> }) : {};
      const boxFileId = parsed.entries?.[0]?.id ?? existingFile?.id ?? null;
      return {
        ok: Boolean(boxFileId),
        boxFileId,
        record: {
          ...recordBase,
          gatewayUrl: effectiveUrl,
          status: boxFileId ? 'success' : 'error',
          latencyMs: Date.now() - started,
          tokenUsage: null,
          errorMessage: boxFileId ? null : 'Box upload returned no file entry.',
        },
      };
    } catch (err) {
      return {
        ok: false,
        boxFileId: null,
        record: {
          ...recordBase,
          gatewayUrl: effectiveUrl,
          status: 'error',
          latencyMs: Date.now() - started,
          tokenUsage: null,
          errorMessage: err instanceof Error ? err.message : 'Live Sprite Box upload failed',
        },
      };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.config.timeoutMs ?? 25_000);
  try {
    const res = await fetch(effectiveUrl, {
      method: 'POST',
      headers: { 'Content-Type': mp.contentTypeHeader },
      body: new Uint8Array(mp.body),
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      const errText = (await res.text()).slice(0, 260);
      return {
        ok: false,
        boxFileId: null,
        record: {
          ...recordBase,
          gatewayUrl: effectiveUrl,
          status: 'error',
          latencyMs,
          tokenUsage: null,
          errorMessage: `Box Upload HTTP ${res.status}: ${errText}`,
        },
      };
    }
    const data = (await res.json().catch(() => ({}))) as { entries?: Array<{ id: string }> };
    const boxFileId = data.entries?.[0]?.id ?? existingFile?.id ?? null;
    return {
      ok: Boolean(boxFileId),
      boxFileId,
      record: {
        ...recordBase,
        gatewayUrl: effectiveUrl,
        status: boxFileId ? 'success' : 'error',
        latencyMs,
        tokenUsage: null,
        errorMessage: boxFileId ? null : 'Box upload returned empty response.',
      },
    };
  } catch (err) {
    return {
      ok: false,
      boxFileId: null,
      record: {
        ...recordBase,
        gatewayUrl: effectiveUrl,
        status: 'error',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: err instanceof Error ? err.message : 'Box upload error',
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function readMailboxLettersFromBox(params: {
  companionId: string;
  spriteId: string;
  companionName: string;
  config: BoxConnectorConfig;
}): Promise<{
  ok: boolean;
  letters: Array<{ boxFileId: string; fileName: string; content: string }>;
  record: ConnectorCallRecord;
}> {
  const started = Date.now();
  const gatewayUrl = buildBoxGatewayUrl(params.config, '2.0/folders/0/items');
  const recordBase = {
    id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
    companionId: params.companionId,
    spriteId: params.config.spriteExecName || params.spriteId,
    provider: 'box',
    connectionId: params.config.connectionId || 'unconfigured',
    taskType: 'vault_read' as const,
    gatewayUrl,
    model: `${params.config.rootFolderName}/${sanitizeBoxFileName(params.companionName)}/Mailbox`,
    createdAt: new Date().toISOString(),
  };

  if (!params.config.connectionId) {
    return {
      ok: false,
      letters: [],
      record: {
        ...recordBase,
        status: 'fallback',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: 'SPRITES_BOX_CONNECTION_ID not configured; checking local Mailbox letters.',
      },
    };
  }

  const folders = await ensureCompanionBoxFolders(params.config, params.companionName);
  if (!folders.mailboxId) {
    return {
      ok: false,
      letters: [],
      record: {
        ...recordBase,
        status: 'error',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: 'Could not open Mailbox folder in Box.',
      },
    };
  }

  const listRes = await boxGatewayJsonRequest<{
    entries?: Array<{ id: string; name: string; type: string; size?: number }>;
  }>({
    config: params.config,
    method: 'GET',
    path: `2.0/folders/${encodeURIComponent(folders.mailboxId)}/items?fields=id,name,type,size&limit=30`,
  });

  if (!listRes.ok) {
    return {
      ok: false,
      letters: [],
      record: {
        ...recordBase,
        status: 'error',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: listRes.errorMessage,
      },
    };
  }

  const textEntries = (listRes.data?.entries ?? []).filter(
    (e) =>
      e.type === 'file' &&
      /\.(txt|md)$/i.test(e.name) &&
      !e.name.toLowerCase().startsWith('reply_') &&
      (e.size ?? 0) < 64_000,
  );

  const letters: Array<{ boxFileId: string; fileName: string; content: string }> = [];
  for (const entry of textEntries.slice(0, 6)) {
    const dl = await boxGatewayDownloadText(params.config, entry.id);
    if (dl.ok && dl.text.trim().length > 0) {
      letters.push({
        boxFileId: entry.id,
        fileName: entry.name,
        content: dl.text.trim().slice(0, 2000),
      });
    }
  }

  return {
    ok: true,
    letters,
    record: {
      ...recordBase,
      gatewayUrl: buildBoxGatewayUrl(params.config, `2.0/folders/${folders.mailboxId}/items`),
      status: 'success',
      latencyMs: Date.now() - started,
      tokenUsage: null,
      errorMessage: null,
    },
  };
}

/**
 * Reads multiple real text/markdown documents from any Box folder (`Reading`, `Diaries`, `Chronicles`, or `Shared`)
 * so the companion Sprite can reason across real Box files and write back synthesized chronicles.
 */
export async function readBoxFolderDocuments(params: {
  companionId: string;
  spriteId: string;
  companionName: string;
  folder: 'Diaries' | 'Mailbox' | 'Reading' | 'Chronicles' | 'Shared';
  maxFiles?: number;
  config: BoxConnectorConfig;
}): Promise<{
  ok: boolean;
  documents: Array<{ boxFileId: string; fileName: string; content: string }>;
  record: ConnectorCallRecord;
}> {
  const started = Date.now();
  const maxFiles = Math.max(1, Math.min(10, params.maxFiles ?? 6));
  const folderPathDisplay =
    params.folder === 'Shared'
      ? `${params.config.rootFolderName}/Shared`
      : `${params.config.rootFolderName}/${sanitizeBoxFileName(params.companionName)}/${params.folder}`;

  const recordBase = {
    id: `conn_${crypto.randomUUID().replace(/-/g, '')}`,
    companionId: params.companionId,
    spriteId: params.config.spriteExecName || params.spriteId,
    provider: 'box',
    connectionId: params.config.connectionId || 'unconfigured',
    taskType: 'vault_read' as const,
    gatewayUrl: buildBoxGatewayUrl(params.config, '2.0/folders/0/items'),
    model: folderPathDisplay,
    createdAt: new Date().toISOString(),
  };

  if (!params.config.connectionId) {
    return {
      ok: false,
      documents: [],
      record: {
        ...recordBase,
        status: 'fallback',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: 'SPRITES_BOX_CONNECTION_ID not configured; using local vault mirror.',
      },
    };
  }

  const folders = await ensureCompanionBoxFolders(params.config, params.companionName);
  const targetFolderId =
    params.folder === 'Diaries'
      ? folders.diariesId
      : params.folder === 'Mailbox'
        ? folders.mailboxId
        : params.folder === 'Reading'
          ? folders.readingId
          : params.folder === 'Chronicles'
            ? folders.chroniclesId
            : folders.sharedId;

  if (!targetFolderId) {
    return {
      ok: false,
      documents: [],
      record: {
        ...recordBase,
        status: 'error',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: `Could not open ${params.folder} folder in Box.`,
      },
    };
  }

  const listRes = await boxGatewayJsonRequest<{
    entries?: Array<{ id: string; name: string; type: string; size?: number }>;
  }>({
    config: params.config,
    method: 'GET',
    path: `2.0/folders/${encodeURIComponent(targetFolderId)}/items?fields=id,name,type,size&limit=40`,
  });

  if (!listRes.ok) {
    return {
      ok: false,
      documents: [],
      record: {
        ...recordBase,
        status: 'error',
        latencyMs: Date.now() - started,
        tokenUsage: null,
        errorMessage: listRes.errorMessage,
      },
    };
  }

  const readable = (listRes.data?.entries ?? []).filter(
    (e) => e.type === 'file' && /\.(md|txt|csv|json)$/i.test(e.name) && (e.size ?? 0) < 96_000,
  );
  const documents: Array<{ boxFileId: string; fileName: string; content: string }> = [];
  for (const entry of readable.slice(0, maxFiles)) {
    const dl = await boxGatewayDownloadText(params.config, entry.id);
    if (dl.ok && dl.text.trim().length > 0) {
      documents.push({
        boxFileId: entry.id,
        fileName: entry.name,
        content: dl.text.trim().slice(0, 2600),
      });
    }
  }

  return {
    ok: true,
    documents,
    record: {
      ...recordBase,
      gatewayUrl: buildBoxGatewayUrl(params.config, `2.0/folders/${targetFolderId}/items`),
      status: 'success',
      latencyMs: Date.now() - started,
      tokenUsage: null,
      errorMessage: null,
    },
  };
}
