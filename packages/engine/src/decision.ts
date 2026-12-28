import {
  ACTIVITIES,
  DESTINATIONS,
  TRAIT_CATALOGUE,
  type ActivityDefinition,
  type AdventureRecord,
  type CandidateScore,
  type CompanionEvent,
  type CompanionTrait,
  type DestinationId,
  type EmotionState,
  type NeedsState,
  type PersonalityDimensions,
  type PreferenceRecord,
  type WorldConditions,
} from '@piku/shared';
import { createSeededRng } from './rng.js';

export const DECISION_RULE_VERSION = 'piku-decision-v1';

export interface DecisionContext {
  companionId: string;
  seed: string;
  needs: NeedsState;
  personality: PersonalityDimensions;
  traits: CompanionTrait[];
  emotion: EmotionState;
  preferences: PreferenceRecord[];
  currentDestination: DestinationId;
  activeAdventure: AdventureRecord | null;
  recentEvents: CompanionEvent[];
  world: WorldConditions;
  hasNearbyCompanions: boolean;
}

export interface DecisionSelection {
  selectedActivity: ActivityDefinition;
  selectedDestination: DestinationId;
  candidates: CandidateScore[];
}

export function selectNextAction(ctx: DecisionContext): DecisionSelection {
  const rng = createSeededRng(ctx.seed);
  const candidates: CandidateScore[] = [];

  // Determine candidate destinations
  const candidateDestinations: DestinationId[] = ctx.activeAdventure
    ? [ctx.activeAdventure.destinationId]
    : Array.from(
        new Set<DestinationId>([
          ctx.currentDestination,
          'home',
          'park',
          'cafe',
          'forest',
          'beach',
          'city',
          'arcade',
          'marketplace',
        ]),
      );

  const recentActivityIds = ctx.recentEvents
    .slice(0, 4)
    .map((e) => e.activityId)
    .filter((id): id is string => id !== null);

  const prefMap = new Map<string, PreferenceRecord>();
  for (const p of ctx.preferences) {
    prefMap.set(`${p.domain}:${p.targetId}`, p);
  }

  for (const destId of candidateDestinations) {
    const dest = DESTINATIONS[destId];
    for (const actId of dest.availableActivityIds) {
      const act = ACTIVITIES[actId];
      if (!act) continue;

      // Safety & eligibility filtering
      let eligible = true;
      let ineligibleReason: string | undefined;

      if (act.id === 'socialize_greet' && !ctx.hasNearbyCompanions && !dest.isPublic) {
        eligible = false;
        ineligibleReason = 'No public companions at this destination';
      }
      if ((act.needEffects.energy ?? 0) < -10 && ctx.needs.energy < 22) {
        eligible = false;
        ineligibleReason = 'Too tired for high-energy activity';
      }

      if (!eligible) {
        candidates.push({
          activityId: act.id,
          destinationId: destId,
          eligible: false,
          ineligibleReason,
          totalScore: -999,
          factors: {},
        });
        continue;
      }

      const factors: Record<string, number> = {};

      // 1. Need urgency score
      let needScore = 0;
      if ((act.needEffects.hunger ?? 0) > 0 && ctx.needs.hunger < 65) {
        needScore += ((65 - ctx.needs.hunger) / 65) * 0.9;
      }
      if (((act.needEffects.energy ?? 0) > 15 || (act.needEffects.rest ?? 0) > 15) && ctx.needs.energy < 55) {
        needScore += ((55 - ctx.needs.energy) / 55) * 1.1;
      }
      if ((act.needEffects.stimulation ?? 0) > 0 && ctx.needs.stimulation < 70) {
        needScore += ((70 - ctx.needs.stimulation) / 70) * 0.6;
      }
      if ((act.needEffects.social ?? 0) > 0 && ctx.needs.social < 65) {
        needScore += ((65 - ctx.needs.social) / 65) * (0.4 + ctx.personality.sociability * 0.5);
      }
      factors.needs = Math.round(needScore * 1000) / 1000;

      // 2. Personality affinity
      let personalityScore = 0;
      for (const [dim, weight] of Object.entries(act.personalityAffinities) as [
        keyof PersonalityDimensions,
        number,
      ][]) {
        const dimVal = ctx.personality[dim];
        personalityScore += weight >= 0 ? dimVal * weight : (1 - dimVal) * Math.abs(weight);
      }
      factors.personality = Math.round(personalityScore * 1000) / 1000;

      // 3. Acquired traits
      let traitScore = 0;
      for (const ct of ctx.traits) {
        const def = TRAIT_CATALOGUE[ct.traitId];
        const mod = def?.activityModifiers[act.id] ?? act.traitAffinities[ct.traitId] ?? 0;
        traitScore += mod * ct.strength;
      }
      factors.traits = Math.round(traitScore * 1000) / 1000;

      // 4. Learned preferences
      const actPref = prefMap.get(`activity:${act.id}`)?.score ?? 0;
      const destPref = prefMap.get(`destination:${destId}`)?.score ?? 0;
      const prefScore = actPref * 0.4 + destPref * 0.25;
      factors.preferences = Math.round(prefScore * 1000) / 1000;

      // 5. Location & Adventure alignment
      let contextScore = destId === ctx.currentDestination ? 0.18 : 0;
      if (ctx.activeAdventure && destId === ctx.activeAdventure.destinationId) {
        contextScore += 0.45;
      }
      if (ctx.world.timeOfDay === 'night' && act.id === 'quiet_nap') {
        contextScore += 0.35;
      }
      if (ctx.hasNearbyCompanions && act.id === 'socialize_greet') {
        contextScore += 0.25 * ctx.personality.sociability;
      }
      factors.context = Math.round(contextScore * 1000) / 1000;

      // 6. Novelty / anti-repetition penalty
      const repeatCount = recentActivityIds.filter((id) => id === act.id).length;
      const noveltyScore = repeatCount === 0 ? 0.14 : -0.18 * repeatCount;
      factors.novelty = Math.round(noveltyScore * 1000) / 1000;

      // 7. Bounded exploration noise
      const exploration = Math.round(rng.range(0, 0.12) * 1000) / 1000;
      factors.exploration = exploration;

      const totalScore =
        Math.round(
          (factors.needs +
            factors.personality +
            factors.traits +
            factors.preferences +
            factors.context +
            factors.novelty +
            factors.exploration) *
            1000,
        ) / 1000;

      candidates.push({
        activityId: act.id,
        destinationId: destId,
        eligible: true,
        totalScore,
        factors,
      });
    }
  }

  candidates.sort((a, b) => b.totalScore - a.totalScore);
  const top = candidates.find((c) => c.eligible);
  if (!top) {
    return {
      selectedActivity: ACTIVITIES.quiet_nap,
      selectedDestination: 'home',
      candidates,
    };
  }

  return {
    selectedActivity: ACTIVITIES[top.activityId],
    selectedDestination: top.destinationId,
    candidates: candidates.slice(0, 8), // Compact explainable trace
  };
}
