import {
  DESTINATIONS,
  ITEM_CATALOGUE,
  type CompanionEncounter,
  type CompanionEvent,
  type CompanionPresence,
  type CompanionRelationship,
  type DestinationId,
  type PersonalityDimensions,
} from '@piku/shared';
import {
  buildMemoryRecord,
  deriveRelationshipStage,
  resolveEncounterOutcome,
} from '@piku/engine';
import { generateId, type DbClient } from '@piku/db';
import { recordCoinLedgerEntry } from './economy.service.js';
import { validateConversationReply } from '@piku/sprite-runtime';

export async function getVisibleCompanions(
  db: DbClient,
  viewerUserId: string,
  viewerCompanionId: string,
  destinationFilter?: DestinationId,
): Promise<CompanionPresence[]> {
  const res = await db.query<Record<string, unknown>>(
    `SELECT p.*, c.name AS companion_name, c.species_id, c.active_outfit_state, c.owner_user_id, c.pet_tag,
            u.display_name AS owner_name, u.username AS owner_username, u.last_seen_at AS user_last_seen_at,
            lp.x AS live_x, lp.z AS live_z, lp.yaw AS live_yaw, lp.animation_clip AS live_anim, lp.is_online AS lp_online, lp.updated_at AS live_updated_at,
            COALESCE(us.presence_visibility, p.visibility) AS effective_visibility,
            EXISTS (
              SELECT 1 FROM companion_relationships r2
              WHERE ((r2.companion_a_id = $1 AND r2.companion_b_id = p.companion_id)
                  OR (r2.companion_a_id = p.companion_id AND r2.companion_b_id = $1))
                AND r2.muted = FALSE
                AND r2.stage IN ('friend', 'close_friend')
            ) AS is_friend
     FROM companion_presence p
     JOIN companions c ON c.id = p.companion_id
     JOIN users u ON u.id = c.owner_user_id
     LEFT JOIN user_settings us ON us.user_id = c.owner_user_id
     LEFT JOIN world_live_presence lp ON lp.companion_id = p.companion_id AND lp.destination_id = p.destination_id
     WHERE p.companion_id != $1
       AND c.owner_user_id NOT LIKE 'seed_%'
       AND COALESCE(us.presence_visibility, p.visibility) != 'private'
       AND (
         COALESCE(us.presence_visibility, p.visibility) = 'public'
         OR (
           COALESCE(us.presence_visibility, p.visibility) = 'friends'
           AND EXISTS (
             SELECT 1 FROM companion_relationships r
             WHERE ((r.companion_a_id = $1 AND r.companion_b_id = p.companion_id)
                 OR (r.companion_a_id = p.companion_id AND r.companion_b_id = $1))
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
       ${destinationFilter ? 'AND p.destination_id = $3' : ''}
     ORDER BY COALESCE(lp.updated_at, u.last_seen_at, p.updated_at) DESC
     LIMIT 50`,
    destinationFilter ? [viewerCompanionId, viewerUserId, destinationFilter] : [viewerCompanionId, viewerUserId],
  );

  const nowMs = Date.now();
  return res.rows.map((r) => {
    const liveUpdatedMs = r.live_updated_at ? new Date(String(r.live_updated_at)).getTime() : 0;
    const lastSeenMs = r.user_last_seen_at ? new Date(String(r.user_last_seen_at)).getTime() : 0;
    const isOnline =
      (Boolean(r.lp_online) && liveUpdatedMs > 0 && nowMs - liveUpdatedMs <= 45_000) ||
      (lastSeenMs > 0 && nowMs - lastSeenMs <= 45_000);
    const petName = String(r.companion_name);
    const ownerUsername = r.owner_username ? String(r.owner_username) : '';
    return {
      companionId: String(r.companion_id),
      companionName: petName,
      speciesId: String(r.species_id),
      activeOutfitState: (r.active_outfit_state as CompanionPresence['activeOutfitState']) ?? 'bare',
      destinationId: r.destination_id as DestinationId,
      activityId: r.activity_id ? String(r.activity_id) : null,
      visibility: r.visibility as CompanionPresence['visibility'],
      availableForEncounter: Boolean(r.available_for_encounter),
      updatedAt: new Date(String(r.updated_at)).toISOString(),
      ownerUserId: String(r.owner_user_id),
      ownerName: String(r.owner_name ?? 'Owner'),
      ownerUsername: ownerUsername || undefined,
      petHandle: ownerUsername ? `@${ownerUsername}` : petName,
      isOnline,
      isFriend: Boolean(r.is_friend),
      liveX: r.live_x !== null && r.live_x !== undefined ? Number(r.live_x) : null,
      liveZ: r.live_z !== null && r.live_z !== undefined ? Number(r.live_z) : null,
      liveYaw: r.live_yaw !== null && r.live_yaw !== undefined ? Number(r.live_yaw) : null,
      animationClip: r.live_anim ? String(r.live_anim) : null,
    };
  });
}

export async function createSharedEncounter(
  db: DbClient,
  params: {
    companionOneId: string;
    companionTwoId: string;
    destinationId: DestinationId;
    activityId?: string;
  },
): Promise<{ encounter: CompanionEncounter; relationship: CompanionRelationship }> {
  if (params.companionOneId === params.companionTwoId) {
    throw new Error('Cannot create an encounter with self');
  }

  const [aId, bId] =
    params.companionOneId < params.companionTwoId
      ? [params.companionOneId, params.companionTwoId]
      : [params.companionTwoId, params.companionOneId];

  // Fetch both companions + owners + personalities
  const compRes = await db.query<Record<string, unknown>>(
    `SELECT c.id, c.name, c.owner_user_id, s.personality_json,
            COALESCE(us.presence_visibility, 'public') AS visibility
     FROM companions c
     JOIN companion_state_snapshots s ON s.companion_id = c.id
     LEFT JOIN user_settings us ON us.user_id = c.owner_user_id
     WHERE c.id IN ($1, $2)`,
    [aId, bId],
  );
  if (compRes.rows.length !== 2) {
    throw new Error('Both companions must exist for a shared-world encounter');
  }

  const compA = compRes.rows.find((r) => String(r.id) === aId)!;
  const compB = compRes.rows.find((r) => String(r.id) === bId)!;

  // Enforce visibility & block rules
  if (compA.visibility === 'private' || compB.visibility === 'private') {
    throw new Error('ENCOUNTER_FORBIDDEN: One of the companions has private visibility enabled.');
  }

  const blockCheck = await db.query(
    `SELECT 1 FROM user_blocks
     WHERE (blocker_user_id = $1 AND blocked_user_id = $2)
        OR (blocker_user_id = $2 AND blocked_user_id = $1)`,
    [compA.owner_user_id, compB.owner_user_id],
  );
  if (blockCheck.rows.length > 0) {
    throw new Error('ENCOUNTER_BLOCKED: Social interaction is blocked between these accounts.');
  }

  const existingRel = await db.query<Record<string, unknown>>(
    'SELECT * FROM companion_relationships WHERE companion_a_id = $1 AND companion_b_id = $2',
    [aId, bId],
  );
  // Enforce true friends-only visibility: if either companion is set to 'friends', require an established non-stranger relationship
  const isFriendConnected =
    existingRel.rows.length > 0 &&
    !Boolean(existingRel.rows[0].muted) &&
    String(existingRel.rows[0].stage) !== 'stranger';
  if ((compA.visibility === 'friends' || compB.visibility === 'friends') && !isFriendConnected) {
    throw new Error('ENCOUNTER_FORBIDDEN: This companion is currently visible to existing friends only.');
  }
  const priorShared = existingRel.rows[0] ? Number(existingRel.rows[0].shared_experience_count) : 0;
  const priorFam = existingRel.rows[0] ? Number(existingRel.rows[0].familiarity) : 0;
  const priorComfort = existingRel.rows[0] ? Number(existingRel.rows[0].comfort) : 20;

  const destName = DESTINATIONS[params.destinationId]?.name ?? params.destinationId;
  const encounterId = generateId('enc');
  const now = new Date().toISOString();

  const resolved = resolveEncounterOutcome({
    seed: `${encounterId}:${aId}:${bId}`,
    companionAName: String(compA.name),
    companionBName: String(compB.name),
    personalityA: compA.personality_json as PersonalityDimensions,
    personalityB: compB.personality_json as PersonalityDimensions,
    destinationName: destName,
    priorSharedCount: priorShared,
  });

  const nextFam = Math.min(100, priorFam + resolved.familiarityDelta);
  const nextComfort = Math.min(100, priorComfort + resolved.comfortDelta);
  const nextShared = priorShared + 1;
  const nextStage = deriveRelationshipStage(nextFam, nextComfort, nextShared);
  const activityId = params.activityId ?? 'socialize_greet';

  const eventAId = generateId('evt');
  const eventBId = generateId('evt');
  const relId = existingRel.rows[0] ? String(existingRel.rows[0].id) : generateId('rel');

  await db.transaction(async (tx) => {
    const makeEv = (id: string, compId: string, otherId: string, otherName: string): CompanionEvent => ({
      id,
      companionId: compId,
      type: 'SOCIAL_ENCOUNTER',
      actor: 'world',
      destinationId: params.destinationId,
      activityId,
      summary: resolved.summary,
      facts: {
        encounterId,
        otherCompanionId: otherId,
        otherCompanionName: otherName,
        participants: [String(compA.name), String(compB.name)],
        outcome: resolved.outcome,
        relationshipStage: nextStage,
      },
      emotionImpact: resolved.outcome === 'shy' ? 'curious' : 'happy',
      importanceHint: priorShared === 0 ? 0.85 : 0.68,
      idempotencyKey: `enc:${encounterId}:${compId}`,
      occurredAt: now,
      simulationTime: now,
      createdAt: now,
    });

    const evA = makeEv(eventAId, aId, bId, String(compB.name));
    const evB = makeEv(eventBId, bId, aId, String(compA.name));

    for (const ev of [evA, evB]) {
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, idempotency_key, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $12, $12)`,
        [
          ev.id,
          ev.companionId,
          ev.type,
          ev.actor,
          ev.destinationId,
          ev.activityId,
          ev.summary,
          JSON.stringify(ev.facts),
          ev.emotionImpact,
          ev.importanceHint,
          ev.idempotencyKey,
          now,
        ],
      );

      const mem = buildMemoryRecord(generateId('mem'), ev, ev.emotionImpact ?? 'happy', priorShared === 0);
      await tx.query(
        `INSERT INTO companion_memories
          (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)`,
        [
          mem.id,
          ev.companionId,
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
          now,
        ],
      );
    }

    await tx.query(
      `INSERT INTO companion_encounters
        (id, companion_a_id, companion_b_id, destination_id, activity_id, outcome, summary, event_a_id, event_b_id, occurred_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [encounterId, aId, bId, params.destinationId, activityId, resolved.outcome, resolved.summary, eventAId, eventBId, now],
    );

    await tx.query(
      `INSERT INTO companion_relationships
        (id, companion_a_id, companion_b_id, stage, familiarity, comfort, shared_experience_count, positive_evidence, negative_evidence, last_encounter_at, muted, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1, 0, $8, FALSE, $8)
       ON CONFLICT (companion_a_id, companion_b_id)
       DO UPDATE SET
         stage = EXCLUDED.stage,
         familiarity = EXCLUDED.familiarity,
         comfort = EXCLUDED.comfort,
         shared_experience_count = EXCLUDED.shared_experience_count,
         positive_evidence = companion_relationships.positive_evidence + 1,
         last_encounter_at = EXCLUDED.last_encounter_at,
         updated_at = EXCLUDED.updated_at`,
      [relId, aId, bId, nextStage, nextFam, nextComfort, nextShared, now],
    );

    // Enqueue gentle non-coercive social encounter notifications for owners who have them enabled
    for (const [ownerUid, myCompId, otherName] of [
      [String(compA.owner_user_id), aId, String(compB.name)],
      [String(compB.owner_user_id), bId, String(compA.name)],
    ] as const) {
      if (ownerUid.startsWith('seed_')) continue;
      const prefRes = await tx.query<{ notifications_enabled: boolean; social_notifications: boolean }>(
        'SELECT notifications_enabled, social_notifications FROM user_settings WHERE user_id = $1',
        [ownerUid],
      );
      const allowNotif =
        prefRes.rows.length === 0 ||
        (Boolean(prefRes.rows[0].notifications_enabled) && Boolean(prefRes.rows[0].social_notifications));
      if (allowNotif) {
        const title = `Met ${otherName} at ${destName}`;
        const dupRes = await tx.query<{ id: string }>(
          `SELECT id FROM notification_jobs
           WHERE user_id = $1 AND type = 'social_encounter' AND title = $2
             AND created_at > NOW() - INTERVAL '30 minutes'
           LIMIT 1`,
          [ownerUid, title],
        );
        if (dupRes.rows.length === 0) {
          await tx.query(
            `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
             VALUES ($1, $2, $3, 'social_encounter', $4, $5, NOW())`,
            [
              generateId('notif'),
              ownerUid,
              myCompId,
              title,
              resolved.summary,
            ],
          );
        }
      }
    }
  });

  const isOneA = params.companionOneId === aId;
  return {
    encounter: {
      id: encounterId,
      companionAId: aId,
      companionBId: bId,
      destinationId: params.destinationId,
      activityId,
      outcome: resolved.outcome,
      summary: resolved.summary,
      eventAId,
      eventBId,
      occurredAt: now,
    },
    relationship: {
      id: relId,
      companionAId: aId,
      companionBId: bId,
      otherCompanionId: isOneA ? bId : aId,
      otherCompanionName: isOneA ? String(compB.name) : String(compA.name),
      stage: nextStage,
      familiarity: nextFam,
      comfort: nextComfort,
      sharedExperienceCount: nextShared,
      positiveEvidence: (existingRel.rows[0] ? Number(existingRel.rows[0].positive_evidence) : 0) + 1,
      negativeEvidence: existingRel.rows[0] ? Number(existingRel.rows[0].negative_evidence) : 0,
      lastEncounterAt: now,
      muted: false,
    },
  };
}

export async function listRelationshipsForCompanion(
  db: DbClient,
  companionId: string,
): Promise<CompanionRelationship[]> {
  const res = await db.query<Record<string, unknown>>(
    `SELECT r.*,
            ca.name AS name_a, ca.owner_user_id AS owner_a, ca.species_id AS species_a,
            ua.display_name AS owner_name_a, ua.username AS username_a, ua.last_seen_at AS seen_a,
            pa.destination_id AS dest_a, lpa.is_online AS lp_on_a, lpa.updated_at AS live_a,
            cb.name AS name_b, cb.owner_user_id AS owner_b, cb.species_id AS species_b,
            ub.display_name AS owner_name_b, ub.username AS username_b, ub.last_seen_at AS seen_b,
            pb.destination_id AS dest_b, lpb.is_online AS lp_on_b, lpb.updated_at AS live_b
     FROM companion_relationships r
     JOIN companions ca ON ca.id = r.companion_a_id
     JOIN users ua ON ua.id = ca.owner_user_id
     LEFT JOIN companion_presence pa ON pa.companion_id = ca.id
     LEFT JOIN world_live_presence lpa ON lpa.companion_id = ca.id
     JOIN companions cb ON cb.id = r.companion_b_id
     JOIN users ub ON ub.id = cb.owner_user_id
     LEFT JOIN companion_presence pb ON pb.companion_id = cb.id
     LEFT JOIN world_live_presence lpb ON lpb.companion_id = cb.id
     WHERE (r.companion_a_id = $1 OR r.companion_b_id = $1)
       AND ca.owner_user_id NOT LIKE 'seed_%'
       AND cb.owner_user_id NOT LIKE 'seed_%'
     ORDER BY r.familiarity DESC, r.updated_at DESC`,
    [companionId],
  );

  const nowMs = Date.now();
  return res.rows.map((r) => {
    const isA = String(r.companion_a_id) === companionId;
    const otherName = isA ? String(r.name_b) : String(r.name_a);
    const otherUsername = isA ? (r.username_b ? String(r.username_b) : '') : (r.username_a ? String(r.username_a) : '');
    const otherLiveRaw = isA ? r.live_b : r.live_a;
    const otherLpOn = isA ? Boolean(r.lp_on_b) : Boolean(r.lp_on_a);
    const otherSeenRaw = isA ? r.seen_b : r.seen_a;
    const otherLiveMs = otherLiveRaw ? new Date(String(otherLiveRaw)).getTime() : 0;
    const otherSeenMs = otherSeenRaw ? new Date(String(otherSeenRaw)).getTime() : 0;
    const otherIsOnline =
      (otherLpOn && otherLiveMs > 0 && nowMs - otherLiveMs <= 45_000) ||
      (otherSeenMs > 0 && nowMs - otherSeenMs <= 45_000);
    return {
      id: String(r.id),
      companionAId: String(r.companion_a_id),
      companionBId: String(r.companion_b_id),
      otherCompanionId: isA ? String(r.companion_b_id) : String(r.companion_a_id),
      otherCompanionName: otherName,
      otherOwnerUserId: isA ? String(r.owner_b) : String(r.owner_a),
      otherOwnerName: isA ? String(r.owner_name_b ?? 'Owner') : String(r.owner_name_a ?? 'Owner'),
      otherOwnerUsername: otherUsername || undefined,
      otherPetHandle: otherUsername ? `@${otherUsername}` : otherName,
      otherSpeciesId: isA ? String(r.species_b) : String(r.species_a),
      otherDestinationId: (isA ? r.dest_b : r.dest_a) as DestinationId | null,
      otherIsOnline,
      stage: r.stage as CompanionRelationship['stage'],
      familiarity: Number(r.familiarity),
      comfort: Number(r.comfort),
      sharedExperienceCount: Number(r.shared_experience_count),
      positiveEvidence: Number(r.positive_evidence),
      negativeEvidence: Number(r.negative_evidence),
      lastEncounterAt: r.last_encounter_at ? new Date(String(r.last_encounter_at)).toISOString() : null,
      muted: Boolean(r.muted),
    };
  });
}

async function assertSocialPairAccess(
  db: DbClient,
  viewerCompanionId: string,
  targetCompanionId: string,
): Promise<{
  aId: string;
  bId: string;
  viewerComp: Record<string, unknown>;
  targetComp: Record<string, unknown>;
  existingRel: Record<string, unknown> | null;
}> {
  if (viewerCompanionId === targetCompanionId) {
    throw new Error('SELF_NOT_ALLOWED: Cannot interact with your own companion here.');
  }
  const [aId, bId] =
    viewerCompanionId < targetCompanionId
      ? [viewerCompanionId, targetCompanionId]
      : [targetCompanionId, viewerCompanionId];

  const compRes = await db.query<Record<string, unknown>>(
    `SELECT c.id, c.name, c.species_id, c.active_outfit_state, c.owner_user_id, s.emotion_json, s.needs_json, s.current_destination,
            COALESCE(us.presence_visibility, 'public') AS visibility,
            COALESCE(us.home_decor_theme, 'meadow_sunbeam') AS home_decor_theme
     FROM companions c
     JOIN companion_state_snapshots s ON s.companion_id = c.id
     LEFT JOIN user_settings us ON us.user_id = c.owner_user_id
     WHERE c.id IN ($1, $2)`,
    [aId, bId],
  );
  if (compRes.rows.length !== 2) {
    throw new Error('TARGET_NOT_FOUND: Companion does not exist.');
  }

  const viewerComp = compRes.rows.find((r) => String(r.id) === viewerCompanionId)!;
  const targetComp = compRes.rows.find((r) => String(r.id) === targetCompanionId)!;

  if (targetComp.visibility === 'private') {
    throw new Error('ENCOUNTER_FORBIDDEN: This companion has private visibility enabled.');
  }

  const blockCheck = await db.query(
    `SELECT 1 FROM user_blocks
     WHERE (blocker_user_id = $1 AND blocked_user_id = $2)
        OR (blocker_user_id = $2 AND blocked_user_id = $1)`,
    [viewerComp.owner_user_id, targetComp.owner_user_id],
  );
  if (blockCheck.rows.length > 0) {
    throw new Error('ENCOUNTER_BLOCKED: Social interaction is blocked between these accounts.');
  }

  const relRes = await db.query<Record<string, unknown>>(
    'SELECT * FROM companion_relationships WHERE companion_a_id = $1 AND companion_b_id = $2',
    [aId, bId],
  );
  const existingRel = relRes.rows[0] ?? null;
  const isFriendConnected =
    existingRel !== null && !Boolean(existingRel.muted) && String(existingRel.stage) !== 'stranger';

  if (targetComp.visibility === 'friends' && !isFriendConnected) {
    throw new Error('ENCOUNTER_FORBIDDEN: This companion home is open to existing friends only.');
  }

  return { aId, bId, viewerComp, targetComp, existingRel };
}

export interface FriendHomeVisitSnapshot {
  visitId?: string | null;
  companionId: string;
  companionName: string;
  hostOwnerUserId?: string;
  hostOwnerName?: string;
  hostUsername?: string;
  speciesId: string;
  activeOutfitState: string;
  homeDecorTheme: string;
  hostCurrentDestination: string;
  emotion: Record<string, unknown>;
  placements: Array<Record<string, unknown>>;
  wallPhotos: Array<Record<string, unknown>>;
  trophyItemIds: string[];
  relationshipStage: string;
  familiarity: number;
  comfort: number;
  visitRecorded: boolean;
  visitSummary: string;
}

export async function visitFriendHome(
  db: DbClient,
  viewerCompanionId: string,
  targetCompanionId: string,
  options: { recordVisit?: boolean } = {},
): Promise<FriendHomeVisitSnapshot> {
  const { aId, bId, viewerComp, targetComp, existingRel } = await assertSocialPairAccess(
    db,
    viewerCompanionId,
    targetCompanionId,
  );

  const hostOwnerId = String(targetComp.owner_user_id);
  const visitorOwnerId = String(viewerComp.owner_user_id);
  if (hostOwnerId.startsWith('seed_')) {
    throw new Error('TARGET_NOT_FOUND: You can only visit real players.');
  }

  // Enforce online-only real home visits!
  const hostUserRes = await db.query<{ display_name: string; username: string | null; last_seen_at: string | null }>(
    'SELECT display_name, username, last_seen_at FROM users WHERE id = $1',
    [hostOwnerId],
  );
  const hostUser = hostUserRes.rows[0];
  const lpRes = await db.query<{ is_online: boolean; updated_at: string }>(
    'SELECT is_online, updated_at FROM world_live_presence WHERE companion_id = $1',
    [targetCompanionId],
  );
  const nowMs = Date.now();
  const seenMs = hostUser?.last_seen_at ? new Date(String(hostUser.last_seen_at)).getTime() : 0;
  const lpMs = lpRes.rows[0]?.updated_at ? new Date(String(lpRes.rows[0].updated_at)).getTime() : 0;
  const hostOnline =
    (seenMs > 0 && nowMs - seenMs <= 45_000) ||
    (Boolean(lpRes.rows[0]?.is_online) && lpMs > 0 && nowMs - lpMs <= 45_000);
  if (!hostOnline) {
    throw new Error(
      `HOST_OFFLINE: ${String(targetComp.name)}'s owner is currently offline. You can only visit homes while the owner is online.`,
    );
  }

  const visitorName = String(viewerComp.name);
  const hostName = String(targetComp.name);
  const hostDest = String(targetComp.current_destination ?? 'home');
  const now = new Date().toISOString();
  let visitId: string | null = null;

  let relationshipStage = existingRel ? String(existingRel.stage) : 'stranger';
  let familiarity = existingRel ? Number(existingRel.familiarity) : 0;
  let comfort = existingRel ? Number(existingRel.comfort) : 20;
  let visitRecorded = false;
  let visitSummary = `${visitorName} stopped by to visit ${hostName}'s cozy home!`;

  if (options.recordVisit) {
    visitId = generateId('hvis');
    await db.query(
      `UPDATE active_home_visits SET status = 'LEFT', ended_at = NOW()
       WHERE visitor_companion_id = $1 AND status = 'ACTIVE'`,
      [viewerCompanionId],
    );
    await db.query(
      `INSERT INTO active_home_visits
        (id, host_user_id, host_companion_id, visitor_user_id, visitor_companion_id, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'ACTIVE', NOW(), NOW())`,
      [visitId, hostOwnerId, targetCompanionId, visitorOwnerId, viewerCompanionId],
    );
    const encounterId = generateId('enc');
    const relId = existingRel ? String(existingRel.id) : generateId('rel');
    const priorShared = existingRel ? Number(existingRel.shared_experience_count) : 0;
    const nextFam = Math.min(100, familiarity + 5);
    const nextComfort = Math.min(100, comfort + 5);
    const nextShared = priorShared + 1;
    const nextStage = deriveRelationshipStage(nextFam, nextComfort, nextShared);
    visitSummary = `${visitorName} came over to visit ${hostName}'s home and hung out together!`;

    const eventAId = generateId('evt');
    const eventBId = generateId('evt');

    await db.transaction(async (tx) => {
      const makeVisitEv = (id: string, compId: string, otherId: string, otherName: string): CompanionEvent => ({
        id,
        companionId: compId,
        type: 'SOCIAL_ENCOUNTER',
        actor: 'player',
        destinationId: 'home',
        activityId: 'socialize_home_visit',
        summary: visitSummary,
        facts: {
          encounterId,
          visitType: 'home_visit',
          hostCompanionId: targetCompanionId,
          hostCompanionName: hostName,
          visitorCompanionId: viewerCompanionId,
          visitorCompanionName: visitorName,
          otherCompanionId: otherId,
          otherCompanionName: otherName,
          participants: [visitorName, hostName],
          relationshipStage: nextStage,
        },
        emotionImpact: 'happy',
        importanceHint: priorShared === 0 ? 0.85 : 0.72,
        idempotencyKey: `home_visit:${encounterId}:${compId}`,
        occurredAt: now,
        simulationTime: now,
        createdAt: now,
      });

      const evA = makeVisitEv(eventAId, aId, bId, aId === viewerCompanionId ? hostName : visitorName);
      const evB = makeVisitEv(eventBId, bId, aId, bId === viewerCompanionId ? hostName : visitorName);

      for (const ev of [evA, evB]) {
        await tx.query(
          `INSERT INTO companion_events
            (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, idempotency_key, occurred_at, simulation_time, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $12, $12)`,
          [
            ev.id,
            ev.companionId,
            ev.type,
            ev.actor,
            ev.destinationId,
            ev.activityId,
            ev.summary,
            JSON.stringify(ev.facts),
            ev.emotionImpact,
            ev.importanceHint,
            ev.idempotencyKey,
            now,
          ],
        );

        const mem = buildMemoryRecord(generateId('mem'), ev, 'happy', priorShared === 0);
        await tx.query(
          `INSERT INTO companion_memories
            (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
           VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)`,
          [
            mem.id,
            ev.companionId,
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
            now,
          ],
        );
      }

      await tx.query(
        `INSERT INTO companion_encounters
          (id, companion_a_id, companion_b_id, destination_id, activity_id, outcome, summary, event_a_id, event_b_id, occurred_at)
         VALUES ($1, $2, $3, 'home', 'socialize_home_visit', 'warm', $4, $5, $6, $7)`,
        [encounterId, aId, bId, visitSummary, eventAId, eventBId, now],
      );

      await tx.query(
        `INSERT INTO companion_relationships
          (id, companion_a_id, companion_b_id, stage, familiarity, comfort, shared_experience_count, positive_evidence, negative_evidence, last_encounter_at, muted, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 1, 0, $8, FALSE, $8)
         ON CONFLICT (companion_a_id, companion_b_id)
         DO UPDATE SET
           stage = EXCLUDED.stage,
           familiarity = EXCLUDED.familiarity,
           comfort = EXCLUDED.comfort,
           shared_experience_count = EXCLUDED.shared_experience_count,
           positive_evidence = companion_relationships.positive_evidence + 1,
           last_encounter_at = EXCLUDED.last_encounter_at,
           updated_at = EXCLUDED.updated_at`,
        [relId, aId, bId, nextStage, nextFam, nextComfort, nextShared, now],
      );

      await tx.query(
        `UPDATE companion_state_snapshots
         SET owner_bond = LEAST(100, owner_bond + 1), updated_at = NOW()
         WHERE companion_id IN ($1, $2)`,
        [viewerCompanionId, targetCompanionId],
      );

      // Notify the host so BOTH owners and BOTH companions know about the home visit!
      const hostOwnerId = String(targetComp.owner_user_id);
      if (!hostOwnerId.startsWith('seed_')) {
        const prefRes = await tx.query<{ notifications_enabled: boolean; social_notifications: boolean }>(
          'SELECT notifications_enabled, social_notifications FROM user_settings WHERE user_id = $1',
          [hostOwnerId],
        );
        const allowNotif =
          prefRes.rows.length === 0 ||
          (Boolean(prefRes.rows[0].notifications_enabled) && Boolean(prefRes.rows[0].social_notifications));
        if (allowNotif) {
          await tx.query(
            `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
             VALUES ($1, $2, $3, 'social_encounter', $4, $5, NOW())`,
            [
              generateId('notif'),
              hostOwnerId,
              targetCompanionId,
              `${visitorName} visited ${hostName}'s home!`,
              visitSummary,
            ],
          );
        }
      }
    });

    relationshipStage = nextStage;
    familiarity = nextFam;
    comfort = nextComfort;
    visitRecorded = true;
  }

  const [plcRes, photoRes, invRes] = await Promise.all([
    db.query<Record<string, unknown>>('SELECT * FROM home_placements WHERE companion_id = $1', [targetCompanionId]),
    db.query<Record<string, unknown>>(
      `SELECT id, companion_id, source, destination_id, caption, friend_name, friend_species, image_data_url, hung_on_wall, created_at
       FROM companion_photos
       WHERE companion_id = $1 AND hung_on_wall = TRUE AND image_data_url IS NOT NULL
       ORDER BY created_at DESC
       LIMIT 6`,
      [targetCompanionId],
    ),
    db.query<{ item_definition_id: string }>(
      `SELECT item_definition_id FROM inventory_items
       WHERE companion_id = $1 AND item_definition_id LIKE 'world_%'
       ORDER BY acquired_at DESC
       LIMIT 8`,
      [targetCompanionId],
    ),
  ]);

  return {
    visitId,
    companionId: String(targetComp.id),
    companionName: hostName,
    hostOwnerUserId: hostOwnerId,
    hostOwnerName: hostUser?.display_name ?? 'Owner',
    hostUsername: hostUser?.username ?? undefined,
    speciesId: String(targetComp.species_id),
    activeOutfitState: String(targetComp.active_outfit_state ?? 'bare'),
    homeDecorTheme: String(targetComp.home_decor_theme ?? 'meadow_sunbeam'),
    hostCurrentDestination: hostDest,
    emotion: (targetComp.emotion_json as Record<string, unknown>) ?? { primary: 'content' },
    placements: plcRes.rows,
    wallPhotos: photoRes.rows,
    trophyItemIds: invRes.rows.map((r) => String(r.item_definition_id).replace(/^world_/, '')),
    relationshipStage,
    familiarity,
    comfort,
    visitRecorded,
    visitSummary,
  };
}

export async function sendCompanionGift(
  db: DbClient,
  params: {
    senderCompanionId: string;
    targetCompanionId: string;
    giftKind: 'coins' | 'item';
    coinsAmount?: number;
    itemDefinitionId?: string;
    note?: string;
  },
): Promise<{
  ok: true;
  giftLabel: string;
  summary: string;
  remainingCoins: number;
  relationship: CompanionRelationship;
}> {
  const { aId, bId, viewerComp, targetComp, existingRel } = await assertSocialPairAccess(
    db,
    params.senderCompanionId,
    params.targetCompanionId,
  );

  const senderName = String(viewerComp.name);
  const targetName = String(targetComp.name);
  const now = new Date().toISOString();
  const encounterId = generateId('enc');
  const relId = existingRel ? String(existingRel.id) : generateId('rel');
  const priorShared = existingRel ? Number(existingRel.shared_experience_count) : 0;
  const priorFam = existingRel ? Number(existingRel.familiarity) : 0;
  const priorComfort = existingRel ? Number(existingRel.comfort) : 20;

  // Crafted Friendship Charm solidifies friendship with a major milestone boost & guaranteed stage upgrade!
  const isFriendshipCharm =
    params.giftKind === 'item' && params.itemDefinitionId === 'item_crafted_memory_charm';
  const isCraftedGift =
    params.giftKind === 'item' &&
    Boolean(params.itemDefinitionId && (isFriendshipCharm || params.itemDefinitionId.startsWith('food_crafted_')));

  const famDelta = isFriendshipCharm ? 26 : isCraftedGift ? 14 : 8;
  const comfortDelta = isFriendshipCharm ? 22 : isCraftedGift ? 12 : 6;
  const nextFam = Math.min(100, priorFam + famDelta);
  const nextComfort = Math.min(100, priorComfort + comfortDelta);
  const nextShared = priorShared + (isFriendshipCharm ? 2 : 1);
  let nextStage = deriveRelationshipStage(nextFam, nextComfort, nextShared);
  if (isFriendshipCharm) {
    const order: CompanionRelationship['stage'][] = ['stranger', 'acquaintance', 'familiar', 'friend', 'close_friend'];
    const prevIdx = Math.max(0, order.indexOf((existingRel?.stage as CompanionRelationship['stage']) ?? 'stranger'));
    const nextIdx = Math.max(order.indexOf(nextStage), Math.min(order.length - 1, prevIdx + 1));
    nextStage = order[nextIdx];
  }

  let giftLabel = '';
  let remainingCoins = 0;
  let giftedCoinsAmt: number | null = null;
  let giftedItemDefId: string | null = null;
  const deliveryId = generateId('gft');

  await db.transaction(async (tx) => {
    if (params.giftKind === 'coins') {
      const amount = Math.max(5, Math.min(50, Math.round(params.coinsAmount ?? 15)));
      const senderCoins = await tx.query<{ instance_id: string; quantity: number }>(
        `SELECT instance_id, quantity FROM inventory_items
         WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
        [params.senderCompanionId],
      );
      const have = Number(senderCoins.rows[0]?.quantity ?? 0);
      if (have < amount) {
        throw new Error(`INSUFFICIENT_COINS: You have ${have} Star Coins, but need ${amount} to send this gift.`);
      }
      remainingCoins = have - amount;
      giftedCoinsAmt = amount;
      await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
        remainingCoins,
        now,
        senderCoins.rows[0].instance_id,
      ]);
      await recordCoinLedgerEntry(tx, params.senderCompanionId, -amount, remainingCoins, 'friend_gift', `Gifted ${amount} Star Coins to ${targetName}`);

      const targetCoins = await tx.query<{ instance_id: string; quantity: number }>(
        `SELECT instance_id, quantity FROM inventory_items
         WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
        [params.targetCompanionId],
      );
      let nextTargetCoins = amount;
      if (targetCoins.rows.length > 0) {
        nextTargetCoins = Number(targetCoins.rows[0].quantity) + amount;
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
          nextTargetCoins,
          now,
          targetCoins.rows[0].instance_id,
        ]);
      } else {
        await tx.query(
          `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
           VALUES ($1, $2, 'currency_star_coin', $3, 'friend_gift', $4)`,
          [generateId('inv'), params.targetCompanionId, amount, now],
        );
      }
      await recordCoinLedgerEntry(tx, params.targetCompanionId, amount, nextTargetCoins, 'friend_gift', `Received ${amount} Star Coins from ${senderName}`);
      giftLabel = `${amount} Star Coins`;
    } else {
      const defId = String(params.itemDefinitionId ?? '').trim();
      if (!defId || defId === 'currency_star_coin' || defId === 'item_wall_clock') {
        throw new Error('INVALID_GIFT_ITEM: Choose a valid treat, crafted item, furniture, or collectible to gift.');
      }
      const def = ITEM_CATALOGUE[defId];
      const [senderItem, placedCheck] = await Promise.all([
        tx.query<{ instance_id: string; quantity: number; equipped_slot: string | null }>(
          `SELECT instance_id, quantity, equipped_slot FROM inventory_items
           WHERE companion_id = $1 AND item_definition_id = $2`,
          [params.senderCompanionId, defId],
        ),
        tx.query<{ id: string }>(
          'SELECT id FROM home_placements WHERE companion_id = $1 AND item_definition_id = $2',
          [params.senderCompanionId, defId],
        ),
      ]);
      if (senderItem.rows.length === 0 || Number(senderItem.rows[0].quantity) <= 0) {
        throw new Error('ITEM_NOT_OWNED: You do not own this item to gift.');
      }
      if (senderItem.rows[0].equipped_slot) {
        throw new Error('ITEM_EQUIPPED: Unequip this item before gifting it.');
      }
      if (placedCheck.rows.length > 0 && Number(senderItem.rows[0].quantity) <= 1) {
        throw new Error('ITEM_PLACED: Store this furniture away from your room before gifting it.');
      }
      giftedItemDefId = defId;
      const nextSenderQty = Number(senderItem.rows[0].quantity) - 1;
      if (nextSenderQty <= 0) {
        await tx.query('DELETE FROM inventory_items WHERE instance_id = $1', [senderItem.rows[0].instance_id]);
      } else {
        await tx.query('UPDATE inventory_items SET quantity = $1 WHERE instance_id = $2', [
          nextSenderQty,
          senderItem.rows[0].instance_id,
        ]);
      }

      const targetItem = await tx.query<{ instance_id: string; quantity: number }>(
        `SELECT instance_id, quantity FROM inventory_items
         WHERE companion_id = $1 AND item_definition_id = $2`,
        [params.targetCompanionId, defId],
      );
      if (targetItem.rows.length > 0) {
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
          Number(targetItem.rows[0].quantity) + 1,
          now,
          targetItem.rows[0].instance_id,
        ]);
      } else {
        await tx.query(
          `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
           VALUES ($1, $2, $3, 1, 'friend_gift', $4)`,
          [generateId('inv'), params.targetCompanionId, defId, now],
        );
      }

      const coinRow = await tx.query<{ quantity: number }>(
        `SELECT quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
        [params.senderCompanionId],
      );
      remainingCoins = Number(coinRow.rows[0]?.quantity ?? 0);
      giftLabel = def?.name ?? defId.replace(/^world_/, '').replace(/_/g, ' ');
    }

    const noteText = params.note?.trim() ? ` "${params.note.trim()}"` : '';
    const summary = isFriendshipCharm
      ? `${senderName} gifted a handmade ${giftLabel} to ${targetName}, solidifying their friendship (${nextStage.replace(/_/g, ' ')})!${noteText}`
      : `${senderName} gifted ${giftLabel} to ${targetName}!${noteText}`;

    // Record in gift_deliveries so the recipient sees an unwrappable 3D Gift Box on login!
    await tx.query(
      `INSERT INTO gift_deliveries
        (id, sender_companion_id, recipient_companion_id, gift_kind, item_definition_id, coins_amount, gift_label, note, is_friendship_milestone, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        deliveryId,
        params.senderCompanionId,
        params.targetCompanionId,
        params.giftKind,
        giftedItemDefId,
        giftedCoinsAmt,
        giftLabel,
        params.note?.trim() || null,
        isFriendshipCharm,
        now,
      ],
    );
    const eventAId = generateId('evt');
    const eventBId = generateId('evt');

    const makeGiftEv = (id: string, compId: string, otherId: string, otherName: string): CompanionEvent => ({
      id,
      companionId: compId,
      type: 'SOCIAL_ENCOUNTER',
      actor: 'player',
      destinationId: 'home',
      activityId: 'socialize_gift',
      summary,
      facts: {
        encounterId,
        giftLabel,
        otherCompanionId: otherId,
        otherCompanionName: otherName,
        participants: [senderName, targetName],
        relationshipStage: nextStage,
      },
      emotionImpact: 'happy',
      importanceHint: 0.78,
      idempotencyKey: `gift:${encounterId}:${compId}`,
      occurredAt: now,
      simulationTime: now,
      createdAt: now,
    });

    const evA = makeGiftEv(eventAId, aId, bId, aId === params.senderCompanionId ? targetName : senderName);
    const evB = makeGiftEv(eventBId, bId, aId, bId === params.senderCompanionId ? targetName : senderName);

    for (const ev of [evA, evB]) {
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, idempotency_key, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $12, $12)`,
        [
          ev.id,
          ev.companionId,
          ev.type,
          ev.actor,
          ev.destinationId,
          ev.activityId,
          ev.summary,
          JSON.stringify(ev.facts),
          ev.emotionImpact,
          ev.importanceHint,
          ev.idempotencyKey,
          now,
        ],
      );

      const mem = buildMemoryRecord(generateId('mem'), ev, 'happy', priorShared === 0);
      await tx.query(
        `INSERT INTO companion_memories
          (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)`,
        [
          mem.id,
          ev.companionId,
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
          now,
        ],
      );
    }

    await tx.query(
      `INSERT INTO companion_encounters
        (id, companion_a_id, companion_b_id, destination_id, activity_id, outcome, summary, event_a_id, event_b_id, occurred_at)
       VALUES ($1, $2, $3, 'home', 'socialize_gift', 'warm', $4, $5, $6, $7)`,
      [encounterId, aId, bId, summary, eventAId, eventBId, now],
    );

    await tx.query(
      `INSERT INTO companion_relationships
        (id, companion_a_id, companion_b_id, stage, familiarity, comfort, shared_experience_count, positive_evidence, negative_evidence, last_encounter_at, muted, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1, 0, $8, FALSE, $8)
       ON CONFLICT (companion_a_id, companion_b_id)
       DO UPDATE SET
         stage = EXCLUDED.stage,
         familiarity = EXCLUDED.familiarity,
         comfort = EXCLUDED.comfort,
         shared_experience_count = EXCLUDED.shared_experience_count,
         positive_evidence = companion_relationships.positive_evidence + 1,
         last_encounter_at = EXCLUDED.last_encounter_at,
         updated_at = EXCLUDED.updated_at`,
      [relId, aId, bId, nextStage, nextFam, nextComfort, nextShared, now],
    );

    // Gentle bond boost on both companions
    await tx.query(
      `UPDATE companion_state_snapshots
       SET owner_bond = LEAST(100, owner_bond + 1.5), updated_at = NOW()
       WHERE companion_id IN ($1, $2)`,
      [params.senderCompanionId, params.targetCompanionId],
    );

    // Notify recipient if social notifications are enabled
    const recipientOwnerId = String(targetComp.owner_user_id);
    if (!recipientOwnerId.startsWith('seed_')) {
      const prefRes = await tx.query<{ notifications_enabled: boolean; social_notifications: boolean }>(
        'SELECT notifications_enabled, social_notifications FROM user_settings WHERE user_id = $1',
        [recipientOwnerId],
      );
      const allowNotif =
        prefRes.rows.length === 0 ||
        (Boolean(prefRes.rows[0].notifications_enabled) && Boolean(prefRes.rows[0].social_notifications));
      if (allowNotif) {
        await tx.query(
          `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
           VALUES ($1, $2, $3, 'social_encounter', $4, $5, NOW())`,
          [
            generateId('notif'),
            recipientOwnerId,
            params.targetCompanionId,
            `Gift from ${senderName}!`,
            summary,
          ],
        );
      }
    }
  });

  return {
    ok: true,
    giftLabel,
    summary: `${senderName} gifted ${giftLabel} to ${targetName}!`,
    remainingCoins,
    relationship: {
      id: relId,
      companionAId: aId,
      companionBId: bId,
      otherCompanionId: params.targetCompanionId,
      otherCompanionName: targetName,
      stage: nextStage,
      familiarity: nextFam,
      comfort: nextComfort,
      sharedExperienceCount: nextShared,
      positiveEvidence: (existingRel ? Number(existingRel.positive_evidence) : 0) + 1,
      negativeEvidence: existingRel ? Number(existingRel.negative_evidence) : 0,
      lastEncounterAt: now,
      muted: false,
    },
  };
}

export interface CompanionChatTurn {
  speakerCompanionId: string;
  speakerName: string;
  role: 'visitor' | 'host';
  text: string;
}

export async function converseDuringHomeVisit(
  db: DbClient,
  params: {
    visitorCompanionId: string;
    hostCompanionId: string;
    round?: number;
  },
): Promise<{
  ok: true;
  topic: string;
  turns: CompanionChatTurn[];
  summary: string;
  familiarity: number;
  comfort: number;
}> {
  const { aId, bId, viewerComp, targetComp, existingRel } = await assertSocialPairAccess(
    db,
    params.visitorCompanionId,
    params.hostCompanionId,
  );

  const visitorName = String(viewerComp.name);
  const hostName = String(targetComp.name);
  const hostTheme = String(targetComp.home_decor_theme ?? 'meadow_sunbeam').replace(/_/g, ' ');

  const [vMemRes, hMemRes] = await Promise.all([
    db.query<{ summary: string }>(
      `SELECT summary FROM companion_memories
       WHERE companion_id = $1 AND category IN ('world', 'social', 'adventure')
       ORDER BY occurred_at DESC
       LIMIT 3`,
      [params.visitorCompanionId],
    ),
    db.query<{ summary: string }>(
      `SELECT summary FROM companion_memories
       WHERE companion_id = $1 AND category IN ('world', 'social', 'adventure')
       ORDER BY occurred_at DESC
       LIMIT 3`,
      [params.hostCompanionId],
    ),
  ]);

  const vHighlight = vMemRes.rows[0]?.summary?.trim() || 'wandering along the mossy trails earlier';
  const hHighlight = hMemRes.rows[0]?.summary?.trim() || 'fixing up my cozy room and listening to the breeze';
  const relStage = existingRel ? String(existingRel.stage) : 'acquaintance';
  const isClose = relStage === 'friend' || relStage === 'close_friend';
  const round = Math.abs(Math.floor(params.round ?? 0));

  const topicPool: Array<{ topic: string; lines: Array<{ role: 'visitor' | 'host'; raw: string }> }> = [
    {
      topic: 'Cozy Home & Recent Outings',
      lines: [
        {
          role: 'visitor',
          raw: `Whoa ${hostName}, your ${hostTheme} room feels so warm and cozy! Thanks for having me over!`,
        },
        {
          role: 'host',
          raw: isClose
            ? `Hehe, you are always welcome here ${visitorName}! What have you been up to today?`
            : `Aw thank you ${visitorName}! I am really glad you stopped by. How has your day been?`,
        },
        {
          role: 'visitor',
          raw: `It has been great! Earlier I remember ${vHighlight.charAt(0).toLowerCase()}${vHighlight.slice(1).replace(/[.!]+$/, '')}.`,
        },
        {
          role: 'host',
          raw: `No way, that sounds awesome! On my end I was busy with ${hHighlight.charAt(0).toLowerCase()}${hHighlight.slice(1).replace(/[.!]+$/, '')}. Want to toss the ball around?`,
        },
      ],
    },
    {
      topic: 'Favorite Hangout Spots',
      lines: [
        {
          role: 'host',
          raw: `Hey ${visitorName}, if we go exploring together next time, where should we head first?`,
        },
        {
          role: 'visitor',
          raw: `Ooh, either Whisker Cafe for a warm honey latte or Starlight Arcade to try the word puzzles!`,
        },
        {
          role: 'host',
          raw: `Both sound so fun! Maybe we can even row the wooden boat out by Tideglass Beach after.`,
        },
        {
          role: 'visitor',
          raw: `Deal!! I will pack my compass and camera so we can snap a photo together!`,
        },
      ],
    },
    {
      topic: 'Toys, Snacks & Cozy Vibes',
      lines: [
        {
          role: 'visitor',
          raw: `Your cushions and toys make this the best hangout spot ever, ${hostName}!`,
        },
        {
          role: 'host',
          raw: `Right?! Go ahead and play with the bouncy ball, teddy, or bubble wand anytime you visit.`,
        },
        {
          role: 'visitor',
          raw: `Yay! Hanging out with you always makes my paws feel way lighter and happier.`,
        },
        {
          role: 'host',
          raw: `Same here ${visitorName}! Come back whenever you want to chat or play again!`,
        },
      ],
    },
  ];

  const picked = topicPool[(round + Math.floor(Date.now() / 60_000)) % topicPool.length];
  const turns: CompanionChatTurn[] = picked.lines.map((line) => {
    const check = validateConversationReply(line.raw);
    const safeText = check.ok ? check.sanitized : 'It is so lovely hanging out and chatting with you today!';
    return {
      speakerCompanionId: line.role === 'visitor' ? params.visitorCompanionId : params.hostCompanionId,
      speakerName: line.role === 'visitor' ? visitorName : hostName,
      role: line.role,
      text: safeText,
    };
  });

  const now = new Date().toISOString();
  const relId = existingRel ? String(existingRel.id) : generateId('rel');
  const nextFam = Math.min(100, (existingRel ? Number(existingRel.familiarity) : 0) + 2);
  const nextComfort = Math.min(100, (existingRel ? Number(existingRel.comfort) : 20) + 3);
  const nextShared = (existingRel ? Number(existingRel.shared_experience_count) : 0) + 1;
  const nextStage = deriveRelationshipStage(nextFam, nextComfort, nextShared);
  const summary = `${visitorName} and ${hostName} had a warm chat about ${picked.topic.toLowerCase()} at ${hostName}'s home.`;

  await db.transaction(async (tx) => {
    const chatTag = generateId('hchat');
    for (const [compId, otherId, otherName] of [
      [params.visitorCompanionId, params.hostCompanionId, hostName],
      [params.hostCompanionId, params.visitorCompanionId, visitorName],
    ] as const) {
      const evId = generateId('evt');
      const ev: CompanionEvent = {
        id: evId,
        companionId: compId,
        type: 'SOCIAL_ENCOUNTER',
        actor: 'companion',
        destinationId: 'home',
        activityId: 'socialize_home_chat',
        summary,
        facts: {
          chatId: chatTag,
          topic: picked.topic,
          otherCompanionId: otherId,
          otherCompanionName: otherName,
          participants: [visitorName, hostName],
        },
        emotionImpact: 'happy',
        importanceHint: 0.62,
        idempotencyKey: `home_chat:${chatTag}:${compId}`,
        occurredAt: now,
        simulationTime: now,
        createdAt: now,
      };
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, idempotency_key, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $12, $12)`,
        [
          ev.id,
          ev.companionId,
          ev.type,
          ev.actor,
          ev.destinationId,
          ev.activityId,
          ev.summary,
          JSON.stringify(ev.facts),
          ev.emotionImpact,
          ev.importanceHint,
          ev.idempotencyKey,
          now,
        ],
      );
      const mem = buildMemoryRecord(generateId('mem'), ev, 'happy', false);
      await tx.query(
        `INSERT INTO companion_memories
          (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)`,
        [
          mem.id,
          ev.companionId,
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
          now,
        ],
      );
    }

    await tx.query(
      `INSERT INTO companion_relationships
        (id, companion_a_id, companion_b_id, stage, familiarity, comfort, shared_experience_count, positive_evidence, negative_evidence, last_encounter_at, muted, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1, 0, $8, FALSE, $8)
       ON CONFLICT (companion_a_id, companion_b_id)
       DO UPDATE SET
         stage = EXCLUDED.stage,
         familiarity = EXCLUDED.familiarity,
         comfort = EXCLUDED.comfort,
         shared_experience_count = EXCLUDED.shared_experience_count,
         positive_evidence = companion_relationships.positive_evidence + 1,
         last_encounter_at = EXCLUDED.last_encounter_at,
         updated_at = EXCLUDED.updated_at`,
      [relId, aId, bId, nextStage, nextFam, nextComfort, nextShared, now],
    );
  });

  return {
    ok: true,
    topic: picked.topic,
    turns,
    summary,
    familiarity: nextFam,
    comfort: nextComfort,
  };
}

export interface GiftDeliveryView {
  id: string;
  senderCompanionId: string;
  senderName: string;
  senderOwnerName: string;
  giftKind: 'coins' | 'item';
  itemDefinitionId: string | null;
  coinsAmount: number | null;
  giftLabel: string;
  note: string | null;
  isFriendshipMilestone: boolean;
  openedAt: string | null;
  createdAt: string;
}

export async function listGiftDeliveries(
  db: DbClient,
  recipientCompanionId: string,
): Promise<{ unopened: GiftDeliveryView[]; recent: GiftDeliveryView[] }> {
  const res = await db.query<Record<string, unknown>>(
    `SELECT g.*, c.name AS sender_name, u.display_name AS sender_owner_name
     FROM gift_deliveries g
     JOIN companions c ON c.id = g.sender_companion_id
     JOIN users u ON u.id = c.owner_user_id
     WHERE g.recipient_companion_id = $1
     ORDER BY g.created_at DESC
     LIMIT 30`,
    [recipientCompanionId],
  );
  const mapped: GiftDeliveryView[] = res.rows.map((r) => ({
    id: String(r.id),
    senderCompanionId: String(r.sender_companion_id),
    senderName: String(r.sender_name ?? 'Friend'),
    senderOwnerName: String(r.sender_owner_name ?? 'Owner'),
    giftKind: r.gift_kind as 'coins' | 'item',
    itemDefinitionId: r.item_definition_id ? String(r.item_definition_id) : null,
    coinsAmount: r.coins_amount != null ? Number(r.coins_amount) : null,
    giftLabel: String(r.gift_label),
    note: r.note ? String(r.note) : null,
    isFriendshipMilestone: Boolean(r.is_friendship_milestone),
    openedAt: r.opened_at ? new Date(String(r.opened_at)).toISOString() : null,
    createdAt: new Date(String(r.created_at)).toISOString(),
  }));
  return {
    unopened: mapped.filter((g) => !g.openedAt),
    recent: mapped,
  };
}

export async function openGiftDelivery(
  db: DbClient,
  recipientCompanionId: string,
  giftId: string,
): Promise<{ ok: true; giftId: string; openedAt: string }> {
  const now = new Date().toISOString();
  const res = await db.query(
    `UPDATE gift_deliveries
     SET opened_at = COALESCE(opened_at, $1)
     WHERE id = $2 AND recipient_companion_id = $3
     RETURNING id, opened_at`,
    [now, giftId, recipientCompanionId],
  );
  if (res.rows.length === 0) {
    throw new Error('GIFT_NOT_FOUND: Gift delivery not found.');
  }
  return {
    ok: true,
    giftId,
    openedAt: new Date(String(res.rows[0].opened_at)).toISOString(),
  };
}
