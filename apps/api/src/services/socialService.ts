import {
  DESTINATIONS,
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

export async function getVisibleCompanions(
  db: DbClient,
  viewerUserId: string,
  viewerCompanionId: string,
  destinationFilter?: DestinationId,
): Promise<CompanionPresence[]> {
  const res = await db.query<Record<string, unknown>>(
    `SELECT p.*, c.name AS companion_name, c.species_id, c.owner_user_id,
            COALESCE(us.presence_visibility, p.visibility) AS effective_visibility
     FROM companion_presence p
     JOIN companions c ON c.id = p.companion_id
     LEFT JOIN user_settings us ON us.user_id = c.owner_user_id
     WHERE p.companion_id != $1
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
     ORDER BY p.updated_at DESC
     LIMIT 50`,
    destinationFilter ? [viewerCompanionId, viewerUserId, destinationFilter] : [viewerCompanionId, viewerUserId],
  );

  return res.rows.map((r) => ({
    companionId: String(r.companion_id),
    companionName: String(r.companion_name),
    speciesId: String(r.species_id),
    destinationId: r.destination_id as DestinationId,
    activityId: r.activity_id ? String(r.activity_id) : null,
    visibility: r.visibility as CompanionPresence['visibility'],
    availableForEncounter: Boolean(r.available_for_encounter),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  }));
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
        await tx.query(
          `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
           VALUES ($1, $2, $3, 'social_encounter', $4, $5, NOW())`,
          [
            generateId('notif'),
            ownerUid,
            myCompId,
            `Met ${otherName} at ${destName}`,
            resolved.summary,
          ],
        );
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
    `SELECT r.*, ca.name AS name_a, cb.name AS name_b
     FROM companion_relationships r
     JOIN companions ca ON ca.id = r.companion_a_id
     JOIN companions cb ON cb.id = r.companion_b_id
     WHERE r.companion_a_id = $1 OR r.companion_b_id = $1
     ORDER BY r.familiarity DESC, r.updated_at DESC`,
    [companionId],
  );

  return res.rows.map((r) => {
    const isA = String(r.companion_a_id) === companionId;
    return {
      id: String(r.id),
      companionAId: String(r.companion_a_id),
      companionBId: String(r.companion_b_id),
      otherCompanionId: isA ? String(r.companion_b_id) : String(r.companion_a_id),
      otherCompanionName: isA ? String(r.name_b) : String(r.name_a),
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
