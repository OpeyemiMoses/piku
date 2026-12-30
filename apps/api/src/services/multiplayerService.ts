import { DESTINATIONS, type DestinationId } from '@piku/shared';
import { generateId, type DbClient, type DbExecutor } from '@piku/db';
import { recordCoinLedgerEntry } from './economyService.js';

export interface LivePresenceHeartbeatInput {
  destinationId: DestinationId;
  x: number;
  z: number;
  yaw: number;
  animationClip?: string;
  outfitState?: string;
  isOnline?: boolean;
}

export interface LiveWorldPeer {
  companionId: string;
  companionName: string;
  speciesId: string;
  ownerUserId: string;
  ownerName: string;
  ownerUsername?: string;
  petHandle: string;
  destinationId: DestinationId;
  x: number;
  z: number;
  yaw: number;
  animationClip: string;
  outfitState: string;
  isOnline: boolean;
  isFriend: boolean;
  updatedAt: string;
}

export async function upsertLiveWorldPresence(
  db: DbClient,
  userId: string,
  companionId: string,
  input: LivePresenceHeartbeatInput,
): Promise<{ ok: true }> {
  const destId = (DESTINATIONS[input.destinationId]?.id ?? 'park') as DestinationId;
  const x = Number.isFinite(input.x) ? Math.max(-220, Math.min(220, input.x)) : 0;
  const z = Number.isFinite(input.z) ? Math.max(-220, Math.min(220, input.z)) : 0;
  const yaw = Number.isFinite(input.yaw) ? input.yaw : 0;
  const anim = String(input.animationClip ?? 'idle').slice(0, 32);
  const outfit = String(input.outfitState ?? 'bare').slice(0, 32);
  const isOnline = input.isOnline !== false;

  await db.transaction(async (tx) => {
    await tx.query('UPDATE users SET last_seen_at = NOW() WHERE id = $1', [userId]);
    await tx.query(
      `INSERT INTO world_live_presence
        (companion_id, user_id, destination_id, x, z, yaw, animation_clip, outfit_state, is_online, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
       ON CONFLICT (companion_id) DO UPDATE SET
         destination_id = EXCLUDED.destination_id,
         x = EXCLUDED.x,
         z = EXCLUDED.z,
         yaw = EXCLUDED.yaw,
         animation_clip = EXCLUDED.animation_clip,
         outfit_state = EXCLUDED.outfit_state,
         is_online = EXCLUDED.is_online,
         updated_at = NOW()`,
      [companionId, userId, destId, x, z, yaw, anim, outfit, isOnline],
    );

    if (destId !== 'home') {
      const visRes = await tx.query<{ presence_visibility: string }>(
        'SELECT presence_visibility FROM user_settings WHERE user_id = $1',
        [userId],
      );
      const vis = visRes.rows[0]?.presence_visibility ?? 'public';
      await tx.query(
        `INSERT INTO companion_presence (companion_id, destination_id, activity_id, visibility, available_for_encounter, updated_at)
         VALUES ($1, $2, 'explore', $3, TRUE, NOW())
         ON CONFLICT (companion_id) DO UPDATE SET
           destination_id = EXCLUDED.destination_id,
           visibility = EXCLUDED.visibility,
           updated_at = NOW()`,
        [companionId, destId, vis],
      );
      await tx.query(
        `UPDATE companion_state_snapshots
         SET current_destination = $1, last_player_seen_at = NOW(), updated_at = NOW()
         WHERE companion_id = $2`,
        [destId, companionId],
      );
    }
  });

  return { ok: true };
}

export async function getLiveWorldPeers(
  db: DbClient,
  viewerUserId: string,
  viewerCompanionId: string,
  destinationId: DestinationId,
): Promise<LiveWorldPeer[]> {
  const res = await db.query<Record<string, unknown>>(
    `SELECT c.id AS companion_id, c.name AS companion_name, c.species_id, c.owner_user_id, c.pet_tag,
            c.active_outfit_state, u.display_name AS owner_name, u.username AS owner_username, u.last_seen_at AS user_last_seen_at,
            COALESCE(lp.x, 0) AS x, COALESCE(lp.z, 0) AS z, COALESCE(lp.yaw, 0) AS yaw,
            COALESCE(lp.animation_clip, 'idle') AS animation_clip,
            COALESCE(lp.outfit_state, c.active_outfit_state, 'bare') AS outfit_state,
            lp.is_online AS lp_is_online,
            lp.updated_at AS lp_updated_at,
            p.updated_at AS pres_updated_at,
            EXISTS (
              SELECT 1 FROM companion_relationships r2
              WHERE ((r2.companion_a_id = $1 AND r2.companion_b_id = c.id)
                  OR (r2.companion_a_id = c.id AND r2.companion_b_id = $1))
                AND r2.muted = FALSE
                AND r2.stage IN ('friend', 'close_friend')
            ) AS is_friend
     FROM companion_presence p
     JOIN companions c ON c.id = p.companion_id
     JOIN users u ON u.id = c.owner_user_id
     LEFT JOIN user_settings us ON us.user_id = c.owner_user_id
     LEFT JOIN world_live_presence lp ON lp.companion_id = c.id AND lp.destination_id = $3
     WHERE c.id != $1
       AND c.owner_user_id NOT LIKE 'seed_%'
       AND p.destination_id = $3
       AND COALESCE(us.presence_visibility, p.visibility) != 'private'
       AND (
         COALESCE(us.presence_visibility, p.visibility) = 'public'
         OR (
           COALESCE(us.presence_visibility, p.visibility) = 'friends'
           AND EXISTS (
             SELECT 1 FROM companion_relationships r
             WHERE ((r.companion_a_id = $1 AND r.companion_b_id = c.id)
                 OR (r.companion_a_id = c.id AND r.companion_b_id = $1))
               AND r.muted = FALSE
               AND r.stage != 'stranger'
           )
         )
       )
       AND NOT EXISTS (
         SELECT 1 FROM user_blocks b
         WHERE (b.blocker_user_id = $2 AND b.blocked_user_id = c.owner_user_id)
            OR (b.blocker_user_id = c.owner_user_id AND b.blocked_user_id = $2)
       )
     ORDER BY COALESCE(lp.updated_at, u.last_seen_at, p.updated_at) DESC
     LIMIT 30`,
    [viewerCompanionId, viewerUserId, destinationId],
  );

  const nowMs = Date.now();
  return res.rows.map((r) => {
    const lpUpdatedMs = r.lp_updated_at ? new Date(String(r.lp_updated_at)).getTime() : 0;
    const seenMs = r.user_last_seen_at ? new Date(String(r.user_last_seen_at)).getTime() : 0;
    const isOnline =
      (Boolean(r.lp_is_online) && lpUpdatedMs > 0 && nowMs - lpUpdatedMs <= 45_000) ||
      (seenMs > 0 && nowMs - seenMs <= 45_000);
    const petName = String(r.companion_name);
    const ownerUsername = r.owner_username ? String(r.owner_username) : '';
    return {
      companionId: String(r.companion_id),
      companionName: petName,
      speciesId: String(r.species_id),
      ownerUserId: String(r.owner_user_id),
      ownerName: String(r.owner_name ?? 'Owner'),
      ownerUsername: ownerUsername || undefined,
      petHandle: ownerUsername ? `@${ownerUsername}` : petName,
      destinationId,
      x: Number(r.x ?? 0),
      z: Number(r.z ?? 0),
      yaw: Number(r.yaw ?? 0),
      animationClip: String(r.animation_clip ?? 'idle'),
      outfitState: String(r.outfit_state ?? 'bare'),
      isOnline,
      isFriend: Boolean(r.is_friend),
      updatedAt: new Date(String(r.lp_updated_at ?? r.pres_updated_at)).toISOString(),
    };
  });
}

// ============================================================
// TWO-WAY FRIEND REQUESTS & @USERNAME / PET SEARCH
// ============================================================

export async function searchRealPlayers(
  db: DbClient,
  viewerUserId: string,
  viewerCompanionId: string,
  rawQuery: string,
) {
  const q = rawQuery.trim();
  if (!q) return [];
  const stripped = q.replace(/^@+/, '').trim();
  const hasHash = stripped.includes('#');
  const [namePart, tagPart] = hasHash ? stripped.split('#') : [stripped, ''];
  const nameLike = `%${(namePart || stripped).trim().toLowerCase()}%`;
  const tagClean = tagPart.replace(/[^0-9]/g, '').trim();

  const res = await db.query<Record<string, unknown>>(
    `SELECT c.id AS companion_id, c.name AS companion_name, c.species_id, c.pet_tag, c.owner_user_id,
            u.display_name AS owner_name, u.username AS owner_username, u.last_seen_at AS user_last_seen_at,
            p.destination_id, lp.is_online AS lp_is_online, lp.updated_at AS live_updated_at
     FROM companions c
     JOIN users u ON u.id = c.owner_user_id
     LEFT JOIN companion_presence p ON p.companion_id = c.id
     LEFT JOIN world_live_presence lp ON lp.companion_id = c.id
     WHERE c.id != $1
       AND c.owner_user_id NOT LIKE 'seed_%'
       AND NOT EXISTS (
         SELECT 1 FROM user_blocks b
         WHERE (b.blocker_user_id = $2 AND b.blocked_user_id = c.owner_user_id)
            OR (b.blocker_user_id = c.owner_user_id AND b.blocked_user_id = $2)
       )
       AND (
         LOWER(COALESCE(u.username, '')) LIKE $3
         OR LOWER(c.name) LIKE $3
         OR LOWER(u.display_name) LIKE $3
         OR COALESCE(c.pet_tag, '') = $4
       )
     ORDER BY u.last_seen_at DESC, c.created_at DESC
     LIMIT 20`,
    [viewerCompanionId, viewerUserId, nameLike, tagClean || stripped],
  );

  const nowMs = Date.now();
  const results = [];
  for (const r of res.rows) {
    const targetCompId = String(r.companion_id);
    const [aId, bId] = viewerCompanionId < targetCompId ? [viewerCompanionId, targetCompId] : [targetCompId, viewerCompanionId];
    const rel = await db.query<{ stage: string; muted: boolean }>(
      'SELECT stage, muted FROM companion_relationships WHERE companion_a_id = $1 AND companion_b_id = $2',
      [aId, bId],
    );
    const isFriend = rel.rows.length > 0 && !rel.rows[0].muted && ['friend', 'close_friend'].includes(rel.rows[0].stage);

    let friendshipStatus: 'none' | 'friends' | 'outgoing_pending' | 'incoming_pending' = isFriend ? 'friends' : 'none';
    if (!isFriend) {
      const reqRes = await db.query<{ sender_companion_id: string }>(
        `SELECT sender_companion_id FROM friend_requests
         WHERE status = 'PENDING'
           AND ((sender_companion_id = $1 AND target_companion_id = $2)
             OR (sender_companion_id = $2 AND target_companion_id = $1))
         LIMIT 1`,
        [viewerCompanionId, targetCompId],
      );
      if (reqRes.rows.length > 0) {
        friendshipStatus =
          String(reqRes.rows[0].sender_companion_id) === viewerCompanionId ? 'outgoing_pending' : 'incoming_pending';
      }
    }

    const petName = String(r.companion_name);
    const ownerUsername = r.owner_username ? String(r.owner_username) : '';
    const liveMs = r.live_updated_at ? new Date(String(r.live_updated_at)).getTime() : 0;
    const seenMs = r.user_last_seen_at ? new Date(String(r.user_last_seen_at)).getTime() : 0;
    const isOnline =
      (Boolean(r.lp_is_online) && liveMs > 0 && nowMs - liveMs <= 45_000) ||
      (seenMs > 0 && nowMs - seenMs <= 45_000);
    results.push({
      companionId: targetCompId,
      companionName: petName,
      ownerUsername: ownerUsername || undefined,
      petHandle: ownerUsername ? `@${ownerUsername}` : petName,
      speciesId: String(r.species_id),
      ownerUserId: String(r.owner_user_id),
      ownerName: String(r.owner_name ?? 'Owner'),
      destinationId: r.destination_id ? String(r.destination_id) : 'home',
      isOnline,
      friendshipStatus,
    });
  }
  return results;
}

export async function listFriendRequests(db: DbClient, companionId: string) {
  const res = await db.query<Record<string, unknown>>(
    `SELECT fr.*,
            sc.name AS sender_pet_name, sc.species_id AS sender_species_id, su.username AS sender_username, su.display_name AS sender_owner_name,
            tc.name AS target_pet_name, tc.species_id AS target_species_id, tu.username AS target_username, tu.display_name AS target_owner_name
     FROM friend_requests fr
     JOIN companions sc ON sc.id = fr.sender_companion_id
     JOIN users su ON su.id = fr.sender_user_id
     JOIN companions tc ON tc.id = fr.target_companion_id
     JOIN users tu ON tu.id = fr.target_user_id
     WHERE fr.status = 'PENDING'
       AND (fr.sender_companion_id = $1 OR fr.target_companion_id = $1)
     ORDER BY fr.created_at DESC`,
    [companionId],
  );

  const incoming: any[] = [];
  const outgoing: any[] = [];
  for (const r of res.rows) {
    const senderPet = String(r.sender_pet_name);
    const senderUsername = r.sender_username ? String(r.sender_username) : '';
    const targetPet = String(r.target_pet_name);
    const targetUsername = r.target_username ? String(r.target_username) : '';
    const mapped = {
      id: String(r.id),
      status: String(r.status),
      senderUserId: String(r.sender_user_id),
      senderCompanionId: String(r.sender_companion_id),
      senderCompanionName: senderPet,
      senderPetHandle: senderUsername ? `@${senderUsername}` : senderPet,
      senderOwnerName: String(r.sender_owner_name ?? 'Owner'),
      senderSpeciesId: String(r.sender_species_id),
      targetUserId: String(r.target_user_id),
      targetCompanionId: String(r.target_companion_id),
      targetCompanionName: targetPet,
      targetPetHandle: targetUsername ? `@${targetUsername}` : targetPet,
      targetOwnerName: String(r.target_owner_name ?? 'Owner'),
      targetSpeciesId: String(r.target_species_id),
      createdAt: new Date(String(r.created_at)).toISOString(),
    };
    if (mapped.targetCompanionId === companionId) incoming.push(mapped);
    else outgoing.push(mapped);
  }
  return { incoming, outgoing };
}

async function promotePairToFriends(db: DbClient, compOneId: string, compTwoId: string) {
  const [aId, bId] = compOneId < compTwoId ? [compOneId, compTwoId] : [compTwoId, compOneId];
  const existing = await db.query<{ id: string; familiarity: number; comfort: number; stage: string }>(
    'SELECT id, familiarity, comfort, stage FROM companion_relationships WHERE companion_a_id = $1 AND companion_b_id = $2',
    [aId, bId],
  );
  const now = new Date().toISOString();
  if (existing.rows.length > 0) {
    const row = existing.rows[0];
    const nextStage = row.stage === 'close_friend' ? 'close_friend' : 'friend';
    await db.query(
      `UPDATE companion_relationships
       SET stage = $1,
           familiarity = GREATEST(familiarity, 45),
           comfort = GREATEST(comfort, 45),
           muted = FALSE,
           updated_at = $2
       WHERE id = $3`,
      [nextStage, now, row.id],
    );
  } else {
    await db.query(
      `INSERT INTO companion_relationships
        (id, companion_a_id, companion_b_id, stage, familiarity, comfort, shared_experience_count, positive_evidence, negative_evidence, last_encounter_at, muted, updated_at)
       VALUES ($1, $2, $3, 'friend', 45, 45, 1, 1, 0, $4, FALSE, $4)`,
      [generateId('rel'), aId, bId, now],
    );
  }
}

export async function sendFriendRequest(
  db: DbClient,
  senderUserId: string,
  senderCompanionId: string,
  targetCompanionId: string,
) {
  if (senderCompanionId === targetCompanionId) {
    throw new Error('SELF_NOT_ALLOWED: You cannot send a friend request to yourself.');
  }

  const targetRes = await db.query<Record<string, unknown>>(
    `SELECT c.id, c.name, c.owner_user_id, u.display_name AS owner_name
     FROM companions c
     JOIN users u ON u.id = c.owner_user_id
     WHERE c.id = $1 AND c.owner_user_id NOT LIKE 'seed_%'`,
    [targetCompanionId],
  );
  if (targetRes.rows.length === 0) {
    throw new Error('TARGET_NOT_FOUND: Companion not found.');
  }
  const target = targetRes.rows[0];
  const targetUserId = String(target.owner_user_id);

  const blockCheck = await db.query(
    `SELECT 1 FROM user_blocks
     WHERE (blocker_user_id = $1 AND blocked_user_id = $2)
        OR (blocker_user_id = $2 AND blocked_user_id = $1)`,
    [senderUserId, targetUserId],
  );
  if (blockCheck.rows.length > 0) {
    throw new Error('ENCOUNTER_BLOCKED: Cannot send friend request to this user.');
  }

  const senderRes = await db.query<{ name: string; owner_name: string }>(
    `SELECT c.name, u.display_name AS owner_name FROM companions c JOIN users u ON u.id = c.owner_user_id WHERE c.id = $1`,
    [senderCompanionId],
  );
  const senderPetName = senderRes.rows[0]?.name ?? 'A friend';
  const senderOwnerName = senderRes.rows[0]?.owner_name ?? 'Owner';

  // Already friends?
  const [aId, bId] =
    senderCompanionId < targetCompanionId ? [senderCompanionId, targetCompanionId] : [targetCompanionId, senderCompanionId];
  const relCheck = await db.query<{ stage: string; muted: boolean }>(
    'SELECT stage, muted FROM companion_relationships WHERE companion_a_id = $1 AND companion_b_id = $2',
    [aId, bId],
  );
  if (relCheck.rows.length > 0 && !relCheck.rows[0].muted && ['friend', 'close_friend'].includes(relCheck.rows[0].stage)) {
    return { status: 'already_friends', message: `You and ${String(target.name)} are already friends!` };
  }

  // Inverse pending request exists -> auto accept!
  const inverse = await db.query<{ id: string }>(
    `SELECT id FROM friend_requests
     WHERE sender_companion_id = $1 AND target_companion_id = $2 AND status = 'PENDING'
     LIMIT 1`,
    [targetCompanionId, senderCompanionId],
  );
  if (inverse.rows.length > 0) {
    await db.query(`UPDATE friend_requests SET status = 'ACCEPTED', responded_at = NOW() WHERE id = $1`, [
      inverse.rows[0].id,
    ]);
    await promotePairToFriends(db, senderCompanionId, targetCompanionId);
    await db.query(
      `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body)
       VALUES ($1, $2, $3, 'friend_accepted', $4, $5)`,
      [
        generateId('ntf'),
        targetUserId,
        targetCompanionId,
        `You and ${senderPetName} are now friends!`,
        `${senderOwnerName} accepted your friend request. You can now visit homes, chat, and join meetups together!`,
      ],
    );
    return { status: 'accepted', requestId: inverse.rows[0].id, message: `You and ${String(target.name)} are now friends!` };
  }

  // Duplicate outgoing pending request?
  const dup = await db.query<{ id: string }>(
    `SELECT id FROM friend_requests
     WHERE sender_companion_id = $1 AND target_companion_id = $2 AND status = 'PENDING'
     LIMIT 1`,
    [senderCompanionId, targetCompanionId],
  );
  if (dup.rows.length > 0) {
    return { status: 'pending', requestId: dup.rows[0].id, message: 'Friend request already sent.' };
  }

  const reqId = generateId('frq');
  await db.query(
    `INSERT INTO friend_requests
      (id, sender_user_id, sender_companion_id, target_user_id, target_companion_id, status)
     VALUES ($1, $2, $3, $4, $5, 'PENDING')`,
    [reqId, senderUserId, senderCompanionId, targetUserId, targetCompanionId],
  );

  await db.query(
    `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body)
     VALUES ($1, $2, $3, 'friend_request', $4, $5)`,
    [
      generateId('ntf'),
      targetUserId,
      targetCompanionId,
      `New Friend Request from ${senderPetName}`,
      `${senderOwnerName} (${senderPetName}) wants to become friends! Open the Friends tab to accept.`,
    ],
  );

  return { status: 'pending', requestId: reqId, message: `Friend request sent to ${String(target.name)}!` };
}

export async function respondFriendRequest(
  db: DbClient,
  userId: string,
  companionId: string,
  requestId: string,
  action: 'accept' | 'decline' | 'cancel',
) {
  const res = await db.query<Record<string, unknown>>('SELECT * FROM friend_requests WHERE id = $1', [requestId]);
  if (res.rows.length === 0) throw new Error('REQUEST_NOT_FOUND: Friend request not found.');
  const req = res.rows[0];
  if (req.status !== 'PENDING') throw new Error('REQUEST_CLOSED: This friend request was already handled.');

  const isSender = String(req.sender_companion_id) === companionId;
  const isTarget = String(req.target_companion_id) === companionId;
  if (action === 'cancel' && !isSender) throw new Error('FORBIDDEN: Only the sender can cancel a request.');
  if ((action === 'accept' || action === 'decline') && !isTarget) {
    throw new Error('FORBIDDEN: Only the recipient can accept or decline this request.');
  }

  const nextStatus = action === 'accept' ? 'ACCEPTED' : action === 'decline' ? 'DECLINED' : 'CANCELLED';
  await db.query('UPDATE friend_requests SET status = $1, responded_at = NOW() WHERE id = $2', [nextStatus, requestId]);

  if (action === 'accept') {
    await promotePairToFriends(db, String(req.sender_companion_id), String(req.target_companion_id));
    const targetInfo = await db.query<{ name: string; owner_name: string }>(
      `SELECT c.name, u.display_name AS owner_name FROM companions c JOIN users u ON u.id = c.owner_user_id WHERE c.id = $1`,
      [companionId],
    );
    const petName = targetInfo.rows[0]?.name ?? 'Your friend';
    const ownerName = targetInfo.rows[0]?.owner_name ?? 'Owner';
    await db.query(
      `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body)
       VALUES ($1, $2, $3, 'friend_accepted', $4, $5)`,
      [
        generateId('ntf'),
        String(req.sender_user_id),
        String(req.sender_companion_id),
        `${petName} accepted your friend request!`,
        `${ownerName} (${petName}) is now your friend. You can visit each other's homes, chat, and join meetups!`,
      ],
    );
  }

  return { ok: true, status: nextStatus, userId };
}

export async function removeFriend(db: DbClient, companionId: string, targetCompanionId: string) {
  const [aId, bId] = companionId < targetCompanionId ? [companionId, targetCompanionId] : [targetCompanionId, companionId];
  await db.query(
    `UPDATE companion_relationships
     SET stage = 'acquaintance', updated_at = NOW()
     WHERE companion_a_id = $1 AND companion_b_id = $2`,
    [aId, bId],
  );
  await db.query(
    `UPDATE friend_requests
     SET status = 'CANCELLED', responded_at = NOW()
     WHERE status IN ('PENDING', 'ACCEPTED')
       AND ((sender_companion_id = $1 AND target_companion_id = $2)
         OR (sender_companion_id = $2 AND target_companion_id = $1))`,
    [companionId, targetCompanionId],
  );
  return { ok: true };
}

// ============================================================
// PERSISTENT SHARED COMMUNITY NOTICEBOARD
// ============================================================

export async function listNoticeboardNotes(db: DbClient, userId: string, destinationId?: string) {
  const res = await db.query<Record<string, unknown>>(
    `SELECT n.*,
            EXISTS (SELECT 1 FROM community_board_likes l WHERE l.note_id = n.id AND l.user_id = $1) AS liked_by_me
     FROM community_board_notes n
     ${destinationId ? 'WHERE n.destination_id = $2' : ''}
     ORDER BY n.created_at DESC
     LIMIT 40`,
    destinationId ? [userId, destinationId] : [userId],
  );

  return res.rows.map((r) => ({
    id: String(r.id),
    destinationId: String(r.destination_id),
    authorUserId: String(r.author_user_id),
    authorCompanionId: String(r.author_companion_id),
    authorPetName: String(r.author_pet_name),
    authorOwnerName: String(r.author_owner_name),
    text: String(r.text),
    color: String(r.color),
    likesCount: Number(r.likes_count),
    likedByMe: Boolean(r.liked_by_me),
    isMine: String(r.author_user_id) === userId,
    createdAt: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function createNoticeboardNote(
  db: DbClient,
  userId: string,
  companionId: string,
  input: { destinationId: string; text: string; color?: string },
) {
  const text = input.text.trim().slice(0, 220);
  if (text.length < 2) throw new Error('VALIDATION_ERROR: Note text is too short.');
  const destId = DESTINATIONS[input.destinationId as DestinationId]?.id ?? 'park';
  const allowedColors = ['#fef3c7', '#dcfce7', '#dbeafe', '#fce7f3', '#ede9fe'];
  const color = input.color && allowedColors.includes(input.color) ? input.color : allowedColors[Math.floor(Math.random() * allowedColors.length)]!;

  const info = await db.query<{ pet_name: string; owner_name: string }>(
    `SELECT c.name AS pet_name, u.display_name AS owner_name
     FROM companions c JOIN users u ON u.id = c.owner_user_id
     WHERE c.id = $1`,
    [companionId],
  );
  const petName = info.rows[0]?.pet_name ?? 'Piku';
  const ownerName = info.rows[0]?.owner_name ?? 'Owner';
  const id = generateId('note');

  await db.query(
    `INSERT INTO community_board_notes
      (id, destination_id, author_user_id, author_companion_id, author_pet_name, author_owner_name, text, color, likes_count)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0)`,
    [id, destId, userId, companionId, petName, ownerName, text, color],
  );

  return {
    id,
    destinationId: destId,
    authorUserId: userId,
    authorCompanionId: companionId,
    authorPetName: petName,
    authorOwnerName: ownerName,
    text,
    color,
    likesCount: 0,
    likedByMe: false,
    isMine: true,
    createdAt: new Date().toISOString(),
  };
}

export async function toggleNoticeboardLike(db: DbClient, userId: string, noteId: string) {
  const noteCheck = await db.query<{ id: string }>('SELECT id FROM community_board_notes WHERE id = $1', [noteId]);
  if (noteCheck.rows.length === 0) throw new Error('NOTE_NOT_FOUND: Noticeboard note not found.');

  let liked = false;
  let likesCount = 0;
  await db.transaction(async (tx) => {
    const existing = await tx.query('SELECT 1 FROM community_board_likes WHERE note_id = $1 AND user_id = $2', [
      noteId,
      userId,
    ]);
    if (existing.rows.length > 0) {
      await tx.query('DELETE FROM community_board_likes WHERE note_id = $1 AND user_id = $2', [noteId, userId]);
      liked = false;
    } else {
      await tx.query('INSERT INTO community_board_likes (note_id, user_id) VALUES ($1, $2)', [noteId, userId]);
      liked = true;
    }
    const cnt = await tx.query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM community_board_likes WHERE note_id = $1', [
      noteId,
    ]);
    likesCount = Number(cnt.rows[0]?.cnt ?? 0);
    await tx.query('UPDATE community_board_notes SET likes_count = $1 WHERE id = $2', [likesCount, noteId]);
  });

  return { ok: true, liked, likesCount };
}

export async function deleteNoticeboardNote(db: DbClient, userId: string, noteId: string) {
  const res = await db.query('DELETE FROM community_board_notes WHERE id = $1 AND author_user_id = $2 RETURNING id', [
    noteId,
    userId,
  ]);
  if (res.rows.length === 0) throw new Error('FORBIDDEN: Note not found or not owned by you.');
  return { ok: true };
}

// ============================================================
// OWNER-TO-OWNER DIRECT CHAT + LIVE WORLD CHAT
// ============================================================

function makeOwnerThreadKey(userA: string, userB: string): string {
  return userA < userB ? `${userA}__${userB}` : `${userB}__${userA}`;
}

export async function listOwnerChatThreads(db: DbClient, userId: string) {
  const msgRes = await db.query<Record<string, unknown>>(
    `SELECT m.*,
            CASE WHEN m.sender_user_id = $1 THEN m.recipient_user_id ELSE m.sender_user_id END AS other_user_id
     FROM owner_messages m
     WHERE m.sender_user_id = $1 OR m.recipient_user_id = $1
     ORDER BY m.created_at DESC
     LIMIT 200`,
    [userId],
  );

  const threadMap = new Map<
    string,
    {
      otherUserId: string;
      lastBody: string;
      lastAt: string;
      unreadCount: number;
    }
  >();

  for (const r of msgRes.rows) {
    const otherId = String(r.other_user_id);
    const existing = threadMap.get(otherId);
    const isUnread = String(r.recipient_user_id) === userId && !r.read_at;
    if (!existing) {
      threadMap.set(otherId, {
        otherUserId: otherId,
        lastBody: String(r.body),
        lastAt: new Date(String(r.created_at)).toISOString(),
        unreadCount: isUnread ? 1 : 0,
      });
    } else if (isUnread) {
      existing.unreadCount += 1;
    }
  }

  const otherIds = [...threadMap.keys()];
  const userInfo = new Map<string, { ownerName: string; petName: string; petHandle: string; companionId: string | null }>();
  if (otherIds.length > 0) {
    const infoRes = await db.query<Record<string, unknown>>(
      `SELECT u.id AS user_id, u.display_name, u.username, c.id AS companion_id, c.name AS pet_name
       FROM users u
       LEFT JOIN companions c ON c.owner_user_id = u.id
       WHERE u.id = ANY($1::text[])`,
      [otherIds],
    );
    for (const row of infoRes.rows) {
      const petName = row.pet_name ? String(row.pet_name) : 'Companion';
      const uname = row.username ? String(row.username) : '';
      userInfo.set(String(row.user_id), {
        ownerName: String(row.display_name ?? 'Owner'),
        petName,
        petHandle: uname ? `@${uname}` : petName,
        companionId: row.companion_id ? String(row.companion_id) : null,
      });
    }
  }

  let totalUnread = 0;
  const threads = [...threadMap.values()].map((t) => {
    totalUnread += t.unreadCount;
    const info = userInfo.get(t.otherUserId);
    return {
      ...t,
      otherOwnerName: info?.ownerName ?? 'Owner',
      otherPetName: info?.petName ?? 'Companion',
      otherPetHandle: info?.petHandle ?? 'Companion',
      otherCompanionId: info?.companionId ?? null,
    };
  });

  return { threads, totalUnread };
}

export async function getOwnerChatMessages(db: DbClient, userId: string, otherUserId: string) {
  const threadKey = makeOwnerThreadKey(userId, otherUserId);
  await db.query(
    `UPDATE owner_messages SET read_at = NOW()
     WHERE thread_key = $1 AND recipient_user_id = $2 AND read_at IS NULL`,
    [threadKey, userId],
  );
  const res = await db.query<Record<string, unknown>>(
    `SELECT * FROM owner_messages
     WHERE thread_key = $1
     ORDER BY created_at ASC
     LIMIT 80`,
    [threadKey],
  );
  return res.rows.map((r) => ({
    id: String(r.id),
    senderUserId: String(r.sender_user_id),
    recipientUserId: String(r.recipient_user_id),
    senderName: String(r.sender_name),
    body: String(r.body),
    isMine: String(r.sender_user_id) === userId,
    readAt: r.read_at ? new Date(String(r.read_at)).toISOString() : null,
    createdAt: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function sendOwnerDirectMessage(db: DbClient, senderUserId: string, recipientUserId: string, rawBody: string) {
  if (senderUserId === recipientUserId) {
    throw new Error('SELF_NOT_ALLOWED: You cannot message yourself.');
  }
  const body = rawBody.trim().slice(0, 600);
  if (!body) throw new Error('VALIDATION_ERROR: Message cannot be empty.');

  const blockCheck = await db.query(
    `SELECT 1 FROM user_blocks
     WHERE (blocker_user_id = $1 AND blocked_user_id = $2)
        OR (blocker_user_id = $2 AND blocked_user_id = $1)`,
    [senderUserId, recipientUserId],
  );
  if (blockCheck.rows.length > 0) {
    throw new Error('ENCOUNTER_BLOCKED: Messaging is blocked between these accounts.');
  }

  const usersRes = await db.query<{ id: string; display_name: string; comp_id: string | null }>(
    `SELECT u.id, u.display_name, c.id AS comp_id
     FROM users u
     LEFT JOIN companions c ON c.owner_user_id = u.id
     WHERE u.id IN ($1, $2)`,
    [senderUserId, recipientUserId],
  );
  const sender = usersRes.rows.find((u) => u.id === senderUserId);
  const recipient = usersRes.rows.find((u) => u.id === recipientUserId);
  if (!recipient) throw new Error('TARGET_NOT_FOUND: Recipient user not found.');

  const id = generateId('omsg');
  const threadKey = makeOwnerThreadKey(senderUserId, recipientUserId);
  const senderName = sender?.display_name ?? 'Owner';
  const now = new Date().toISOString();

  await db.query(
    `INSERT INTO owner_messages (id, thread_key, sender_user_id, recipient_user_id, sender_name, body, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, threadKey, senderUserId, recipientUserId, senderName, body, now],
  );

  if (recipient.comp_id && !recipientUserId.startsWith('seed_')) {
    await db.query(
      `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body)
       VALUES ($1, $2, $3, 'owner_message', $4, $5)`,
      [
        generateId('ntf'),
        recipientUserId,
        recipient.comp_id,
        `New message from ${senderName}`,
        body.slice(0, 120),
      ],
    );
  }

  return {
    id,
    senderUserId,
    recipientUserId,
    senderName,
    body,
    isMine: true,
    readAt: null,
    createdAt: now,
  };
}

export async function listWorldChatMessages(db: DbClient, userId: string, destinationId: string) {
  const destId = DESTINATIONS[destinationId as DestinationId]?.id ?? 'park';
  const res = await db.query<Record<string, unknown>>(
    `SELECT * FROM world_chat_messages
     WHERE destination_id = $1
     ORDER BY created_at DESC
     LIMIT 50`,
    [destId],
  );
  return res.rows.reverse().map((r) => ({
    id: String(r.id),
    destinationId: String(r.destination_id),
    senderUserId: String(r.sender_user_id),
    senderCompanionId: String(r.sender_companion_id),
    senderOwnerName: String(r.sender_owner_name),
    senderPetName: String(r.sender_pet_name),
    body: String(r.body),
    isMine: String(r.sender_user_id) === userId,
    createdAt: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function postWorldChatMessage(
  db: DbClient,
  userId: string,
  companionId: string,
  destinationId: string,
  rawBody: string,
) {
  const body = rawBody.trim().slice(0, 320);
  if (!body) throw new Error('VALIDATION_ERROR: World chat message cannot be empty.');
  const destId = DESTINATIONS[destinationId as DestinationId]?.id ?? 'park';

  const info = await db.query<{ pet_name: string; owner_name: string }>(
    `SELECT c.name AS pet_name, u.display_name AS owner_name
     FROM companions c JOIN users u ON u.id = c.owner_user_id WHERE c.id = $1`,
    [companionId],
  );
  const id = generateId('wchat');
  const now = new Date().toISOString();
  const petName = info.rows[0]?.pet_name ?? 'Piku';
  const ownerName = info.rows[0]?.owner_name ?? 'Owner';

  await db.query(
    `INSERT INTO world_chat_messages
      (id, destination_id, sender_user_id, sender_companion_id, sender_owner_name, sender_pet_name, body, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, destId, userId, companionId, ownerName, petName, body, now],
  );

  return {
    id,
    destinationId: destId,
    senderUserId: userId,
    senderCompanionId: companionId,
    senderOwnerName: ownerName,
    senderPetName: petName,
    body,
    isMine: true,
    createdAt: now,
  };
}

// ============================================================
// OWNER MEETUPS (HOST, NOTIFY FRIENDS, 1-CLICK JOIN + COIN BONUS)
// ============================================================

export async function listWorldMeetups(db: DbClient, userId: string) {
  const res = await db.query<Record<string, unknown>>(
    `SELECT m.*,
            (SELECT COUNT(*)::int FROM world_meetup_attendees a WHERE a.meetup_id = m.id) AS attendee_count,
            EXISTS (SELECT 1 FROM world_meetup_attendees a2 WHERE a2.meetup_id = m.id AND a2.user_id = $1) AS joined_by_me
     FROM world_meetups m
     WHERE m.status = 'OPEN'
     ORDER BY m.created_at DESC
     LIMIT 20`,
    [userId],
  );

  const meetups = [];
  for (const r of res.rows) {
    const attRes = await db.query<{ pet_name: string; owner_name: string; user_id: string }>(
      `SELECT c.name AS pet_name, u.display_name AS owner_name, a.user_id
       FROM world_meetup_attendees a
       JOIN companions c ON c.id = a.companion_id
       JOIN users u ON u.id = a.user_id
       WHERE a.meetup_id = $1
       ORDER BY a.joined_at ASC
       LIMIT 12`,
      [r.id],
    );
    meetups.push({
      id: String(r.id),
      hostUserId: String(r.host_user_id),
      hostCompanionId: String(r.host_companion_id),
      hostOwnerName: String(r.host_owner_name),
      hostPetName: String(r.host_pet_name),
      destinationId: String(r.destination_id) as DestinationId,
      title: String(r.title),
      spotX: Number(r.spot_x),
      spotZ: Number(r.spot_z),
      status: String(r.status),
      attendeeCount: Number(r.attendee_count ?? 1),
      joinedByMe: Boolean(r.joined_by_me),
      isHost: String(r.host_user_id) === userId,
      attendees: attRes.rows.map((a) => ({
        userId: a.user_id,
        petName: a.pet_name,
        ownerName: a.owner_name,
      })),
      createdAt: new Date(String(r.created_at)).toISOString(),
    });
  }
  return meetups;
}

export async function createWorldMeetup(
  db: DbClient,
  userId: string,
  companionId: string,
  input: { destinationId: string; title: string; spotX?: number; spotZ?: number },
) {
  const destId = (DESTINATIONS[input.destinationId as DestinationId]?.id ?? 'park') as DestinationId;
  const destName = DESTINATIONS[destId]?.name ?? destId;
  const title = input.title.trim().slice(0, 80) || `${destName} Hangout`;
  const spotX = Number.isFinite(input.spotX) ? Number(input.spotX) : 0;
  const spotZ = Number.isFinite(input.spotZ) ? Number(input.spotZ) : 6;

  const info = await db.query<{ pet_name: string; owner_name: string }>(
    `SELECT c.name AS pet_name, u.display_name AS owner_name
     FROM companions c JOIN users u ON u.id = c.owner_user_id WHERE c.id = $1`,
    [companionId],
  );
  const hostPetName = info.rows[0]?.pet_name ?? 'Piku';
  const hostOwnerName = info.rows[0]?.owner_name ?? 'Owner';
  const id = generateId('meet');

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO world_meetups
        (id, host_user_id, host_companion_id, host_owner_name, host_pet_name, destination_id, title, spot_x, spot_z, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'OPEN')`,
      [id, userId, companionId, hostOwnerName, hostPetName, destId, title, spotX, spotZ],
    );
    await tx.query(
      `INSERT INTO world_meetup_attendees (meetup_id, user_id, companion_id, bonus_awarded)
       VALUES ($1, $2, $3, FALSE) ON CONFLICT DO NOTHING`,
      [id, userId, companionId],
    );

    // Notify all real friends!
    const friendsRes = await tx.query<{ other_comp_id: string; other_user_id: string }>(
      `SELECT CASE WHEN r.companion_a_id = $1 THEN r.companion_b_id ELSE r.companion_a_id END AS other_comp_id,
              c.owner_user_id AS other_user_id
       FROM companion_relationships r
       JOIN companions c ON c.id = (CASE WHEN r.companion_a_id = $1 THEN r.companion_b_id ELSE r.companion_a_id END)
       WHERE (r.companion_a_id = $1 OR r.companion_b_id = $1)
         AND r.muted = FALSE
         AND r.stage IN ('friend', 'close_friend')
         AND c.owner_user_id NOT LIKE 'seed_%'`,
      [companionId],
    );
    for (const f of friendsRes.rows) {
      await tx.query(
        `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body)
         VALUES ($1, $2, $3, 'world_meetup', $4, $5)`,
        [
          generateId('ntf'),
          f.other_user_id,
          f.other_comp_id,
          `Owner Meetup: ${title}`,
          `${hostOwnerName} (${hostPetName}) started a meetup at ${destName}! Join in 1 click for +20 Star Coins.`,
        ],
      );
    }
  });

  return {
    id,
    hostUserId: userId,
    hostCompanionId: companionId,
    hostOwnerName,
    hostPetName,
    destinationId: destId,
    title,
    spotX,
    spotZ,
    status: 'OPEN',
  };
}

export async function joinWorldMeetup(db: DbClient, userId: string, companionId: string, meetupId: string) {
  const mRes = await db.query<Record<string, unknown>>('SELECT * FROM world_meetups WHERE id = $1', [meetupId]);
  if (mRes.rows.length === 0) throw new Error('MEETUP_NOT_FOUND: Meetup not found.');
  const m = mRes.rows[0];
  if (m.status !== 'OPEN') throw new Error('MEETUP_CLOSED: This meetup has already ended.');

  const destId = String(m.destination_id) as DestinationId;
  const hostUserId = String(m.host_user_id);
  const hostCompId = String(m.host_companion_id);
  let bonusCoins = 0;

  await db.transaction(async (tx) => {
    const existing = await tx.query<{ bonus_awarded: boolean }>(
      'SELECT bonus_awarded FROM world_meetup_attendees WHERE meetup_id = $1 AND user_id = $2',
      [meetupId, userId],
    );

    if (existing.rows.length === 0) {
      const awardJoiner = userId !== hostUserId;
      bonusCoins = awardJoiner ? 20 : 0;
      await tx.query(
        `INSERT INTO world_meetup_attendees (meetup_id, user_id, companion_id, bonus_awarded)
         VALUES ($1, $2, $3, $4)`,
        [meetupId, userId, companionId, awardJoiner],
      );

      if (awardJoiner) {
        await grantCoinsTx(tx, companionId, 20, 'owner_meetup', `Joined meetup "${String(m.title)}"`);
        // Also award the host their +20 Star Coin Meetup Bonus once the first real player joins!
        const hostAtt = await tx.query<{ bonus_awarded: boolean }>(
          'SELECT bonus_awarded FROM world_meetup_attendees WHERE meetup_id = $1 AND user_id = $2',
          [meetupId, hostUserId],
        );
        if (hostAtt.rows.length > 0 && !hostAtt.rows[0].bonus_awarded) {
          await tx.query(
            'UPDATE world_meetup_attendees SET bonus_awarded = TRUE WHERE meetup_id = $1 AND user_id = $2',
            [meetupId, hostUserId],
          );
          await grantCoinsTx(tx, hostCompId, 20, 'owner_meetup', `Hosted meetup "${String(m.title)}"`);
        }
      }
    }

    // Move joiner into the meetup destination & spot immediately
    await tx.query(
      `UPDATE companion_state_snapshots SET current_destination = $1, updated_at = NOW() WHERE companion_id = $2`,
      [destId, companionId],
    );
    await tx.query(
      `INSERT INTO world_live_presence (companion_id, user_id, destination_id, x, z, yaw, animation_clip, is_online, updated_at)
       VALUES ($1, $2, $3, $4, $5, 0, 'celebrate', TRUE, NOW())
       ON CONFLICT (companion_id) DO UPDATE SET
         destination_id = EXCLUDED.destination_id,
         x = EXCLUDED.x,
         z = EXCLUDED.z,
         animation_clip = 'celebrate',
         is_online = TRUE,
         updated_at = NOW()`,
      [companionId, userId, destId, Number(m.spot_x), Number(m.spot_z)],
    );
  });

  return {
    ok: true,
    meetupId,
    destinationId: destId,
    spotX: Number(m.spot_x),
    spotZ: Number(m.spot_z),
    title: String(m.title),
    bonusCoins,
  };
}

export async function closeWorldMeetup(db: DbClient, userId: string, meetupId: string) {
  const res = await db.query(
    `UPDATE world_meetups SET status = 'CLOSED' WHERE id = $1 AND host_user_id = $2 RETURNING id`,
    [meetupId, userId],
  );
  if (res.rows.length === 0) throw new Error('FORBIDDEN: Only the host can close this meetup.');
  return { ok: true };
}

async function grantCoinsTx(
  tx: DbExecutor,
  companionId: string,
  amount: number,
  source: string,
  description: string,
) {
  const now = new Date().toISOString();
  const ex = await tx.query<{ instance_id: string; quantity: number }>(
    `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
    [companionId],
  );
  let nextBal = amount;
  if (ex.rows.length > 0) {
    nextBal = Number(ex.rows[0].quantity) + amount;
    await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
      nextBal,
      now,
      ex.rows[0].instance_id,
    ]);
  } else {
    await tx.query(
      `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
       VALUES ($1, $2, 'currency_star_coin', $3, $4, $5)`,
      [generateId('inv'), companionId, amount, source, now],
    );
  }
  await recordCoinLedgerEntry(tx, companionId, amount, nextBal, source, description);
}

// ============================================================
// LIVE MUTUAL HOME VISITS (HOST SEES VISITORS + CAN KICK OUT)
// ============================================================

export async function listActiveHomeVisitorsForHost(db: DbClient, hostUserId: string, hostCompanionId: string) {
  // Auto-expire visits where the visitor stopped heartbeating for > 60s
  await db.query(
    `UPDATE active_home_visits
     SET status = 'LEFT', ended_at = NOW()
     WHERE host_companion_id = $1
       AND status = 'ACTIVE'
       AND updated_at < NOW() - INTERVAL '60 seconds'`,
    [hostCompanionId],
  );

  const res = await db.query<Record<string, unknown>>(
    `SELECT v.*,
            c.name AS visitor_pet_name, c.species_id AS visitor_species_id, c.active_outfit_state AS visitor_outfit_state,
            u.display_name AS visitor_owner_name, u.username AS visitor_username
     FROM active_home_visits v
     JOIN companions c ON c.id = v.visitor_companion_id
     JOIN users u ON u.id = v.visitor_user_id
     WHERE v.host_user_id = $1
       AND v.host_companion_id = $2
       AND v.status = 'ACTIVE'
     ORDER BY v.created_at ASC`,
    [hostUserId, hostCompanionId],
  );

  return res.rows.map((r) => ({
    visitId: String(r.id),
    visitorUserId: String(r.visitor_user_id),
    visitorCompanionId: String(r.visitor_companion_id),
    visitorName: String(r.visitor_pet_name),
    visitorSpeciesId: String(r.visitor_species_id),
    visitorOutfitState: String(r.visitor_outfit_state ?? 'bare'),
    visitorOwnerName: String(r.visitor_owner_name ?? 'Owner'),
    visitorUsername: r.visitor_username ? String(r.visitor_username) : '',
    x: Number(r.visitor_x ?? -0.95),
    z: Number(r.visitor_z ?? 1.15),
    yaw: Number(r.visitor_yaw ?? 0.6),
    animationClip: String(r.visitor_anim ?? 'idle'),
    startedAt: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function kickHomeVisitor(db: DbClient, hostUserId: string, visitId: string) {
  const res = await db.query<Record<string, unknown>>(
    `UPDATE active_home_visits
     SET status = 'KICKED', ended_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND host_user_id = $2 AND status = 'ACTIVE'
     RETURNING *`,
    [visitId, hostUserId],
  );
  if (res.rows.length === 0) {
    throw new Error('VISIT_NOT_FOUND: Active guest visit not found.');
  }
  const row = res.rows[0];
  return {
    ok: true,
    visitId: String(row.id),
    visitorCompanionId: String(row.visitor_companion_id),
  };
}

export async function leaveActiveHomeVisit(db: DbClient, visitorUserId: string, visitId: string) {
  await db.query(
    `UPDATE active_home_visits
     SET status = 'LEFT', ended_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND visitor_user_id = $2 AND status = 'ACTIVE'`,
    [visitId, visitorUserId],
  );
  return { ok: true };
}

export async function heartbeatActiveHomeVisit(
  db: DbClient,
  visitorUserId: string,
  visitId: string,
  pose?: { x?: number; z?: number; yaw?: number; animationClip?: string },
) {
  await db.query('UPDATE users SET last_seen_at = NOW() WHERE id = $1', [visitorUserId]);

  const res = await db.query<Record<string, unknown>>(
    `SELECT v.*, hc.name AS host_pet_name, hu.display_name AS host_owner_name, hu.username AS host_username, hu.last_seen_at AS host_last_seen_at
     FROM active_home_visits v
     JOIN companions hc ON hc.id = v.host_companion_id
     JOIN users hu ON hu.id = v.host_user_id
     WHERE v.id = $1 AND v.visitor_user_id = $2`,
    [visitId, visitorUserId],
  );
  if (res.rows.length === 0) {
    return { status: 'LEFT', hostName: 'Host', hostUsername: '' };
  }
  const row = res.rows[0];
  const hostSeenMs = row.host_last_seen_at ? new Date(String(row.host_last_seen_at)).getTime() : 0;
  const hostOnline = hostSeenMs > 0 && Date.now() - hostSeenMs <= 60_000;

  if (row.status === 'ACTIVE' && !hostOnline) {
    await db.query(`UPDATE active_home_visits SET status = 'LEFT', ended_at = NOW() WHERE id = $1`, [visitId]);
    return {
      status: 'HOST_OFFLINE',
      hostName: String(row.host_pet_name),
      hostUsername: row.host_username ? String(row.host_username) : '',
    };
  }

  if (row.status === 'ACTIVE') {
    const x = Number.isFinite(pose?.x) ? Math.max(-6.5, Math.min(6.5, Number(pose?.x))) : Number(row.visitor_x);
    const z = Number.isFinite(pose?.z) ? Math.max(-5.5, Math.min(5.5, Number(pose?.z))) : Number(row.visitor_z);
    const yaw = Number.isFinite(pose?.yaw) ? Number(pose?.yaw) : Number(row.visitor_yaw);
    const anim = pose?.animationClip ? String(pose.animationClip).slice(0, 32) : String(row.visitor_anim);
    await db.query(
      `UPDATE active_home_visits
       SET visitor_x = $1, visitor_z = $2, visitor_yaw = $3, visitor_anim = $4, updated_at = NOW()
       WHERE id = $5`,
      [x, z, yaw, anim, visitId],
    );
  }

  return {
    status: String(row.status),
    hostName: String(row.host_pet_name),
    hostUsername: row.host_username ? String(row.host_username) : '',
  };
}
