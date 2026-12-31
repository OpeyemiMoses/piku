import {
  computeHomeSanctuaryBuffs,
  DEFAULT_RIG_ID,
  DESTINATIONS,
  formatPetHandle,
  generatePetTag,
  getLifeStageSpec,
  getSpeciesPerk,
  ITEM_CATALOGUE,
  STARTER_ITEM_IDS,
  validateCompanionName,
  type AdventureRecord,
  type CompanionEvent,
  type CompanionProfile,
  type CompanionSnapshot,
  type CompanionTrait,
  type DestinationId,
  type EggRecord,
  type EmotionState,
  type GrowthStage,
  type NeedsState,
  type PersonalityDimensions,
  type PresenceVisibility,
  type RuntimeAssignment,
} from '@piku/shared';
import {
  applyNeedEffects,
  buildMemoryRecord,
  createInitialEmotion,
  createInitialNeeds,
  deriveEmotionFromContext,
  describePersonality,
  evaluateAcquiredTraits,
  generateInitialPersonality,
  updatePersonalityFromExperience,
  updatePreferenceScore,
} from '@piku/engine';
import crypto from 'node:crypto';
import { generateId, type DbClient } from '@piku/db';
import { provisionCompanionSprite } from '../infrastructure/sprites.client.js';
import { advanceWishProgress, awardGrowthXpAndStreak } from './expansion.service.js';
import { indexMemoriesInBackground } from './memory-brain.service.js';

export const PLAYABLE_SPECIES_SLUGS = [
  'easter_bunny',
  'mythical_unicorn',
  'dragon_lava',
  'diamond_fox',
  'galaxy_cat',
  'cloud_pup',
  'elf_fawn',
  'yeti_snow',
  'moss_bear',
  'ocean_otter',
  'honey_panda',
  'ancient_griffin',
] as const;

function pickRandomSpeciesSlug(): string {
  return PLAYABLE_SPECIES_SLUGS[crypto.randomInt(0, PLAYABLE_SPECIES_SLUGS.length)];
}

export function mapEggRow(r: Record<string, unknown>): EggRecord {
  return {
    id: String(r.id),
    ownerUserId: String(r.owner_user_id),
    status: r.status as EggRecord['status'],
    incubationProgress: Number(r.incubation_progress),
    personalitySeed: String(r.personality_seed),
    speciesId: String(r.species_id),
    assetId: String(r.asset_id),
    lineage: String(r.lineage),
    interactionCount: Number(r.interaction_count),
    hatchedCompanionId: r.hatched_companion_id ? String(r.hatched_companion_id) : null,
    createdAt: new Date(String(r.created_at)).toISOString(),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
    hatchedAt: r.hatched_at ? new Date(String(r.hatched_at)).toISOString() : null,
  };
}

export async function getOrCreateEggForUser(db: DbClient, userId: string): Promise<EggRecord> {
  const existing = await db.query('SELECT * FROM eggs WHERE owner_user_id = $1', [userId]);
  if (existing.rows.length > 0) {
    const egg = mapEggRow(existing.rows[0]);
    // Upgrade legacy 'piku_sprout' unhatched eggs to a real random mystery species
    if (egg.status !== 'HATCHED' && !PLAYABLE_SPECIES_SLUGS.includes(egg.speciesId as (typeof PLAYABLE_SPECIES_SLUGS)[number])) {
      const randomSpecies = pickRandomSpeciesSlug();
      await db.query('UPDATE eggs SET species_id = $1, updated_at = NOW() WHERE id = $2', [randomSpecies, egg.id]);
      egg.speciesId = randomSpecies;
    }
    // Non-punitive elapsed-time incubation progress
    if (egg.status === 'RECEIVED' || egg.status === 'INCUBATING') {
      const elapsedMinutes = Math.max(
        0,
        (Date.now() - new Date(egg.updatedAt).getTime()) / 60_000,
      );
      if (elapsedMinutes >= 1) {
        const added = Math.min(25, elapsedMinutes * 4);
        const nextProgress = Math.min(100, Math.round((egg.incubationProgress + added) * 100) / 100);
        const nextStatus = nextProgress >= 100 ? 'READY_TO_HATCH' : 'INCUBATING';
        await db.query(
          'UPDATE eggs SET incubation_progress = $1, status = $2, updated_at = NOW() WHERE id = $3',
          [nextProgress, nextStatus, egg.id],
        );
        egg.incubationProgress = nextProgress;
        egg.status = nextStatus;
      }
    }
    return egg;
  }

  const eggId = generateId('egg');
  const seed = generateId('seed');
  const randomSpecies = pickRandomSpeciesSlug();
  const now = new Date().toISOString();
  await db.query(
    `INSERT INTO eggs (id, owner_user_id, status, incubation_progress, personality_seed, species_id, asset_id, lineage, interaction_count, created_at, updated_at)
     VALUES ($1, $2, 'INCUBATING', 25, $3, $4, 'egg.starter.v1', 'gen1_origin', 0, $5, $5)`,
    [eggId, userId, seed, randomSpecies, now],
  );
  const created = await db.query('SELECT * FROM eggs WHERE id = $1', [eggId]);
  return mapEggRow(created.rows[0]);
}

export async function interactWithEgg(
  db: DbClient,
  userId: string,
  action: 'warm' | 'talk' | 'gentle_rock' | 'music',
): Promise<EggRecord> {
  const egg = await getOrCreateEggForUser(db, userId);
  if (egg.status === 'HATCHED') {
    return egg;
  }
  const boost = action === 'warm' ? 30 : action === 'music' ? 28 : 25;
  const nextProgress = Math.min(100, Math.round((egg.incubationProgress + boost) * 100) / 100);
  const nextStatus: EggRecord['status'] = nextProgress >= 100 ? 'READY_TO_HATCH' : 'INCUBATING';

  await db.query(
    `UPDATE eggs
     SET incubation_progress = $1, status = $2, interaction_count = interaction_count + 1, updated_at = NOW()
     WHERE id = $3`,
    [nextProgress, nextStatus, egg.id],
  );

  const updated = await db.query('SELECT * FROM eggs WHERE id = $1', [egg.id]);
  return mapEggRow(updated.rows[0]);
}

export async function hatchEggForUser(
  db: DbClient,
  userId: string,
  companionName: string,
  speciesIdOverride?: string,
): Promise<CompanionSnapshot> {
  // Check idempotency / one-companion invariant first
  const existingComp = await db.query<{ id: string }>(
    'SELECT id FROM companions WHERE owner_user_id = $1',
    [userId],
  );
  if (existingComp.rows.length > 0) {
    const snap = await getCompanionSnapshot(db, existingComp.rows[0].id);
    if (snap) return snap;
  }

  const egg = await getOrCreateEggForUser(db, userId);
  if (egg.incubationProgress < 100 && egg.status !== 'READY_TO_HATCH') {
    throw new Error('EGG_NOT_READY: Continue warming or interacting with your egg until incubation reaches 100%.');
  }

  const nameCheck = validateCompanionName(companionName);
  if (!nameCheck.ok) {
    throw new Error(`INVALID_NAME: ${nameCheck.error}`);
  }
  const normalizedCompanionName = nameCheck.normalizedName;
  const companionId = generateId('piku');
  const petTag = generatePetTag(`${companionId}:${normalizedCompanionName}`);
  const now = new Date().toISOString();
  const initialNeeds = createInitialNeeds();
  const initialPersonality = generateInitialPersonality(egg.personalitySeed);
  const initialEmotion = createInitialEmotion(now);

  await db.transaction(async (tx) => {
    // Re-check inside transaction for concurrency safety
    const doubleCheck = await tx.query<{ id: string }>(
      'SELECT id FROM companions WHERE owner_user_id = $1',
      [userId],
    );
    if (doubleCheck.rows.length > 0) {
      return;
    }

    await tx.query(
      `UPDATE eggs SET status = 'HATCHING', updated_at = NOW() WHERE id = $1`,
      [egg.id],
    );

    const hasAssignedSpecies = PLAYABLE_SPECIES_SLUGS.includes(
      egg.speciesId as (typeof PLAYABLE_SPECIES_SLUGS)[number],
    );
    // Always honor the uniformly randomized egg species (equal 1/12 probability across all species)
    const chosenSpeciesId = hasAssignedSpecies ? egg.speciesId : pickRandomSpeciesSlug();
    await tx.query(
      `INSERT INTO companions (id, owner_user_id, egg_id, name, pet_tag, species_id, rig_id, asset_id, personality_seed, hatched_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'creature.piku_sprout.v1', $8, $9, $9)`,
      [companionId, userId, egg.id, normalizedCompanionName, petTag, chosenSpeciesId, DEFAULT_RIG_ID, egg.personalitySeed, now],
    );

    await tx.query(
      `UPDATE eggs SET status = 'HATCHED', hatched_companion_id = $1, hatched_at = $2, updated_at = $2 WHERE id = $3`,
      [companionId, now, egg.id],
    );

    await tx.query(
      `INSERT INTO companion_state_snapshots
        (companion_id, version, needs_json, personality_json, emotion_json, current_destination, current_activity_id, owner_bond, last_simulated_at, last_player_seen_at, simulation_time, updated_at)
       VALUES ($1, 1, $2::jsonb, $3::jsonb, $4::jsonb, 'home', NULL, 30, $5, $5, $5, $5)`,
      [companionId, JSON.stringify(initialNeeds), JSON.stringify(initialPersonality), JSON.stringify(initialEmotion), now],
    );

    const hatchEventId = generateId('evt');
    const hatchEvent: CompanionEvent = {
      id: hatchEventId,
      companionId,
      type: 'COMPANION_HATCHED',
      actor: 'world',
      destinationId: 'home',
      activityId: null,
      summary: `${normalizedCompanionName} hatched from its egg and looked around its new Home Sanctuary with wide eyes!`,
      facts: { eggId: egg.id, speciesId: egg.speciesId, lineage: egg.lineage },
      emotionImpact: 'curious',
      importanceHint: 1.0,
      idempotencyKey: `hatch:${egg.id}`,
      occurredAt: now,
      simulationTime: now,
      createdAt: now,
    };

    await tx.query(
      `INSERT INTO companion_events (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, idempotency_key, occurred_at, simulation_time, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $12, $12)`,
      [
        hatchEvent.id,
        hatchEvent.companionId,
        hatchEvent.type,
        hatchEvent.actor,
        hatchEvent.destinationId,
        hatchEvent.activityId,
        hatchEvent.summary,
        JSON.stringify(hatchEvent.facts),
        hatchEvent.emotionImpact,
        hatchEvent.importanceHint,
        hatchEvent.idempotencyKey,
        now,
      ],
    );

    const firstMemory = buildMemoryRecord(generateId('mem'), hatchEvent, 'curious', true);
    await tx.query(
      `INSERT INTO companion_memories
        (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)`,
      [
        firstMemory.id,
        firstMemory.companionId,
        firstMemory.category,
        JSON.stringify(firstMemory.sourceEventIds),
        firstMemory.occurredAt,
        JSON.stringify(firstMemory.participants),
        firstMemory.destinationId,
        firstMemory.summary,
        firstMemory.emotionalContext,
        firstMemory.importance,
        firstMemory.confidence,
        JSON.stringify(firstMemory.tags),
        firstMemory.privacyScope,
        firstMemory.retentionClass,
        now,
      ],
    );

    // Grant starter items (clothing, adventure gear, berry tart, home furniture)
    for (const itemDefId of STARTER_ITEM_IDS) {
      const def = ITEM_CATALOGUE[itemDefId];
      if (!def) continue;
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at, equipped_slot)
         VALUES ($1, $2, $3, $4, 'starter_grant', $5, NULL)`,
        [generateId('inv'), companionId, itemDefId, def.consumable ? 3 : 1, now],
      );
    }

    // Initialize shared-world presence
    await tx.query(
      `INSERT INTO companion_presence (companion_id, destination_id, activity_id, visibility, available_for_encounter, updated_at)
       VALUES ($1, 'home', NULL, 'public', TRUE, $2)
       ON CONFLICT (companion_id) DO NOTHING`,
      [companionId, now],
    );
  });

  // Provision individual Fly.io Sprite (idempotent)
  const finalComp = await db.query<{ id: string }>('SELECT id FROM companions WHERE owner_user_id = $1', [userId]);
  const actualCompanionId = finalComp.rows[0].id;
  await provisionCompanionSprite(db, actualCompanionId);

  const snapshot = await getCompanionSnapshot(db, actualCompanionId);
  if (!snapshot) throw new Error('Failed to load newly hatched companion snapshot');
  return snapshot;
}

export async function getCompanionIdForUser(db: DbClient, userId: string): Promise<string | null> {
  const res = await db.query<{ id: string }>('SELECT id FROM companions WHERE owner_user_id = $1', [userId]);
  return res.rows[0]?.id ?? null;
}

export async function getCompanionSnapshot(db: DbClient, companionId: string): Promise<CompanionSnapshot | null> {
  const compRes = await db.query<Record<string, unknown>>(
    `SELECT c.*, s.version, s.needs_json, s.personality_json, s.emotion_json,
            s.current_destination, s.current_activity_id, s.owner_bond,
            s.last_simulated_at, s.last_player_seen_at, s.simulation_time,
            COALESCE(us.presence_visibility, 'public') AS presence_visibility
     FROM companions c
     JOIN companion_state_snapshots s ON s.companion_id = c.id
     LEFT JOIN user_settings us ON us.user_id = c.owner_user_id
     WHERE c.id = $1`,
    [companionId],
  );
  if (compRes.rows.length === 0) return null;
  const r = compRes.rows[0];

  const [traitsRes, advRes, rtRes] = await Promise.all([
    db.query<Record<string, unknown>>(
      'SELECT * FROM companion_traits WHERE companion_id = $1 ORDER BY strength DESC',
      [companionId],
    ),
    db.query<Record<string, unknown>>(
      `SELECT * FROM adventures
       WHERE companion_id = $1 AND status IN ('PLANNED', 'PREPARING', 'IN_PROGRESS', 'RESOLVING')
       ORDER BY started_at DESC LIMIT 1`,
      [companionId],
    ),
    db.query<Record<string, unknown>>(
      'SELECT * FROM companion_runtime_assignments WHERE companion_id = $1',
      [companionId],
    ),
  ]);

  const personality = r.personality_json as PersonalityDimensions;
  const traits: CompanionTrait[] = traitsRes.rows.map((t) => ({
    traitId: t.trait_id as CompanionTrait['traitId'],
    strength: Number(t.strength),
    confidence: Number(t.confidence),
    evidenceCount: Number(t.evidence_count),
    sourceEventIds: (t.source_event_ids as string[]) ?? [],
    acquiredAt: new Date(String(t.acquired_at)).toISOString(),
    updatedAt: new Date(String(t.updated_at)).toISOString(),
  }));

  let resolvedPetTag = r.pet_tag ? String(r.pet_tag) : null;
  if (!resolvedPetTag) {
    resolvedPetTag = generatePetTag(String(r.id));
    await db.query('UPDATE companions SET pet_tag = $1 WHERE id = $2', [resolvedPetTag, String(r.id)]);
  }

  const profile: CompanionProfile = {
    id: String(r.id),
    ownerUserId: String(r.owner_user_id),
    eggId: String(r.egg_id),
    name: String(r.name),
    petTag: resolvedPetTag,
    petHandle: formatPetHandle(String(r.name), resolvedPetTag),
    speciesId: String(r.species_id),
    activeOutfitState: (r.active_outfit_state as CompanionProfile['activeOutfitState']) ?? 'bare',
    growthXp: Number(r.growth_xp ?? 0),
    growthStage: (r.growth_stage as CompanionProfile['growthStage']) ?? 'baby',
    careStreakDays: Number(r.care_streak_days ?? 1),
    homeZone: (r.home_zone as CompanionProfile['homeZone']) ?? 'room',
    displayPedestalItemId: r.display_pedestal_item_id ? String(r.display_pedestal_item_id) : null,
    rigId: String(r.rig_id),
    assetId: String(r.asset_id),
    personalitySeed: String(r.personality_seed),
    hatchedAt: new Date(String(r.hatched_at)).toISOString(),
    createdAt: new Date(String(r.created_at)).toISOString(),
  };

  let activeAdventure: AdventureRecord | null = null;
  if (advRes.rows.length > 0) {
    const a = advRes.rows[0];
    activeAdventure = {
      id: String(a.id),
      companionId: String(a.companion_id),
      destinationId: a.destination_id as DestinationId,
      initiatedBy: a.initiated_by as 'player' | 'companion',
      status: a.status as AdventureRecord['status'],
      objective: a.objective ? String(a.objective) : null,
      kitId: a.kit_id ? String(a.kit_id) : null,
      equippedItemIds: (a.equipped_item_ids as string[]) ?? [],
      activitiesAttempted: (a.activities_attempted as string[]) ?? [],
      encounterIds: (a.encounter_ids as string[]) ?? [],
      discoveries: (a.discoveries as string[]) ?? [],
      rewards: (a.rewards as string[]) ?? [],
      eventIds: (a.event_ids as string[]) ?? [],
      diaryEligible: Boolean(a.diary_eligible),
      startedAt: new Date(String(a.started_at)).toISOString(),
      endsAt: new Date(String(a.ends_at)).toISOString(),
      completedAt: a.completed_at ? new Date(String(a.completed_at)).toISOString() : null,
    };
  }

  let runtime: RuntimeAssignment | null = null;
  if (rtRes.rows.length > 0) {
    const rt = rtRes.rows[0];
    runtime = {
      id: String(rt.id),
      companionId: String(rt.companion_id),
      spriteName: String(rt.sprite_name),
      spriteId: String(rt.sprite_id),
      mode: rt.mode as RuntimeAssignment['mode'],
      status: rt.status as RuntimeAssignment['status'],
      connectorProvider: String(rt.connector_provider),
      connectorConnectionId: rt.connector_connection_id ? String(rt.connector_connection_id) : null,
      lastWokenAt: rt.last_woken_at ? new Date(String(rt.last_woken_at)).toISOString() : null,
      lastSuccessAt: rt.last_success_at ? new Date(String(rt.last_success_at)).toISOString() : null,
      lastError: rt.last_error ? String(rt.last_error) : null,
      createdAt: new Date(String(rt.created_at)).toISOString(),
    };
  }

  return {
    profile,
    version: Number(r.version),
    needs: r.needs_json as NeedsState,
    personality,
    personalitySummary: describePersonality(personality, traits),
    traits,
    emotion: r.emotion_json as EmotionState,
    currentDestination: r.current_destination as DestinationId,
    currentActivityId: r.current_activity_id ? String(r.current_activity_id) : null,
    activeAdventure,
    ownerBond: Number(r.owner_bond),
    presenceVisibility: r.presence_visibility as PresenceVisibility,
    lastSimulatedAt: new Date(String(r.last_simulated_at)).toISOString(),
    lastPlayerSeenAt: new Date(String(r.last_player_seen_at)).toISOString(),
    simulationTime: new Date(String(r.simulation_time)).toISOString(),
    runtime,
  };
}

export async function handlePlayerInteraction(
  db: DbClient,
  companionId: string,
  params: {
    type: 'feed' | 'play' | 'rest' | 'comfort' | 'visit' | 'chat_prompt';
    itemInstanceId?: string;
    destinationId?: DestinationId;
    note?: string;
    idempotencyKey?: string;
  },
): Promise<{
  snapshot: CompanionSnapshot;
  event: CompanionEvent;
  accepted: boolean;
  refusalReason?: string;
  companionLine?: string;
  suggestedAction?: 'feed' | 'play' | 'rest' | 'comfort' | 'explore';
  appliedBoost?: Partial<Record<keyof CompanionSnapshot['needs'], number>>;
  consumedFoodName?: string | null;
}> {
  const snap = await getCompanionSnapshot(db, companionId);
  if (!snap) throw new Error('Companion not found');

  const now = new Date().toISOString();

  let selectedFeedDef: (typeof ITEM_CATALOGUE)[string] | null = null;
  if (params.type === 'feed' && params.itemInstanceId) {
    const invRes = await db.query<{ item_definition_id: string; quantity: number }>(
      'SELECT item_definition_id, quantity FROM inventory_items WHERE instance_id = $1 AND companion_id = $2',
      [params.itemInstanceId, companionId],
    );
    if (invRes.rows.length > 0 && Number(invRes.rows[0].quantity) > 0) {
      selectedFeedDef = ITEM_CATALOGUE[invRes.rows[0].item_definition_id] ?? null;
    }
  }

  // Mood-aware companion agency (§5.2 & §9): companions express genuine needs & politely decline
  // when stuffed, exhausted, or bursting with energy instead of blindly obeying every tap.
  let refusalReason: string | undefined;
  let companionLine: string | undefined;
  let suggestedAction: 'feed' | 'play' | 'rest' | 'comfort' | 'explore' | undefined;

  if (params.type === 'feed') {
    if (selectedFeedDef) {
      const boost = selectedFeedDef.needBoost ?? { hunger: 32, comfort: 14, energy: 10 };
      const needsAnyOtherPerk = Object.entries(boost).some(([k, v]) => {
        if (k === 'hunger' || !v || v <= 0) return false;
        const curVal = Number((snap.needs as unknown as Record<string, number>)[k] ?? 100);
        return curVal < 96;
      });
      if (snap.needs.hunger >= 98 && !needsAnyOtherPerk) {
        refusalReason = 'TOO_FULL';
        suggestedAction = 'play';
        companionLine = `I'm way too full right now! My tummy is super happy, maybe we could play or go explore instead?`;
      }
    } else if (snap.needs.hunger >= 95) {
      refusalReason = 'TOO_FULL';
      suggestedAction = 'play';
      companionLine = `I'm way too full right now! My tummy is super happy, maybe we could play or go explore instead?`;
    }
  } else if (params.type === 'play' && (snap.needs.energy <= 22 || snap.needs.rest <= 20)) {
    refusalReason = 'TOO_TIRED';
    suggestedAction = 'rest';
    companionLine = `*Yaaawn...* I'm too sleepy to jump around right now. Could I curl up in bed for a little nap first?`;
  } else if (params.type === 'rest' && snap.needs.energy >= 94 && snap.needs.rest >= 92) {
    refusalReason = 'TOO_ENERGETIC';
    suggestedAction = 'play';
    companionLine = `I'm wide awake and bouncing with energy!! I don't want a nap yet, let's play or go explore!`;
  } else if (params.type === 'visit' && snap.needs.energy <= 18) {
    refusalReason = 'TOO_TIRED';
    suggestedAction = 'rest';
    companionLine = `My paws are a little too tired for a big trip right now. Let me rest a little bit first?`;
  }

  if (refusalReason && companionLine) {
    const eventId = generateId('evt');
    const emotionHint: EmotionState['primary'] =
      refusalReason === 'TOO_TIRED' ? 'tired' : refusalReason === 'TOO_ENERGETIC' ? 'excited' : 'happy';
    const summary = `${snap.profile.name} gently declined ${params.type} (${refusalReason.toLowerCase().replace(/_/g, ' ')}).`;
    const event: CompanionEvent = {
      id: eventId,
      companionId,
      type: 'PLAYER_CARE',
      actor: 'companion',
      destinationId: snap.currentDestination,
      activityId: null,
      summary,
      facts: { interactionType: params.type, accepted: false, refusalReason, suggestedAction },
      emotionImpact: emotionHint,
      importanceHint: 0.35,
      idempotencyKey: params.idempotencyKey ?? null,
      occurredAt: now,
      simulationTime: now,
      createdAt: now,
    };
    const nextEmotion = deriveEmotionFromContext(
      snap.needs,
      { eventId, emotionHint, context: companionLine, intensity: 0.65 },
      now,
    );
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, idempotency_key, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, $3, $4, $5, NULL, $6, $7::jsonb, $8, $9, $10, $11, $11, $11)
         ON CONFLICT DO NOTHING`,
        [
          event.id,
          companionId,
          event.type,
          event.actor,
          event.destinationId,
          event.summary,
          JSON.stringify(event.facts),
          emotionHint,
          event.importanceHint,
          event.idempotencyKey,
          now,
        ],
      );
      await tx.query(
        `UPDATE companion_state_snapshots
         SET emotion_json = $1::jsonb, last_player_seen_at = $2, updated_at = $2
         WHERE companion_id = $3`,
        [JSON.stringify(nextEmotion), now, companionId],
      );
    });
    const updated = (await getCompanionSnapshot(db, companionId))!;
    return {
      snapshot: updated,
      event,
      accepted: false,
      refusalReason,
      companionLine,
      suggestedAction,
    };
  }

  let needEffects: Partial<NeedsState> = {};
  let affinities: Partial<Record<keyof PersonalityDimensions, number>> = {};
  let activityId = 'eat_snack';
  let destinationId: DestinationId = snap.currentDestination;
  let emotionHint: EmotionState['primary'] = 'happy';
  let summary = '';
  let eventType: CompanionEvent['type'] = 'PLAYER_CARE';
  let prefDomain: 'food' | 'activity' | 'destination' = 'activity';
  let prefTarget = 'eat_snack';

  // Load active Species Perk, Life Stage Rules & Home Sanctuary Room Buffs so care actually reflects pet growth, species & placed furniture!
  const placedRes = await db.query<{ item_definition_id: string }>(
    'SELECT item_definition_id FROM home_placements WHERE companion_id = $1',
    [companionId],
  );
  const speciesPerk = getSpeciesPerk(snap.profile.speciesId);
  const lifeStage = getLifeStageSpec((snap.profile.growthStage as GrowthStage) ?? 'baby');
  const roomBuffs = computeHomeSanctuaryBuffs(
    placedRes.rows.map((p) => String(p.item_definition_id)),
    0,
    (snap.profile.growthStage as GrowthStage) ?? 'baby',
  );
  const scalePos = (val: number | undefined, mult: number) =>
    val && val > 0 ? Math.max(1, Math.round(val * mult)) : val;

  if (params.type === 'feed') {
    // Free-forever Berry Bowl scales with Life Stage (nourishes Baby well, barely fills Grown/Radiant -> buy/cook hearty meals!)
    const berryHunger = lifeStage.berryHungerGain;
    needEffects = { hunger: berryHunger, comfort: 2, energy: 2 };
    affinities = { affection: 0.15, curiosity: 0.05 };
    activityId = 'eat_snack';
    emotionHint = 'happy';
    summary = `${snap.profile.name} nibbled a few light starter berries from its bowl.`;
    prefDomain = 'food';
    prefTarget = 'berry_sweet';

    if (params.itemInstanceId && selectedFeedDef) {
      const mealMult =
        lifeStage.heartyMealScale * (1 + (speciesPerk.mealBonusPct + roomBuffs.mealBonusPct) / 100);
      const rawBoost = selectedFeedDef.needBoost ?? { hunger: 32, comfort: 14, energy: 10 };
      needEffects = {
        hunger: scalePos(rawBoost.hunger, mealMult),
        comfort: scalePos(rawBoost.comfort, mealMult),
        energy: scalePos(rawBoost.energy, mealMult),
        stimulation: scalePos(rawBoost.stimulation, mealMult),
        rest: scalePos(rawBoost.rest, mealMult),
        social: scalePos(rawBoost.social, mealMult),
      };
      affinities = { affection: 0.3, curiosity: 0.12 };
      if (selectedFeedDef.foodPreferenceTag) prefTarget = selectedFeedDef.foodPreferenceTag;
      summary = `${snap.profile.name} happily feasted on a ${selectedFeedDef.name}!`;
      if (selectedFeedDef.consumable) {
        await db.query(
          'UPDATE inventory_items SET quantity = GREATEST(0, quantity - 1) WHERE instance_id = $1 AND companion_id = $2',
          [params.itemInstanceId, companionId],
        );
      }
    }
  } else if (params.type === 'play') {
    const playMult =
      lifeStage.playStimulationScale * (1 + (speciesPerk.playBonusPct + roomBuffs.playBonusPct) / 100);
    eventType = 'PLAYER_PLAY';
    needEffects = {
      stimulation: Math.round(30 * playMult),
      social: Math.round(14 * (1 + speciesPerk.bondBonusPct / 100)),
      energy: -10,
      hunger: -5,
    };
    affinities = { energy: 0.35, sociability: 0.25, affection: 0.2 };
    activityId = 'play_ball';
    emotionHint = 'excited';
    summary = `${snap.profile.name} played an energetic game with its caretaker!`;
    prefDomain = 'activity';
    prefTarget = 'play_ball';
  } else if (params.type === 'rest') {
    const restMult =
      lifeStage.restRecoveryScale * (1 + (speciesPerk.restBonusPct + roomBuffs.restBonusPct) / 100);
    needEffects = {
      energy: Math.round(36 * restMult),
      rest: Math.round(38 * restMult),
      comfort: Math.round(14 * (1 + (speciesPerk.comfortBonusPct + roomBuffs.comfortBonusPct) / 100)),
    };
    affinities = { energy: -0.2, independence: 0.15 };
    activityId = 'quiet_nap';
    emotionHint = 'relaxed';
    summary = `${snap.profile.name} curled up for a peaceful rest.`;
    prefDomain = 'activity';
    prefTarget = 'quiet_nap';
  } else if (params.type === 'comfort') {
    const comfMult = 1 + (speciesPerk.comfortBonusPct + roomBuffs.comfortBonusPct) / 100;
    needEffects = {
      comfort: Math.round(26 * comfMult),
      social: Math.round(16 * (1 + speciesPerk.bondBonusPct / 100)),
      rest: 8,
    };
    affinities = { affection: 0.4, sociability: 0.15 };
    activityId = 'read_picture_book';
    emotionHint = 'affectionate';
    summary = `${snap.profile.name} shared a warm, comforting moment with its caretaker.`;
    prefDomain = 'activity';
    prefTarget = 'read_picture_book';
  } else if (params.type === 'visit') {
    destinationId = params.destinationId ?? 'park';
    needEffects = { stimulation: 18, social: 10, energy: -6 };
    affinities = { curiosity: 0.35, independence: 0.2 };
    activityId = DESTINATIONS[destinationId].availableActivityIds[0] ?? 'park_chase';
    emotionHint = 'curious';
    summary = `${snap.profile.name} visited ${DESTINATIONS[destinationId].name} with its caretaker.`;
    prefDomain = 'destination';
    prefTarget = destinationId;
  } else {
    needEffects = { social: 12, stimulation: 10 };
    affinities = { affection: 0.2, sociability: 0.2 };
    activityId = 'read_picture_book';
    emotionHint = 'happy';
    summary = `${snap.profile.name} spent time chatting with its caretaker.`;
    prefDomain = 'activity';
    prefTarget = 'chat';
  }

  const nextNeeds = applyNeedEffects(snap.needs, needEffects);
  const pTrace = updatePersonalityFromExperience(snap.personality, affinities, {
    autonomous: false,
    playerEncouraged: true,
    positiveOutcome: true,
    reason: `Player interaction: ${params.type}`,
  });

  const eventId = generateId('evt');
  const event: CompanionEvent = {
    id: eventId,
    companionId,
    type: eventType,
    actor: 'player',
    destinationId,
    activityId,
    summary,
    facts: { interactionType: params.type, destinationId, note: params.note ?? null, deltas: pTrace.deltas },
    emotionImpact: emotionHint,
    importanceHint: 0.52,
    idempotencyKey: params.idempotencyKey ?? null,
    occurredAt: now,
    simulationTime: now,
    createdAt: now,
  };

  const nextEmotion = deriveEmotionFromContext(
    nextNeeds,
    { eventId, emotionHint, context: summary, intensity: 0.78 },
    now,
  );

  // Load recent events for trait evaluation
  const recentEvRes = await db.query<Record<string, unknown>>(
    'SELECT * FROM companion_events WHERE companion_id = $1 ORDER BY occurred_at DESC LIMIT 30',
    [companionId],
  );
  const recentEvents: CompanionEvent[] = [
    event,
    ...recentEvRes.rows.map((e) => ({
      id: String(e.id),
      companionId: String(e.companion_id),
      type: e.type as CompanionEvent['type'],
      actor: e.actor as CompanionEvent['actor'],
      destinationId: e.destination_id as DestinationId,
      activityId: e.activity_id ? String(e.activity_id) : null,
      summary: String(e.summary),
      facts: (e.facts_json as Record<string, unknown>) ?? {},
      emotionImpact: (e.emotion_impact as EmotionState['primary']) ?? null,
      importanceHint: Number(e.importance_hint),
      idempotencyKey: e.idempotency_key ? String(e.idempotency_key) : null,
      occurredAt: new Date(String(e.occurred_at)).toISOString(),
      simulationTime: new Date(String(e.simulation_time)).toISOString(),
      createdAt: new Date(String(e.created_at)).toISOString(),
    })),
  ];

  const traitEval = evaluateAcquiredTraits(snap.traits, pTrace.next, recentEvents, now);
  const bondDelta = params.type === 'feed' && selectedFeedDef ? 3.5 : 2.5;
  const nextBond = Math.min(100, Math.round((snap.ownerBond + bondDelta) * 10) / 10);
  const mem = buildMemoryRecord(generateId('mem'), event, nextEmotion.primary, recentEvRes.rows.length < 3);

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO companion_events
        (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, idempotency_key, occurred_at, simulation_time, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $12, $12)`,
      [
        event.id,
        companionId,
        event.type,
        event.actor,
        event.destinationId,
        event.activityId,
        event.summary,
        JSON.stringify(event.facts),
        event.emotionImpact,
        event.importanceHint,
        event.idempotencyKey,
        now,
      ],
    );

    await tx.query(
      `UPDATE companion_state_snapshots
       SET version = version + 1,
           needs_json = $1::jsonb,
           personality_json = $2::jsonb,
           emotion_json = $3::jsonb,
           current_destination = $4,
           current_activity_id = $5,
           owner_bond = $6,
           last_player_seen_at = $7,
           updated_at = $7
       WHERE companion_id = $8`,
      [
        JSON.stringify(nextNeeds),
        JSON.stringify(pTrace.next),
        JSON.stringify(nextEmotion),
        destinationId,
        activityId,
        nextBond,
        now,
        companionId,
      ],
    );

    // Update presence
    await tx.query(
      `UPDATE companion_presence SET destination_id = $1, activity_id = $2, updated_at = $3 WHERE companion_id = $4`,
      [destinationId, activityId, now, companionId],
    );

    // Upsert preference
    const existingPref = await tx.query<Record<string, unknown>>(
      'SELECT * FROM companion_preferences WHERE companion_id = $1 AND domain = $2 AND target_id = $3',
      [companionId, prefDomain, prefTarget],
    );
    const updatedPref = updatePreferenceScore(
      existingPref.rows[0]
        ? {
            id: String(existingPref.rows[0].id),
            companionId,
            domain: prefDomain,
            targetId: prefTarget,
            score: Number(existingPref.rows[0].score),
            confidence: Number(existingPref.rows[0].confidence),
            evidenceCount: Number(existingPref.rows[0].evidence_count),
            lastReinforcedAt: new Date(String(existingPref.rows[0].last_reinforced_at)).toISOString(),
          }
        : null,
      {
        id: generateId('pref'),
        companionId,
        domain: prefDomain,
        targetId: prefTarget,
        delta: 0.22,
        nowIso: now,
      },
    );
    await tx.query(
      `INSERT INTO companion_preferences (id, companion_id, domain, target_id, score, confidence, evidence_count, last_reinforced_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (companion_id, domain, target_id)
       DO UPDATE SET score = EXCLUDED.score, confidence = EXCLUDED.confidence, evidence_count = EXCLUDED.evidence_count, last_reinforced_at = EXCLUDED.last_reinforced_at`,
      [
        updatedPref.id,
        companionId,
        updatedPref.domain,
        updatedPref.targetId,
        updatedPref.score,
        updatedPref.confidence,
        updatedPref.evidenceCount,
        now,
      ],
    );

    // Reinforce companion routine habit for this care activity & time of day
    const hourNow = new Date(now).getUTCHours();
    const tod = hourNow < 11 ? 'morning' : hourNow < 17 ? 'afternoon' : hourNow < 21 ? 'evening' : 'night';
    await tx.query(
      `INSERT INTO companion_habits (id, companion_id, activity_id, destination_id, preferred_time_of_day, strength, occurrences, updated_at)
       VALUES ($1, $2, $3, $4, $5, 0.12, 1, $6)
       ON CONFLICT (companion_id, activity_id, destination_id)
       DO UPDATE SET
         occurrences = companion_habits.occurrences + 1,
         strength = LEAST(1.0, companion_habits.strength + 0.08),
         preferred_time_of_day = EXCLUDED.preferred_time_of_day,
         updated_at = EXCLUDED.updated_at`,
      [generateId('hab'), companionId, `care_${params.type}`, destinationId, tod, now],
    );

    // Upsert traits
    for (const t of traitEval.traits) {
      await tx.query(
        `INSERT INTO companion_traits (companion_id, trait_id, strength, confidence, evidence_count, source_event_ids, acquired_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
         ON CONFLICT (companion_id, trait_id)
         DO UPDATE SET strength = EXCLUDED.strength, confidence = EXCLUDED.confidence, evidence_count = EXCLUDED.evidence_count, source_event_ids = EXCLUDED.source_event_ids, updated_at = EXCLUDED.updated_at`,
        [
          companionId,
          t.traitId,
          t.strength,
          t.confidence,
          t.evidenceCount,
          JSON.stringify(t.sourceEventIds),
          t.acquiredAt,
          t.updatedAt,
        ],
      );
    }

    // Create memory for meaningful player care/play
    await tx.query(
      `INSERT INTO companion_memories
        (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)`,
      [
        mem.id,
        companionId,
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
  });

  // Reward anti-spam-guarded Growth XP (boosted by Species Perk & Bookshelf!), update care streak, advance wish & index memory
  const xpAmount = Math.round(15 * (1 + (speciesPerk.xpBonusPct + roomBuffs.xpBonusPct) / 100));
  await awardGrowthXpAndStreak(db, companionId, xpAmount, true, 'care');
  await advanceWishProgress(db, companionId, 'care', 1);
  indexMemoriesInBackground(db, companionId, snap.runtime?.spriteId ?? 'local', [mem]);

  const updatedSnapshot = await getCompanionSnapshot(db, companionId);
  if (!updatedSnapshot) throw new Error('Snapshot missing after update');
  return {
    snapshot: updatedSnapshot,
    event,
    accepted: true,
    appliedBoost: needEffects,
    consumedFoodName: selectedFeedDef?.name ?? null,
  };
}

export async function renameCompanionForOwner(
  db: DbClient,
  companionId: string,
  nextRawName: string,
): Promise<{ name: string; petTag: string; petHandle: string }> {
  const check = validateCompanionName(nextRawName);
  if (!check.ok) {
    throw new Error(`INVALID_NAME: ${check.error}`);
  }
  const cur = await db.query<{
    name: string;
    pet_tag: string | null;
    last_renamed_at: string | null;
    growth_stage: string;
  }>(
    `SELECT name, pet_tag, last_renamed_at, COALESCE(growth_stage, 'baby') AS growth_stage
     FROM companions
     WHERE id = $1`,
    [companionId],
  );
  if (cur.rows.length === 0) throw new Error('NO_COMPANION');
  const row = cur.rows[0];
  if (String(row.growth_stage) !== 'baby') {
    throw new Error(
      'RENAME_LOCKED: Companion names can only be changed at birth or while they are still a Baby.',
    );
  }
  if (row.last_renamed_at) {
    const elapsedMs = Date.now() - new Date(String(row.last_renamed_at)).getTime();
    if (elapsedMs < 60_000 * 60 * 6) {
      throw new Error('RENAME_COOLDOWN: You can rename your companion again in a few hours.');
    }
  }
  const petTag = row.pet_tag || generatePetTag(companionId);
  await db.query(
    'UPDATE companions SET name = $1, pet_tag = $2, last_renamed_at = NOW() WHERE id = $3',
    [check.normalizedName, petTag, companionId],
  );
  return {
    name: check.normalizedName,
    petTag,
    petHandle: formatPetHandle(check.normalizedName, petTag),
  };
}
