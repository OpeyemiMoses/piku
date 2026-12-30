import { generateId, type DbClient } from '@piku/db';
import type { BoxVaultFileRecord, BoxVaultStatus, MemoryRecord } from '@piku/shared';
import {
  buildBoxGatewayUrl,
  formatDiaryMarkdownForBox,
  loadBoxConfigFromEnv,
  readBoxFolderDocuments,
  readMailboxLettersFromBox,
  sanitizeBoxFileName,
  uploadFileToBoxVault,
} from '@piku/sprite-runtime';
import { indexMemoriesInBackground, recordConnectorCalls } from './memory-brain.service.js';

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

const DEST_KEYWORD_HINTS: Array<{ id: string; name: string; regex: RegExp }> = [
  { id: 'forest', name: 'Mosslight Forest', regex: /\b(forest|moss|pinecone|mushroom|woods|trail|trees)\b/i },
  { id: 'beach', name: 'Tideglass Beach', regex: /\b(beach|ocean|sea|shell|wave|tide|sand|surf)\b/i },
  { id: 'cafe', name: 'Whisker Cafe', regex: /\b(cafe|coffee|tea|latte|cake|pastry|cozy)\b/i },
  { id: 'marketplace', name: 'Bramble Market', regex: /\b(market|shop|bazaar|parcel|postcard|ribbon)\b/i },
  { id: 'arcade', name: 'Starlight Arcade', regex: /\b(arcade|game|radio|music|song|neon)\b/i },
  { id: 'city', name: 'Lantern Plaza', regex: /\b(lantern|plaza|city|festival|lights)\b/i },
  { id: 'garden', name: 'Starlight Garden', regex: /\b(garden|flower|pond|bloom|petal)\b/i },
  { id: 'observatory', name: 'Stargazer Observatory', regex: /\b(star|sky|moon|telescope|cloud|balloon)\b/i },
  { id: 'park', name: 'Sunbeam Park', regex: /\b(park|sunbeam|picnic|sunshine|meadow)\b/i },
];

export async function dropReadingSatchelNoteInBox(
  db: DbClient,
  params: {
    companionId: string;
    spriteId: string;
    companionName: string;
    title: string;
    note: string;
  },
): Promise<{
  ok: boolean;
  fileName: string;
  boxPath: string;
  syncedToBox: boolean;
  suggestedDestination: { id: string; name: string } | null;
}> {
  const config = loadBoxConfigFromEnv();
  const now = new Date().toISOString();
  const cleanTitle = (params.title || 'Travel Wish Note').trim().slice(0, 64);
  const cleanBody = params.note.trim().slice(0, 2000);
  const dateTag = now.slice(0, 10);
  const fileName = sanitizeBoxFileName(`${dateTag}_${cleanTitle}.md`);
  const markdown = [
    `# ${cleanTitle}`,
    '',
    `- **Left for:** ${params.companionName}`,
    `- **Date:** ${dateTag}`,
    '',
    cleanBody,
    '',
  ].join('\n');

  const up = await uploadFileToBoxVault({
    companionId: params.companionId,
    spriteId: params.spriteId,
    companionName: params.companionName,
    folder: 'Reading',
    fileName,
    contentBuffer: Buffer.from(markdown, 'utf8'),
    contentType: 'text/markdown; charset=utf-8',
    config,
  });
  await recordConnectorCalls(db, [up.record]);

  await db.query(
    `INSERT INTO box_vault_files
      (id, companion_id, folder, file_name, box_file_id, source_type, source_ref_id, content_preview, synced_to_box, read_by_companion, created_at)
     VALUES ($1, $2, 'Reading', $3, $4, 'reading_note', NULL, $5, $6, FALSE, $7)
     ON CONFLICT (companion_id, folder, file_name)
     DO UPDATE SET content_preview = EXCLUDED.content_preview, synced_to_box = box_vault_files.synced_to_box OR EXCLUDED.synced_to_box`,
    [generateId('bxf'), params.companionId, fileName, up.boxFileId, cleanBody.slice(0, 600), up.ok, now],
  );

  const matchDest = DEST_KEYWORD_HINTS.find((d) => d.regex.test(`${cleanTitle} ${cleanBody}`));
  const safeComp = sanitizeBoxFileName(params.companionName || 'Companion');
  return {
    ok: true,
    fileName,
    boxPath: `/${config.rootFolderName}/${safeComp}/Reading/${fileName}`,
    syncedToBox: up.ok,
    suggestedDestination: matchDest ? { id: matchDest.id, name: matchDest.name } : null,
  };
}

/**
 * Active Box Read -> Reason -> Write Loop:
 * 1. Reads multiple real documents from Box (`/Reading/` + `/Diaries/`, and if a friend is chosen, reads both companions' recent diaries).
 * 2. Synthesizes themes, favorite places, caretaker reading notes, and a recommended next outing.
 * 3. Writes the new Markdown Field Report (`/Chronicles/`) or Shared Friendship Almanac (`/Shared/`) back into Box!
 */
export async function synthesizeBoxChronicle(
  db: DbClient,
  params: {
    companionId: string;
    spriteId: string;
    companionName: string;
    friendCompanionId?: string;
    friendName?: string;
  },
): Promise<{
  ok: boolean;
  mode: 'solo_chronicle' | 'shared_friendship_almanac';
  title: string;
  fileName: string;
  boxPath: string;
  syncedToBox: boolean;
  filesReadCount: number;
  suggestedDestination: { id: string; name: string };
  highlights: string[];
  markdown: string;
}> {
  const config = loadBoxConfigFromEnv();
  const now = new Date().toISOString();
  const dateTag = now.slice(0, 10);

  // 1. Read real files directly from Box via the Sprites Connector (Reading Satchel + Diaries)
  const [boxReadingRes, boxDiariesRes, localDiariesRes, localReadingRes, friendDiariesRes] = await Promise.all([
    readBoxFolderDocuments({
      companionId: params.companionId,
      spriteId: params.spriteId,
      companionName: params.companionName,
      folder: 'Reading',
      maxFiles: 5,
      config,
    }),
    readBoxFolderDocuments({
      companionId: params.companionId,
      spriteId: params.spriteId,
      companionName: params.companionName,
      folder: 'Diaries',
      maxFiles: 5,
      config,
    }),
    db.query<Record<string, unknown>>(
      'SELECT title, body, created_at FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 6',
      [params.companionId],
    ),
    db.query<Record<string, unknown>>(
      `SELECT file_name, content_preview FROM box_vault_files
       WHERE companion_id = $1 AND folder = 'Reading'
       ORDER BY created_at DESC LIMIT 5`,
      [params.companionId],
    ),
    params.friendCompanionId
      ? db.query<Record<string, unknown>>(
          'SELECT title, body, created_at FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 4',
          [params.friendCompanionId],
        )
      : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
  ]);

  await recordConnectorCalls(db, [boxReadingRes.record, boxDiariesRes.record]);

  const readingDocs: Array<{ name: string; text: string }> = [
    ...boxReadingRes.documents.map((d) => ({ name: d.fileName, text: d.content })),
  ];
  for (const lr of localReadingRes.rows) {
    const fn = String(lr.file_name);
    if (!readingDocs.some((d) => d.name === fn)) {
      readingDocs.push({ name: fn, text: String(lr.content_preview ?? '') });
    }
  }

  const diaryDocs: Array<{ name: string; text: string }> = [
    ...boxDiariesRes.documents.map((d) => ({ name: d.fileName, text: d.content })),
  ];
  for (const ld of localDiariesRes.rows) {
    const t = String(ld.title ?? 'Journal Page');
    if (diaryDocs.length < 6) {
      diaryDocs.push({ name: t, text: String(ld.body ?? '') });
    }
  }

  const friendDocs = friendDiariesRes.rows.map((r) => ({
    name: String(r.title ?? 'Friend Journal'),
    text: String(r.body ?? ''),
  }));

  const isShared = Boolean(params.friendCompanionId && params.friendName);
  const combinedCorpus = [...readingDocs, ...diaryDocs, ...friendDocs].map((d) => `${d.name} ${d.text}`).join('\n');

  // Determine top destination theme + recommended next outing from the combined Box files
  const destScores = DEST_KEYWORD_HINTS.map((d) => ({
    id: d.id,
    name: d.name,
    hits: (combinedCorpus.match(new RegExp(d.regex.source, 'gi')) || []).length,
  })).sort((a, b) => b.hits - a.hits);

  const topMentioned = destScores[0]?.hits ? destScores[0] : { id: 'forest', name: 'Mosslight Forest', hits: 1 };
  const suggestedDest =
    readingDocs.length > 0
      ? DEST_KEYWORD_HINTS.find((d) => d.regex.test(readingDocs.map((r) => `${r.name} ${r.text}`).join(' '))) ??
        topMentioned
      : destScores.find((d) => d.id !== topMentioned.id) ?? { id: 'cafe', name: 'Whisker Cafe' };

  const filesReadCount = Math.max(1, readingDocs.length + diaryDocs.length + friendDocs.length);
  const highlights: string[] = [];
  if (readingDocs.length > 0) {
    highlights.push(
      `Read ${readingDocs.length} note${readingDocs.length === 1 ? '' : 's'} from your Box Reading Satchel (${readingDocs[0].name}).`,
    );
  }
  if (diaryDocs.length > 0) {
    highlights.push(`Reviewed ${diaryDocs.length} of ${params.companionName}'s archived journal stories.`);
  }
  if (isShared) {
    highlights.push(
      `Blended shared memories with ${params.friendName} into a co-authored village keepsake in Box /Shared/.`,
    );
  }
  highlights.push(`Next recommended adventure together: ${suggestedDest.name}!`);

  const title = isShared
    ? `Shared Friendship Almanac: ${params.companionName} & ${params.friendName}`
    : `${params.companionName}'s Field Report & Adventure Guide`;

  const markdown = [
    `# ${title}`,
    '',
    `- **Compiled on:** ${dateTag}`,
    `- **Author:** ${params.companionName}${isShared ? ` & ${params.friendName}` : ''}`,
    `- **Box Sources Synthesized:** ${filesReadCount} document(s) (${readingDocs.length} reading notes, ${diaryDocs.length} personal journals${isShared ? `, ${friendDocs.length} friend journals` : ''})`,
    `- **Recommended Next Outing:** ${suggestedDest.name}`,
    '',
    '## Highlights & Takeaways',
    ...highlights.map((h) => `- ${h}`),
    '',
    ...(readingDocs.length > 0
      ? [
          '## Notes Read From Caretaker Reading Satchel',
          ...readingDocs.slice(0, 3).map(
            (doc) => `- **${doc.name}:** ${doc.text.replace(/^#.*$/gm, '').replace(/\s+/g, ' ').trim().slice(0, 180)}`,
          ),
          '',
        ]
      : []),
    '## Recent Story Moments',
    ...(diaryDocs.length > 0
      ? diaryDocs
          .slice(0, 3)
          .map((d) => `- **${d.name}:** ${d.text.replace(/^#.*$/gm, '').replace(/\s+/g, ' ').trim().slice(0, 180)}`)
      : [`- ${params.companionName} is ready to fill new pages with cozy outings and discoveries.`]),
    ...(isShared && friendDocs.length > 0
      ? [
          '',
          `## Notes From ${params.friendName}`,
          ...friendDocs
            .slice(0, 2)
            .map((d) => `- **${d.name}:** ${d.text.replace(/\s+/g, ' ').trim().slice(0, 180)}`),
        ]
      : []),
    '',
    `## ${params.companionName}'s Plan`,
    `After reading through our files together, I think we should head to **${suggestedDest.name}** next! Bring a warm snack and our camera so we can add a brand-new chapter to our Box folder.`,
    '',
  ].join('\n');

  const targetFolder = isShared ? 'Shared' : 'Chronicles';
  const fileName = sanitizeBoxFileName(
    isShared
      ? `${dateTag}_Almanac_${params.companionName}_and_${params.friendName}.md`
      : `${dateTag}_Field_Report_${params.companionName}.md`,
  );

  const up = await uploadFileToBoxVault({
    companionId: params.companionId,
    spriteId: params.spriteId,
    companionName: params.companionName,
    folder: targetFolder,
    fileName,
    contentBuffer: Buffer.from(markdown, 'utf8'),
    contentType: 'text/markdown; charset=utf-8',
    config,
  });
  await recordConnectorCalls(db, [up.record]);

  // Mark Reading Satchel notes as read by the companion and record the new chronicle artifact
  await db.transaction(async (tx) => {
    await tx.query(
      `UPDATE box_vault_files SET read_by_companion = TRUE
       WHERE companion_id = $1 AND folder = 'Reading' AND read_by_companion = FALSE`,
      [params.companionId],
    );
    await tx.query(
      `INSERT INTO box_vault_files
        (id, companion_id, folder, file_name, box_file_id, source_type, source_ref_id, content_preview, synced_to_box, read_by_companion, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NULL, $7, $8, TRUE, $9)
       ON CONFLICT (companion_id, folder, file_name)
       DO UPDATE SET content_preview = EXCLUDED.content_preview, synced_to_box = box_vault_files.synced_to_box OR EXCLUDED.synced_to_box`,
      [
        generateId('bxf'),
        params.companionId,
        targetFolder,
        fileName,
        up.boxFileId,
        isShared ? 'shared_almanac' : 'field_report',
        markdown.slice(0, 600),
        up.ok,
        now,
      ],
    );
  });

  const mem: MemoryRecord = {
    id: generateId('mem'),
    companionId: params.companionId,
    category: isShared ? 'social' : 'world',
    sourceEventIds: [],
    occurredAt: now,
    participants: isShared && params.friendName ? [params.friendName] : ['caretaker'],
    destinationId: suggestedDest.id as MemoryRecord['destinationId'],
    summary: isShared
      ? `Co-authored a Shared Friendship Almanac with ${params.friendName} in Box, recommending ${suggestedDest.name} next!`
      : `Read ${filesReadCount} Box notes & diaries and wrote a Field Report recommending ${suggestedDest.name}!`,
    emotionalContext: 'proud',
    importance: 0.85,
    confidence: 0.96,
    tags: ['box_chronicle', targetFolder.toLowerCase(), suggestedDest.id],
    privacyScope: isShared ? 'shared_encounter' : 'owner_private',
    retentionClass: 'milestone',
    createdAt: now,
  };
  await db.query(
    `INSERT INTO companion_memories
      (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
     VALUES ($1, $2, $3, '[]'::jsonb, $4, $5::jsonb, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $14)`,
    [
      mem.id,
      params.companionId,
      mem.category,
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
  indexMemoriesInBackground(db, params.companionId, params.spriteId, [mem]);

  const safeComp = sanitizeBoxFileName(params.companionName || 'Companion');
  const boxPath = isShared
    ? `/${config.rootFolderName}/Shared/${fileName}`
    : `/${config.rootFolderName}/${safeComp}/Chronicles/${fileName}`;

  return {
    ok: true,
    mode: isShared ? 'shared_friendship_almanac' : 'solo_chronicle',
    title,
    fileName,
    boxPath,
    syncedToBox: up.ok,
    filesReadCount,
    suggestedDestination: { id: suggestedDest.id, name: suggestedDest.name },
    highlights,
    markdown,
  };
}
