import { describe, expect, it } from 'vitest';
import type { CompanionEvent } from '@piku/shared';
import {
  SAFE_OFFLINE_FLOOR,
  applyNeedDecay,
  buildVerifiedFallbackDiary,
  createInitialEmotion,
  createInitialNeeds,
  deriveWorldConditions,
  evaluateAcquiredTraits,
  generateInitialPersonality,
  resolveEncounterOutcome,
  selectNextAction,
  updatePersonalityFromExperience,
  validateDiaryAgainstEvents,
} from './index.js';

describe('@piku/engine unit & simulation quality tests', () => {
  it('generates reproducible, balanced initial personalities from a seed', () => {
    const a = generateInitialPersonality('seed_alpha_1');
    const b = generateInitialPersonality('seed_alpha_1');
    const c = generateInitialPersonality('seed_beta_2');
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    for (const val of Object.values(a)) {
      expect(val).toBeGreaterThanOrEqual(0.25);
      expect(val).toBeLessThanOrEqual(0.75);
    }
  });

  it('caps offline need decay at SAFE_OFFLINE_FLOOR with zero guilt/suffering', () => {
    const initial = createInitialNeeds();
    const afterLongAbsence = applyNeedDecay(initial, 10_000);
    for (const val of Object.values(afterLongAbsence)) {
      expect(val).toBeGreaterThanOrEqual(SAFE_OFFLINE_FLOOR);
    }
  });

  it('requires repeated evidence before acquiring a trait (no single-action flip)', () => {
    const now = new Date().toISOString();
    let personality = generateInitialPersonality('seed_playful');
    personality.energy = 0.72;
    personality.sociability = 0.68;

    const makePlayEvent = (idx: number): CompanionEvent => ({
      id: `evt_${idx}`,
      companionId: 'piku_1',
      type: 'PLAYER_PLAY',
      actor: 'player',
      destinationId: 'park',
      activityId: 'play_ball',
      summary: 'Played ball',
      facts: {},
      emotionImpact: 'excited',
      importanceHint: 0.5,
      idempotencyKey: null,
      occurredAt: now,
      simulationTime: now,
      createdAt: now,
    });

    const afterOne = evaluateAcquiredTraits([], personality, [makePlayEvent(1)], now);
    expect(afterOne.newlyAcquired).not.toContain('playful');

    const afterThree = evaluateAcquiredTraits(
      [],
      personality,
      [makePlayEvent(1), makePlayEvent(2), makePlayEvent(3)],
      now,
    );
    expect(afterThree.newlyAcquired).toContain('playful');
  });

  it('updates personality gradually with bounded diminishing returns', () => {
    const base = generateInitialPersonality('seed_gradual');
    const trace = updatePersonalityFromExperience(base, { curiosity: 0.5 }, {
      autonomous: true,
      playerEncouraged: false,
      positiveOutcome: true,
      reason: 'Explored forest trail',
    });
    expect(trace.next.curiosity).toBeGreaterThan(base.curiosity);
    expect(trace.next.curiosity - base.curiosity).toBeLessThan(0.05);
  });

  it('tired companion prefers rest over high-energy activities', () => {
    const now = '2026-12-26T14:00:00.000Z';
    const needs = { ...createInitialNeeds(), energy: 18, rest: 15 };
    const selection = selectNextAction({
      companionId: 'piku_tired',
      seed: 'tired_seed',
      needs,
      personality: generateInitialPersonality('tired_seed'),
      traits: [],
      emotion: createInitialEmotion(now),
      preferences: [],
      currentDestination: 'home',
      activeAdventure: null,
      recentEvents: [],
      world: deriveWorldConditions(now),
      hasNearbyCompanions: false,
    });

    expect(selection.selectedActivity.id).toBe('quiet_nap');
  });

  it('shy and sociable companions diverge in social encounter outcomes', () => {
    const shyP = { sociability: 0.2, curiosity: 0.5, energy: 0.3, affection: 0.5, independence: 0.6 };
    const socialP = { sociability: 0.85, curiosity: 0.6, energy: 0.8, affection: 0.8, independence: 0.5 };

    const shyEnc = resolveEncounterOutcome({
      seed: 'enc_1',
      companionAName: 'Mochi',
      companionBName: 'Pip',
      personalityA: shyP,
      personalityB: shyP,
      destinationName: 'Sunbeam Park',
      priorSharedCount: 0,
    });
    const socialEnc = resolveEncounterOutcome({
      seed: 'enc_1',
      companionAName: 'Mochi',
      companionBName: 'Pip',
      personalityA: socialP,
      personalityB: socialP,
      destinationName: 'Sunbeam Park',
      priorSharedCount: 0,
    });

    expect(shyEnc.outcome).toBe('shy');
    expect(['playful', 'warm']).toContain(socialEnc.outcome);
  });

  it('rejects diary entries with guilt phrases or fabricated destinations', () => {
    const now = new Date().toISOString();
    const parkEvent: CompanionEvent = {
      id: 'evt_park',
      companionId: 'piku_1',
      type: 'ACTIVITY_COMPLETED',
      actor: 'sprite_runtime',
      destinationId: 'park',
      activityId: 'park_chase',
      summary: 'Mochi ran across Sunbeam Park.',
      facts: {},
      emotionImpact: 'happy',
      importanceHint: 0.6,
      idempotencyKey: null,
      occurredAt: now,
      simulationTime: now,
      createdAt: now,
    };

    const guiltCheck = validateDiaryAgainstEvents(
      'Lonely Day',
      'I felt abandoned because you never visit me anymore and I was starving.',
      [parkEvent],
    );
    expect(guiltCheck.valid).toBe(false);

    const hallucinationCheck = validateDiaryAgainstEvents(
      'Beach Trip',
      'Today I went to Tideglass Beach and swam all afternoon!',
      [parkEvent],
    );
    expect(hallucinationCheck.valid).toBe(false);

    const validCheck = validateDiaryAgainstEvents(
      'Park Run',
      'I had a bright afternoon running across Sunbeam Park and catching the breeze.',
      [parkEvent],
    );
    expect(validCheck.valid).toBe(true);
  });

  it('writes natural, varied diary prose without Dear Diary openers, activity quotes, or repeated location names', () => {
    const now = '2026-12-30T11:30:00.000Z';
    const personality = generateInitialPersonality('seed_diary_natural');
    const makeEv = (id: string, type: CompanionEvent['type'], summary: string, occurredAt = now): CompanionEvent => ({
      id,
      companionId: 'piku_1',
      type,
      actor: 'sprite_runtime',
      destinationId: 'forest',
      activityId: 'forest_explore',
      summary,
      facts: {},
      emotionImpact: 'curious',
      importanceHint: 0.7,
      idempotencyKey: null,
      occurredAt,
      simulationTime: occurredAt,
      createdAt: occurredAt,
    });

    const d1 = buildVerifiedFallbackDiary({
      companionName: 'Mochi',
      personality,
      traits: [],
      sourceEvents: [
        makeEv('evt_1', 'ACTIVITY_COMPLETED', 'Mochi chose "Explore Forest Trail" at Mosslight Forest.'),
        makeEv('evt_2', 'ITEM_DISCOVERED', 'Mochi discovered a Mosslight Glow Pebble at Mosslight Forest!'),
        makeEv('evt_3', 'SOCIAL_ENCOUNTER', 'Mochi and Tom met at Mosslight Forest; they shared a warm, easygoing chat.'),
      ],
    });

    expect(d1.body.toLowerCase()).not.toContain('dear diary');
    expect(d1.body).not.toContain('"Explore Forest Trail"');
    const forestMentions = (d1.body.match(/Mosslight Forest/gi) ?? []).length;
    expect(forestMentions).toBeLessThanOrEqual(1);
    expect(validateDiaryAgainstEvents(d1.title, d1.body, [makeEv('evt_1', 'ACTIVITY_COMPLETED', 'x')]).valid).toBe(true);

    // Different event timestamps/IDs produce varied openings instead of repeating the same opener every time
    const openings = new Set<string>();
    for (let i = 0; i < 6; i++) {
      const entry = buildVerifiedFallbackDiary({
        companionName: 'Mochi',
        personality,
        traits: [],
        sourceEvents: [
          makeEv(`evt_var_${i}`, 'ACTIVITY_COMPLETED', 'Mochi chose "Explore Forest Trail" at Mosslight Forest.', `2026-12-30T1${i}:00:00.000Z`),
        ],
      });
      openings.add(entry.body.split('\n')[0]);
    }
    expect(openings.size).toBeGreaterThanOrEqual(3);
  });

  it('prevents camping in Mosslight Forest and explores diverse worlds and activities across consecutive steps', () => {
    const personality = generateInitialPersonality('seed_wanderlust_test');
    const needs = createInitialNeeds();
    const now = '2026-12-30T14:00:00.000Z';
    const emotion = createInitialEmotion(now);
    const recentEvents: CompanionEvent[] = [];
    const visitedDestinations = new Set<string>();
    const chosenActivities = new Set<string>();
    let currentDest: CompanionEvent['destinationId'] = 'forest';

    // Even with a heavy existing preference for Mosslight Forest, anti-camp wanderlust explores across worlds!
    const preferences = [
      {
        id: 'pref_forest',
        companionId: 'piku_wander',
        domain: 'destination' as const,
        targetId: 'forest',
        score: 1.0,
        confidence: 0.95,
        evidenceCount: 25,
        lastReinforcedAt: now,
        updatedAt: now,
      },
      {
        id: 'pref_trail',
        companionId: 'piku_wander',
        domain: 'activity' as const,
        targetId: 'forest_trail',
        score: 1.0,
        confidence: 0.95,
        evidenceCount: 25,
        lastReinforcedAt: now,
        updatedAt: now,
      },
    ];

    for (let step = 0; step < 8; step++) {
      const sel = selectNextAction({
        companionId: 'piku_wander',
        seed: `seed_wanderlust_test:job_${step}:step:${step}`,
        needs,
        personality,
        traits: [],
        emotion,
        preferences,
        currentDestination: currentDest,
        activeAdventure: null,
        recentEvents,
        world: deriveWorldConditions(now),
        hasNearbyCompanions: true,
      });
      visitedDestinations.add(sel.selectedDestination);
      chosenActivities.add(sel.selectedActivity.id);
      currentDest = sel.selectedDestination;
      recentEvents.unshift({
        id: `evt_w_${step}`,
        companionId: 'piku_wander',
        type: 'ACTIVITY_COMPLETED',
        actor: 'sprite_runtime',
        destinationId: sel.selectedDestination,
        activityId: sel.selectedActivity.id,
        summary: `Mochi chose "${sel.selectedActivity.name}" at ${sel.selectedDestination}.`,
        facts: { activityDescription: sel.selectedActivity.description },
        emotionImpact: 'curious',
        importanceHint: 0.6,
        idempotencyKey: null,
        occurredAt: now,
        simulationTime: now,
        createdAt: now,
      });
    }

    expect(visitedDestinations.size).toBeGreaterThanOrEqual(5);
    expect(chosenActivities.size).toBeGreaterThanOrEqual(5);
  });
});
