import {
  DESTINATIONS,
  ITEM_CATALOGUE,
  KIT_CATALOGUE,
  type AdventureRecord,
  type CompanionEvent,
  type CompanionProfile,
  type CompanionTrait,
  type ConnectorCallRecord,
  type DecisionTrace,
  type DestinationId,
  type DiaryEntry,
  type EmotionState,
  type MemoryRecord,
  type NeedsState,
  type PersonalityDimensions,
  type PreferenceRecord,
} from '@piku/shared';
import {
  DECISION_RULE_VERSION,
  applyNeedDecay,
  applyNeedEffects,
  buildMemoryRecord,
  computeBoundedSimulationPlan,
  createSeededRng,
  deriveEmotionFromContext,
  deriveWorldConditions,
  evaluateAcquiredTraits,
  selectNextAction,
  shouldFormLongTermMemory,
  updatePersonalityFromExperience,
  updatePreferenceScore,
} from '@piku/engine';
import crypto from 'node:crypto';
import { composeDiaryWithConnector, type SpritesConnectorConfig } from './adapters/openrouter.adapter.js';

export interface CycleInput {
  jobId: string;
  spriteId: string;
  profile: CompanionProfile;
  version: number;
  needs: NeedsState;
  personality: PersonalityDimensions;
  traits: CompanionTrait[];
  emotion: EmotionState;
  preferences: PreferenceRecord[];
  currentDestination: DestinationId;
  activeAdventure: AdventureRecord | null;
  recentEvents: CompanionEvent[];
  recentMemories: MemoryRecord[];
  lastSimulatedAt: string;
  targetSimulationTime: string;
  nearbyCompanionCount: number;
  forceDiary: boolean;
  connectorConfig: SpritesConnectorConfig;
}

export interface CycleOutput {
  nextVersion: number;
  needs: NeedsState;
  personality: PersonalityDimensions;
  traits: CompanionTrait[];
  emotion: EmotionState;
  preferences: PreferenceRecord[];
  currentDestination: DestinationId;
  currentActivityId: string | null;
  updatedAdventure: AdventureRecord | null;
  newEvents: CompanionEvent[];
  newMemories: MemoryRecord[];
  newTraces: DecisionTrace[];
  discoveredItemIds: string[];
  shouldAttemptSocialEncounter: boolean;
  socialEncounterDestination: DestinationId | null;
  diaryEntry: DiaryEntry | null;
  connectorRecords: ConnectorCallRecord[];
  nextSimulationTime: string;
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
}

export async function executeSimulationCycle(input: CycleInput): Promise<CycleOutput> {
  const plan = computeBoundedSimulationPlan(input.lastSimulatedAt, input.targetSimulationTime);
  let needs = applyNeedDecay(input.needs, plan.clampedElapsedMinutes);
  let personality = { ...input.personality };
  let traits = [...input.traits];
  let emotion = { ...input.emotion };
  let currentDestination: DestinationId = input.currentDestination;
  let currentActivityId: string | null = null;
  let adventure = input.activeAdventure ? { ...input.activeAdventure } : null;

  const prefMap = new Map<string, PreferenceRecord>(
    input.preferences.map((p) => [`${p.domain}:${p.targetId}`, { ...p }]),
  );

  const newEvents: CompanionEvent[] = [];
  const newMemories: MemoryRecord[] = [];
  const newTraces: DecisionTrace[] = [];
  const discoveredItemIds: string[] = [];
  const connectorRecords: ConnectorCallRecord[] = [];
  const allRecentEvents = [...input.recentEvents];

  const stepCount = Math.max(1, plan.stepCount);
  let cursorMs = new Date(input.lastSimulatedAt).getTime();
  let shouldAttemptSocialEncounter = false;
  let socialEncounterDestination: DestinationId | null = null;

  for (let step = 0; step < stepCount; step++) {
    cursorMs += Math.max(15, plan.minutesPerStep) * 60_000;
    const stepTimeIso = new Date(cursorMs).toISOString();
    const world = deriveWorldConditions(stepTimeIso);

    if (adventure && (adventure.status === 'PLANNED' || adventure.status === 'PREPARING')) {
      adventure.status = 'IN_PROGRESS';
      currentDestination = adventure.destinationId;
    }

    const selection = selectNextAction({
      companionId: input.profile.id,
      seed: `${input.profile.personalitySeed}:${input.jobId}:step:${step}`,
      needs,
      personality,
      traits,
      emotion,
      preferences: Array.from(prefMap.values()),
      currentDestination,
      activeAdventure: adventure && adventure.status === 'IN_PROGRESS' ? adventure : null,
      recentEvents: allRecentEvents,
      world,
      hasNearbyCompanions: input.nearbyCompanionCount > 0,
    });

    const act = selection.selectedActivity;
    const destId = selection.selectedDestination;
    const destDef = DESTINATIONS[destId];
    currentDestination = destId;
    currentActivityId = act.id;

    needs = applyNeedEffects(needs, act.needEffects);

    const eventId = makeId('evt');
    const stepRng = createSeededRng(`${input.profile.personalitySeed}:${input.jobId}:spot:${step}`);
    const landmarkRaw =
      destDef.interactiveObjects.length > 0 ? stepRng.pick(destDef.interactiveObjects) : null;
    const landmarkLabel = landmarkRaw ? landmarkRaw.replace(/_/g, ' ') : null;
    const actEvent: CompanionEvent = {
      id: eventId,
      companionId: input.profile.id,
      type: 'ACTIVITY_COMPLETED',
      actor: 'sprite_runtime',
      destinationId: destId,
      activityId: act.id,
      summary: `${input.profile.name} chose "${act.name}" at ${destDef.name}.`,
      facts: {
        activityId: act.id,
        activityName: act.name,
        activityDescription: act.description,
        landmark: landmarkLabel,
        destinationId: destId,
        destinationName: destDef.name,
        weather: world.weather,
        timeOfDay: world.timeOfDay,
        autonomous: true,
      },
      emotionImpact: act.id === 'quiet_nap' ? 'relaxed' : act.id === 'socialize_greet' ? 'happy' : 'curious',
      importanceHint: destId === 'home' ? 0.35 : 0.58,
      idempotencyKey: `${input.jobId}:step:${step}`,
      occurredAt: stepTimeIso,
      simulationTime: stepTimeIso,
      createdAt: new Date().toISOString(),
    };
    newEvents.push(actEvent);
    allRecentEvents.unshift(actEvent);

    newTraces.push({
      id: makeId('trc'),
      companionId: input.profile.id,
      jobId: input.jobId,
      ruleVersion: DECISION_RULE_VERSION,
      candidates: selection.candidates,
      selectedActivityId: act.id,
      selectedDestinationId: destId,
      outcomeEventId: eventId,
      createdAt: new Date().toISOString(),
    });

    // Update personality from experience
    const pTrace = updatePersonalityFromExperience(personality, act.personalityAffinities, {
      autonomous: true,
      playerEncouraged: Boolean(adventure && adventure.initiatedBy === 'player'),
      positiveOutcome: true,
      reason: `Completed ${act.id} at ${destId}`,
    });
    personality = pTrace.next;

    // Update activity & destination preferences
    const actPrefKey = `activity:${act.id}`;
    prefMap.set(
      actPrefKey,
      updatePreferenceScore(prefMap.get(actPrefKey) ?? null, {
        id: prefMap.get(actPrefKey)?.id ?? makeId('pref'),
        companionId: input.profile.id,
        domain: 'activity',
        targetId: act.id,
        delta: 0.2,
        nowIso: stepTimeIso,
      }),
    );
    const destPrefKey = `destination:${destId}`;
    prefMap.set(
      destPrefKey,
      updatePreferenceScore(prefMap.get(destPrefKey) ?? null, {
        id: prefMap.get(destPrefKey)?.id ?? makeId('pref'),
        companionId: input.profile.id,
        domain: 'destination',
        targetId: destId,
        delta: 0.16,
        nowIso: stepTimeIso,
      }),
    );

    // Update emotion
    emotion = deriveEmotionFromContext(
      needs,
      {
        eventId,
        emotionHint: actEvent.emotionImpact,
        context: actEvent.summary,
        intensity: 0.7,
      },
      stepTimeIso,
    );

    // Memory formation for notable activities
    const isNovel = !input.recentEvents.some((e) => e.activityId === act.id && e.destinationId === destId);
    const memCandidate = buildMemoryRecord(makeId('mem'), actEvent, emotion.primary, isNovel);
    if (shouldFormLongTermMemory(actEvent, memCandidate.importance)) {
      newMemories.push(memCandidate);
    }

    // Collectible discovery roll (boosted by compatible kit)
    const rewardPool = act.rewardCollectibleIds ?? destDef.collectibleItemIds;
    if (rewardPool.length > 0) {
      const kitBonus =
        adventure?.kitId && KIT_CATALOGUE[adventure.kitId]?.eligibleDestinations.includes(destId)
          ? KIT_CATALOGUE[adventure.kitId].discoveryBonusChance
          : 0;
      const rng = createSeededRng(`${input.profile.personalitySeed}:${input.jobId}:disc:${step}`);
      if (rng.next() < 0.35 + kitBonus) {
        const foundId = rng.pick(rewardPool);
        const itemDef = ITEM_CATALOGUE[foundId];
        if (itemDef) {
          discoveredItemIds.push(foundId);
          const discEvent: CompanionEvent = {
            id: makeId('evt'),
            companionId: input.profile.id,
            type: 'ITEM_DISCOVERED',
            actor: 'sprite_runtime',
            destinationId: destId,
            activityId: act.id,
            summary: `${input.profile.name} discovered a ${itemDef.name} at ${destDef.name}!`,
            facts: {
              itemDefinitionId: foundId,
              itemName: itemDef.name,
              destinationId: destId,
              kitId: adventure?.kitId ?? null,
            },
            emotionImpact: 'excited',
            importanceHint: 0.78,
            idempotencyKey: `${input.jobId}:disc:${step}`,
            occurredAt: stepTimeIso,
            simulationTime: stepTimeIso,
            createdAt: new Date().toISOString(),
          };
          newEvents.push(discEvent);
          allRecentEvents.unshift(discEvent);
          newMemories.push(buildMemoryRecord(makeId('mem'), discEvent, 'excited', true));
          if (adventure) {
            adventure.discoveries = [...adventure.discoveries, itemDef.name];
            adventure.rewards = [...adventure.rewards, foundId];
            adventure.eventIds = [...adventure.eventIds, discEvent.id];
          }
        }
      }
    }

    // Check public social encounter eligibility with moderated probability so encounters feel organic, not spammy
    if (!shouldAttemptSocialEncounter && destDef.isPublic && (act.socialEligible || destDef.socialEncounterChance > 0.35)) {
      const socialRng = createSeededRng(`${input.profile.personalitySeed}:${input.jobId}:social:${step}`);
      const chance = Math.min(0.28, (destDef.socialEncounterChance || 0.4) * 0.45);
      if (socialRng.next() < chance) {
        shouldAttemptSocialEncounter = true;
        socialEncounterDestination = destId;
      }
    }

    // Advance adventure lifecycle
    if (adventure && adventure.status === 'IN_PROGRESS') {
      adventure.activitiesAttempted = [...adventure.activitiesAttempted, act.id];
      adventure.eventIds = [...adventure.eventIds, eventId];
      if (step === stepCount - 1 || new Date(stepTimeIso).getTime() >= new Date(adventure.endsAt).getTime()) {
        adventure.status = 'COMPLETED';
        adventure.completedAt = stepTimeIso;
        const advDoneEvent: CompanionEvent = {
          id: makeId('evt'),
          companionId: input.profile.id,
          type: 'ADVENTURE_COMPLETED',
          actor: 'sprite_runtime',
          destinationId: adventure.destinationId,
          activityId: act.id,
          summary: `${input.profile.name} wrapped up an adventure to ${DESTINATIONS[adventure.destinationId].name}${adventure.discoveries.length > 0 ? ` and brought back ${adventure.discoveries.join(', ')}` : ''}.`,
          facts: {
            adventureId: adventure.id,
            destinationId: adventure.destinationId,
            kitId: adventure.kitId,
            discoveries: adventure.discoveries,
          },
          emotionImpact: 'proud',
          importanceHint: 0.85,
          idempotencyKey: `${input.jobId}:adv_complete:${adventure.id}`,
          occurredAt: stepTimeIso,
          simulationTime: stepTimeIso,
          createdAt: new Date().toISOString(),
        };
        newEvents.push(advDoneEvent);
        allRecentEvents.unshift(advDoneEvent);
        newMemories.push(buildMemoryRecord(makeId('mem'), advDoneEvent, 'proud', true));
        adventure.eventIds = [...adventure.eventIds, advDoneEvent.id];
      }
    }
  }

  // Evaluate acquired traits after all steps
  const traitEval = evaluateAcquiredTraits(traits, personality, allRecentEvents, plan.nextSimulationTimeIso);
  traits = traitEval.traits;
  for (const newTraitId of traitEval.newlyAcquired) {
    const traitEvent: CompanionEvent = {
      id: makeId('evt'),
      companionId: input.profile.id,
      type: 'TRAIT_ACQUIRED',
      actor: 'sprite_runtime',
      destinationId: currentDestination,
      activityId: null,
      summary: `${input.profile.name} developed the "${newTraitId.replace(/_/g, ' ')}" trait through repeated experiences.`,
      facts: { traitId: newTraitId },
      emotionImpact: 'proud',
      importanceHint: 0.9,
      idempotencyKey: `${input.jobId}:trait:${newTraitId}`,
      occurredAt: plan.nextSimulationTimeIso,
      simulationTime: plan.nextSimulationTimeIso,
      createdAt: new Date().toISOString(),
    };
    newEvents.push(traitEvent);
    newMemories.push(buildMemoryRecord(makeId('mem'), traitEvent, 'proud', true));
  }

  // Compose diary entry autonomously if meaningful material exists (combining autonomous outings + recent real 3D discoveries/activities!)
  let diaryEntry: DiaryEntry | null = null;
  const recentWindowMs = 6 * 60 * 60_000;
  const nowMs = Date.now();
  let recentSocialCount = 0;
  const notableRecent = input.recentEvents
    .filter((e) => {
      const t = new Date(e.occurredAt).getTime();
      const withinWindow = Number.isFinite(t) && nowMs - t <= recentWindowMs;
      const isNotableWorld =
        e.type === 'WORLD_ITEM_COLLECTED' ||
        e.type === 'WORLD_ACTIVITY_COMPLETED' ||
        e.type === 'SOCIAL_ENCOUNTER' ||
        e.type === 'ITEM_DISCOVERED';
      if (!withinWindow || !isNotableWorld) return false;
      if (e.type === 'SOCIAL_ENCOUNTER') {
        if (recentSocialCount >= 1) return false;
        recentSocialCount++;
      }
      return true;
    })
    .slice(0, 4);
  const meaningfulEvents = [
    ...newEvents.filter((e) => e.importanceHint >= 0.45),
    ...notableRecent,
  ];
  const maxEventImportance = meaningfulEvents.reduce((acc, e) => Math.max(acc, e.importanceHint ?? 0), 0);
  const hadNotableOuting =
    meaningfulEvents.some(
      (e) =>
        e.type === 'SOCIAL_ENCOUNTER' ||
        e.type === 'ITEM_DISCOVERED' ||
        e.type === 'WORLD_ITEM_COLLECTED' ||
        e.type === 'WORLD_ACTIVITY_COMPLETED',
    ) || currentDestination !== 'home';

  // Genuine Companion Journaling Agency:
  // Pets do NOT mechanically write a diary page every single cycle!
  // 1) Feeling moody/low comfort/tired -> chooses NOT to write & needs gentle comfort from caretaker.
  // 2) Uneventful routine -> decides it was not worth writing down and keeps it to themselves.
  let skipDiaryReason: 'moody' | 'uneventful' | null = null;
  if (!input.forceDiary) {
    const diaryRng = createSeededRng(`${input.profile.personalitySeed}:${input.jobId}:diary`);
    const isLowMood =
      needs.comfort < 48 ||
      emotion.primary === 'tired' ||
      emotion.primary === 'bored' ||
      emotion.primary === 'lonely';
    const moodyRoll = diaryRng.next();
    const quietRoll = diaryRng.next();

    if (isLowMood || (needs.comfort < 78 && moodyRoll < 0.24)) {
      skipDiaryReason = 'moody';
      emotion = {
        ...emotion,
        primary: 'lonely',
        secondary: 'tired',
        context: 'Feeling a bit moody and chose not to write in the diary today. Could really use some comfort.',
      };
      newTraces.push({
        id: makeId('trc'),
        companionId: input.profile.id,
        jobId: input.jobId,
        ruleVersion: DECISION_RULE_VERSION,
        candidates: [],
        selectedActivityId: 'skip_diary_moody',
        selectedDestinationId: currentDestination,
        outcomeEventId: newEvents[newEvents.length - 1]?.id ?? makeId('evt'),
        createdAt: new Date().toISOString(),
      });
    } else if ((!hadNotableOuting && maxEventImportance < 0.62) || quietRoll < 0.44) {
      skipDiaryReason = 'uneventful';
      newTraces.push({
        id: makeId('trc'),
        companionId: input.profile.id,
        jobId: input.jobId,
        ruleVersion: DECISION_RULE_VERSION,
        candidates: [],
        selectedActivityId: 'skip_diary_uneventful',
        selectedDestinationId: currentDestination,
        outcomeEventId: newEvents[newEvents.length - 1]?.id ?? makeId('evt'),
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (
    skipDiaryReason === null &&
    (meaningfulEvents.length > 0 || input.forceDiary) &&
    (newEvents.length > 0 || notableRecent.length > 0)
  ) {
    const sourceEvents = meaningfulEvents.length > 0 ? meaningfulEvents : newEvents;
    const composed = await composeDiaryWithConnector({
      companion: input.profile,
      spriteId: input.spriteId,
      personality,
      traits,
      emotion,
      sourceEvents,
      memories: [...newMemories, ...input.recentMemories].slice(0, 6),
      config: input.connectorConfig,
    });
    connectorRecords.push(composed.connectorRecord);

    diaryEntry = {
      id: makeId('diary'),
      companionId: input.profile.id,
      entryType: adventure?.status === 'COMPLETED' ? 'adventure' : 'daily',
      title: composed.title,
      body: composed.body,
      sourceEventIds: sourceEvents.map((e) => e.id),
      verifiedClaims: composed.verifiedClaims,
      validationStatus: composed.validationStatus,
      connectorUsed: composed.connectorUsed,
      periodStart: input.lastSimulatedAt,
      periodEnd: plan.nextSimulationTimeIso,
      createdAt: new Date().toISOString(),
    };
  }

  return {
    nextVersion: input.version + 1,
    needs,
    personality,
    traits,
    emotion,
    preferences: Array.from(prefMap.values()),
    currentDestination,
    currentActivityId,
    updatedAdventure: adventure,
    newEvents,
    newMemories,
    newTraces,
    discoveredItemIds,
    shouldAttemptSocialEncounter,
    socialEncounterDestination,
    diaryEntry,
    connectorRecords,
    nextSimulationTime: plan.nextSimulationTimeIso,
  };
}
