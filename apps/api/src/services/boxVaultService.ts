import { generateId, type DbClient } from '@piku/db';
import type { BoxVaultFileRecord, BoxVaultStatus, MemoryRecord } from '@piku/shared';
import {
  buildBoxGatewayUrl,
  formatDiaryMarkdownForBox,
  loadBoxConfigFromEnv,
  readMailboxLettersFromBox,
  sanitizeBoxFileName,
  uploadFileToBoxVault,
} from '@piku/sprite-runtime';
import { indexMemoriesInBackground, recordConnectorCalls } from './memoryBrainService.js';

function mapVaultRow(row: Record<string, unknown>): BoxVaultFileRecord {
  return {
    id: String(row.id),
    companionId: String(row.companion_id),
    folder: row.folder as BoxVaultFileRecord['folder'],
    fileName: String(row.file_name),
    boxFileId: row.box_file_id ? String(row.box_file_id) : null,
    sourceType: row.source_type as BoxVaultFileRecord['sourceType'],
    sourceRefId: row.source_ref_id ? String(row.source_ref_id) : null,
    contentPreview: String(row.content_preview ?? ''),
    syncedToBox: Boolean(row.synced_to_box),
    readByCompanion: Boolean(row.read_by_companion),
    companionReaction: row.companion_reaction ? String(row.companion_reaction) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function buildCompanionLetterReaction(companionName: string, letterTitle: string, letterBody: string): string {
  const lower = letterBody.toLowerCase();
  const snippet = letterBody.replace(/\s+/g, ' ').trim().slice(0, 95);
  if (/(love|miss|proud|hug|sweet|best)/.test(lower)) {
    return `Aww, I found your letter "${letterTitle}" in my Box mailbox and read it twice! Hearing "${snippet}" made my whole day warm and cozy. I tucked it right into my favorite memories!`;
  }
  if (/(trip|travel|work|busy|away|soon|back)/.test(lower)) {
    return `Got your note "${letterTitle}" in my mailbox! No rush at all while you are busy, I will keep exploring and saving stories for when we hang out next!`;
  }
  if (/(snack|food|pie|ramen|coffee|tea|pancake|cake|bakery)/.test(lower)) {
    return `Ooh, your letter "${letterTitle}" got my tummy rumbling! Reading "${snippet}" made me want to grab a cozy treat at Whisker Cafe later!`;
  }
  return `I just opened your letter "${letterTitle}" from our Box mailbox! Thank you for writing "${snippet}" to me, I saved it in my long-term memory so I will never forget it!`;
}

export async function getBoxVaultStatus(
  db: DbClient,
  companionId: string,
  companionName: string,
): Promise<{ status: BoxVaultStatus; recentCalls: Array<Record<string, unknown>> }> {
  const config = loadBoxConfigFromEnv();
  const safeComp = sanitizeBoxFileName(companionName || 'Companion');
  const vaultPath = `/${config.rootFolderName}/${safeComp}/`;

  const [filesRes, callsRes] = await Promise.all([
    db.query<Record<string, unknown>>(
      'SELECT * FROM box_vault_files WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 60',
      [companionId],
    ),
    db.query<Record<string, unknown>>(
      `SELECT * FROM connector_call_records
       WHERE companion_id = $1 AND provider = 'box'
       ORDER BY created_at DESC LIMIT 12`,
      [companionId],
    ),
  ]);

  const files = filesRes.rows.map(mapVaultRow);
  const archivedDiaries = files.filter((f) => f.folder === 'Diaries').length;
  const archivedPhotos = files.filter((f) => f.folder === 'Photos').length;
  const mailboxLetters = files.filter((f) => f.folder === 'Mailbox' && f.sourceType === 'caretaker_letter').length;
  const unreadLetters = files.filter(
    (f) => f.folder === 'Mailbox' && f.sourceType === 'caretaker_letter' && !f.readByCompanion,
  ).length;
  const lastSyncedFile = files.find((f) => f.syncedToBox);

  return {
    status: {
      configured: Boolean(config.connectionId),
      provider: 'box',
      connectionId: config.connectionId || 'unconfigured',
      rootFolderName: config.rootFolderName,
      vaultPath,
      gatewayUrlPreview: buildBoxGatewayUrl(config, 'upload/files/content'),
      archivedDiaries,
      archivedPhotos,
      mailboxLetters,
      unreadLetters,
      lastSyncedAt: lastSyncedFile?.createdAt ?? null,
      files,
    },
    recentCalls: callsRes.rows,
  };
}

export async function archiveScrapbookToBox(
  db: DbClient,
  params: {
    companionId: string;
    spriteId: string;
    companionName: string;
  },
): Promise<{
  ok: boolean;
  configured: boolean;
  archivedDiaries: number;
  archivedPhotos: number;
  syncedToBoxCount: number;
  vaultPath: string;
}> {
  const config = loadBoxConfigFromEnv();
  const safeComp = sanitizeBoxFileName(params.companionName || 'Companion');
  const vaultPath = `/${config.rootFolderName}/${safeComp}/`;

  const [diariesRes, photosRes] = await Promise.all([
    db.query<Record<string, unknown>>(
      'SELECT id, title, body, entry_type, connector_used, created_at FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 12',
      [params.companionId],
    ),
    db.query<Record<string, unknown>>(
      `SELECT id, destination_id, caption, image_data_url, created_at
       FROM companion_photos
       WHERE companion_id = $1 AND image_data_url IS NOT NULL
       ORDER BY created_at DESC LIMIT 8`,
      [params.companionId],
    ),
  ]);

  let archivedDiaries = 0;
  let archivedPhotos = 0;
  let syncedToBoxCount = 0;
  let loggedFallbackOnce = false;

  for (const row of diariesRes.rows) {
    const entryId = String(row.id);
    const title = String(row.title ?? 'Journal Page');
    const body = String(row.body ?? '');
    const createdAt = new Date(String(row.created_at)).toISOString();
    const dateTag = createdAt.slice(0, 10);
    const fileName = sanitizeBoxFileName(`${dateTag}_${title.slice(0, 36)}_${entryId.slice(-5)}.md`);
    const markdown = formatDiaryMarkdownForBox({
      companionName: params.companionName,
      title,
      body,
      createdAt,
      entryType: row.entry_type ? String(row.entry_type) : 'daily',
      connectorUsed: row.connector_used ? String(row.connector_used) : null,
    });

    let synced = false;
    let boxFileId: string | null = null;
    if (config.connectionId || !loggedFallbackOnce) {
      const up = await uploadFileToBoxVault({
        companionId: params.companionId,
        spriteId: params.spriteId,
        companionName: params.companionName,
        folder: 'Diaries',
        fileName,
        contentBuffer: Buffer.from(markdown, 'utf8'),
        contentType: 'text/markdown; charset=utf-8',
        config,
      });
      await recordConnectorCalls(db, [up.record]);
      if (!config.connectionId) loggedFallbackOnce = true;
      synced = up.ok;
      boxFileId = up.boxFileId;
      if (synced) syncedToBoxCount++;
    }

    await db.query(
      `INSERT INTO box_vault_files
        (id, companion_id, folder, file_name, box_file_id, source_type, source_ref_id, content_preview, synced_to_box, read_by_companion, created_at)
       VALUES ($1, $2, 'Diaries', $3, $4, 'diary', $5, $6, $7, TRUE, NOW())
       ON CONFLICT (companion_id, folder, file_name)
       DO UPDATE SET box_file_id = COALESCE(EXCLUDED.box_file_id, box_vault_files.box_file_id),
                     synced_to_box = box_vault_files.synced_to_box OR EXCLUDED.synced_to_box,
                     content_preview = EXCLUDED.content_preview`,
      [generateId('bxf'), params.companionId, fileName, boxFileId, entryId, `${title}: ${body.slice(0, 140)}`, synced],
    );
    archivedDiaries++;
  }

  for (const prow of photosRes.rows) {
    const photoId = String(prow.id);
    const dataUrl = String(prow.image_data_url ?? '');
    if (!dataUrl.startsWith('data:image/')) continue;
    const match = dataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
    if (!match) continue;
    const mime = match[1];
    const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : 'png';
    const buf = Buffer.from(match[2], 'base64');
    const createdAt = new Date(String(prow.created_at)).toISOString();
    const fileName = sanitizeBoxFileName(`${createdAt.slice(0, 10)}_${String(prow.destination_id ?? 'snap')}_${photoId.slice(-5)}.${ext}`);

    let synced = false;
    let boxFileId: string | null = null;
    if (config.connectionId || !loggedFallbackOnce) {
      const up = await uploadFileToBoxVault({
        companionId: params.companionId,
        spriteId: params.spriteId,
        companionName: params.companionName,
        folder: 'Photos',
        fileName,
        contentBuffer: buf,
        contentType: mime,
        config,
      });
      await recordConnectorCalls(db, [up.record]);
      if (!config.connectionId) loggedFallbackOnce = true;
      synced = up.ok;
      boxFileId = up.boxFileId;
      if (synced) syncedToBoxCount++;
    }

    await db.query(
      `INSERT INTO box_vault_files
        (id, companion_id, folder, file_name, box_file_id, source_type, source_ref_id, content_preview, synced_to_box, read_by_companion, created_at)
       VALUES ($1, $2, 'Photos', $3, $4, 'photo', $5, $6, $7, TRUE, NOW())
       ON CONFLICT (companion_id, folder, file_name)
       DO UPDATE SET box_file_id = COALESCE(EXCLUDED.box_file_id, box_vault_files.box_file_id),
                     synced_to_box = box_vault_files.synced_to_box OR EXCLUDED.synced_to_box`,
      [generateId('bxf'), params.companionId, fileName, boxFileId, photoId, String(prow.caption ?? 'Polaroid memory'), synced],
    );
    archivedPhotos++;
  }

  // If companion had zero diaries & zero photos yet, still record one Box check so telemetry stays clear
  if (archivedDiaries === 0 && archivedPhotos === 0) {
    const up = await uploadFileToBoxVault({
      companionId: params.companionId,
      spriteId: params.spriteId,
      companionName: params.companionName,
      folder: 'Diaries',
      fileName: 'WELCOME_VAULT.md',
      contentBuffer: Buffer.from(`# ${params.companionName}'s Keepsake Vault\n\nDiaries, Polaroids, and Mailbox letters will sync here automatically!\n`, 'utf8'),
      contentType: 'text/markdown; charset=utf-8',
      config,
    });
    await recordConnectorCalls(db, [up.record]);
    await db.query(
      `INSERT INTO box_vault_files
        (id, companion_id, folder, file_name, box_file_id, source_type, source_ref_id, content_preview, synced_to_box, read_by_companion, created_at)
       VALUES ($1, $2, 'Diaries', 'WELCOME_VAULT.md', $3, 'diary', NULL, $4, $5, TRUE, NOW())
       ON CONFLICT (companion_id, folder, file_name) DO NOTHING`,
      [generateId('bxf'), params.companionId, up.boxFileId, `${params.companionName}'s Box Keepsake Vault initialized.`, up.ok],
    );
    if (up.ok) syncedToBoxCount++;
  }

  return {
    ok: true,
    configured: Boolean(config.connectionId),
    archivedDiaries,
    archivedPhotos,
    syncedToBoxCount,
    vaultPath,
  };
}

export async function dropCaretakerLetterInBox(
  db: DbClient,
  params: {
    companionId: string;
    spriteId: string;
    companionName: string;
    title: string;
    message: string;
  },
): Promise<{ letter: BoxVaultFileRecord; syncedToBox: boolean }> {
  const config = loadBoxConfigFromEnv();
  const cleanTitle = params.title.trim().slice(0, 80) || 'A Note For You';
  const cleanBody = params.message.trim().slice(0, 2000);
  const now = new Date().toISOString();
  const fileName = sanitizeBoxFileName(`${now.slice(0, 10)}_${cleanTitle.slice(0, 32)}_${Date.now().toString(36).slice(-4)}.md`);
  const md = `# ${cleanTitle}\n\n${cleanBody}\n`;

  const up = await uploadFileToBoxVault({
    companionId: params.companionId,
    spriteId: params.spriteId,
    companionName: params.companionName,
    folder: 'Mailbox',
    fileName,
    contentBuffer: Buffer.from(md, 'utf8'),
    contentType: 'text/markdown; charset=utf-8',
    config,
  });
  await recordConnectorCalls(db, [up.record]);

  const id = generateId('bxf');
  const inserted = await db.query<Record<string, unknown>>(
    `INSERT INTO box_vault_files
      (id, companion_id, folder, file_name, box_file_id, source_type, source_ref_id, content_preview, synced_to_box, read_by_companion, created_at)
     VALUES ($1, $2, 'Mailbox', $3, $4, 'caretaker_letter', NULL, $5, $6, FALSE, $7)
     RETURNING *`,
    [id, params.companionId, fileName, up.boxFileId, `${cleanTitle}: ${cleanBody}`, up.ok, now],
  );

  return { letter: mapVaultRow(inserted.rows[0]), syncedToBox: up.ok };
}

export async function companionCheckBoxMailbox(
  db: DbClient,
  params: {
    userId?: string;
    companionId: string;
    spriteId: string;
    companionName: string;
  },
): Promise<{
  processedCount: number;
  reactions: Array<{ fileName: string; reaction: string; memoryId: string }>;
}> {
  const config = loadBoxConfigFromEnv();
  const now = new Date().toISOString();

  // 1. Poll live Box /PIKU/<Companion>/Mailbox/ for any external .txt/.md letters dropped directly in Box!
  const remote = await readMailboxLettersFromBox({
    companionId: params.companionId,
    spriteId: params.spriteId,
    companionName: params.companionName,
    config,
  });
  await recordConnectorCalls(db, [remote.record]);

  for (const rl of remote.letters) {
    await db.query(
      `INSERT INTO box_vault_files
        (id, companion_id, folder, file_name, box_file_id, source_type, source_ref_id, content_preview, synced_to_box, read_by_companion, created_at)
       VALUES ($1, $2, 'Mailbox', $3, $4, 'caretaker_letter', NULL, $5, TRUE, FALSE, $6)
       ON CONFLICT (companion_id, folder, file_name) DO NOTHING`,
      [generateId('bxf'), params.companionId, rl.fileName, rl.boxFileId, rl.content.slice(0, 600), now],
    );
  }

  // 2. Process all unread caretaker letters
  const unreadRes = await db.query<Record<string, unknown>>(
    `SELECT * FROM box_vault_files
     WHERE companion_id = $1 AND folder = 'Mailbox' AND source_type = 'caretaker_letter' AND read_by_companion = FALSE
     ORDER BY created_at ASC LIMIT 5`,
    [params.companionId],
  );

  const reactions: Array<{ fileName: string; reaction: string; memoryId: string }> = [];
  const newMemories: MemoryRecord[] = [];

  for (const row of unreadRes.rows) {
    const id = String(row.id);
    const fileName = String(row.file_name);
    const preview = String(row.content_preview ?? '');
    const titleGuess = fileName.replace(/\.(md|txt)$/i, '').replace(/_/g, ' ');
    const reaction = buildCompanionLetterReaction(params.companionName, titleGuess, preview);

    const mem: MemoryRecord = {
      id: generateId('mem'),
      companionId: params.companionId,
      category: 'social',
      sourceEventIds: [],
      occurredAt: now,
      participants: ['caretaker'],
      destinationId: 'home',
      summary: `Read a caretaker letter from my Box mailbox (${fileName}): "${preview.slice(0, 160)}"`,
      emotionalContext: 'affectionate',
      importance: 0.88,
      confidence: 0.98,
      tags: ['box_letter', 'mailbox', 'caretaker'],
      privacyScope: 'owner_private',
      retentionClass: 'milestone',
      createdAt: now,
    };
    newMemories.push(mem);

    const replyFileName = sanitizeBoxFileName(`reply_${fileName.replace(/\.(md|txt)$/i, '')}.md`);
    const replyMd = `# Reply from ${params.companionName}\n\n${reaction}\n\n*Written with warm paws from my Fly.io Sprite.*\n`;

    let replySynced = false;
    let replyBoxId: string | null = null;
    if (config.connectionId) {
      const up = await uploadFileToBoxVault({
        companionId: params.companionId,
        spriteId: params.spriteId,
        companionName: params.companionName,
        folder: 'Mailbox',
        fileName: replyFileName,
        contentBuffer: Buffer.from(replyMd, 'utf8'),
        contentType: 'text/markdown; charset=utf-8',
        config,
      });
      await recordConnectorCalls(db, [up.record]);
      replySynced = up.ok;
      replyBoxId = up.boxFileId;
    }

    await db.transaction(async (tx) => {
      await tx.query(
        `UPDATE box_vault_files
         SET read_by_companion = TRUE, companion_reaction = $1
         WHERE id = $2`,
        [reaction, id],
      );
      await tx.query(
        `INSERT INTO box_vault_files
          (id, companion_id, folder, file_name, box_file_id, source_type, source_ref_id, content_preview, synced_to_box, read_by_companion, companion_reaction, created_at)
         VALUES ($1, $2, 'Mailbox', $3, $4, 'companion_reply', $5, $6, $7, TRUE, NULL, $8)
         ON CONFLICT (companion_id, folder, file_name)
         DO UPDATE SET content_preview = EXCLUDED.content_preview, synced_to_box = box_vault_files.synced_to_box OR EXCLUDED.synced_to_box`,
        [generateId('bxf'), params.companionId, replyFileName, replyBoxId, id, reaction, replySynced, now],
      );
      await tx.query(
        `INSERT INTO companion_memories
          (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)`,
        [
          mem.id,
          params.companionId,
          mem.category,
          JSON.stringify(mem.sourceEventIds),
          mem.occurredAt,
          JSON.stringify(mem.participants),
          mem.destinationId,
          mem.summary,
          mem.emotionalContext,
          mem.importance,
          mem.confidence,
          JSON.stringify(mem.tags),
          mem.privacyScope,
          mem.retentionClass,
          mem.createdAt,
        ],
      );
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'PLAYER_CARE', 'companion', 'home', 'read_picture_book', $3, $4::jsonb, 'affectionate', 0.82, $5, $5, $5)`,
        [generateId('evt'), params.companionId, `${params.companionName} read a letter from Box Mailbox (${fileName}) and wrote back!`, JSON.stringify({ boxMailboxFile: fileName, reaction }), now],
      );
      if (params.userId && !params.userId.startsWith('seed_')) {
        await tx.query(
          `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
           VALUES ($1, $2, $3, 'box_letter_reply', $4, $5, NOW())`,
          [generateId('notif'), params.userId, params.companionId, `${params.companionName} replied to your Box letter!`, reaction.slice(0, 140)],
        );
      }
    });

    reactions.push({ fileName, reaction, memoryId: mem.id });
  }

  if (newMemories.length > 0) {
    indexMemoriesInBackground(db, params.companionId, params.spriteId, newMemories);
  }

  return {
    processedCount: reactions.length,
    reactions,
  };
}

export function autoArchiveDiaryInBackground(
  db: DbClient,
  params: {
    companionId: string;
    spriteId: string;
    companionName: string;
  },
): void {
  const config = loadBoxConfigFromEnv();
  if (!config.connectionId) return;
  void archiveScrapbookToBox(db, params).catch(() => {});
}
