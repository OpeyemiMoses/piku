import type {
  CompanionEncounter,
  PersonalityDimensions,
  RelationshipStage,
} from '@piku/shared';
import { createSeededRng } from './rng.js';

export function deriveRelationshipStage(
  familiarity: number,
  comfort: number,
  sharedExperiences: number,
): RelationshipStage {
  if (sharedExperiences >= 10 && familiarity >= 75 && comfort >= 70) return 'close_friend';
  if (sharedExperiences >= 5 && familiarity >= 50 && comfort >= 55) return 'friend';
  if (sharedExperiences >= 3 && familiarity >= 30) return 'familiar';
  if (sharedExperiences >= 1 && familiarity >= 10) return 'acquaintance';
  return 'stranger';
}

export function resolveEncounterOutcome(params: {
  seed: string;
  companionAName: string;
  companionBName: string;
  personalityA: PersonalityDimensions;
  personalityB: PersonalityDimensions;
  destinationName: string;
  priorSharedCount: number;
}): {
  outcome: CompanionEncounter['outcome'];
  familiarityDelta: number;
  comfortDelta: number;
  summary: string;
} {
  const rng = createSeededRng(params.seed);
  const avgSociability = (params.personalityA.sociability + params.personalityB.sociability) / 2;
  const avgEnergy = (params.personalityA.energy + params.personalityB.energy) / 2;

  let outcome: CompanionEncounter['outcome'];
  if (avgSociability < 0.42 && params.priorSharedCount === 0) {
    outcome = 'shy';
  } else if (avgEnergy >= 0.6 && rng.next() > 0.35) {
    outcome = 'playful';
  } else if (avgSociability >= 0.55) {
    outcome = 'warm';
  } else {
    outcome = 'curious';
  }

  const familiarityDelta = outcome === 'shy' ? 10 : outcome === 'warm' || outcome === 'playful' ? 16 : 13;
  const comfortDelta = outcome === 'shy' ? 6 : outcome === 'warm' ? 14 : 11;

  const verbMap: Record<CompanionEncounter['outcome'], string> = {
    warm: 'shared a warm, easygoing chat',
    playful: 'played together and traded cheerful antics',
    curious: 'compared notes and explored nearby sights together',
    shy: 'exchanged a gentle, polite wave from a comfortable distance',
  };

  const recognition =
    params.priorSharedCount > 0 ? 'recognizing a familiar friend, ' : '';

  const summary = `${params.companionAName} and ${params.companionBName} met at ${params.destinationName}; ${recognition}they ${verbMap[outcome]}.`;

  return {
    outcome,
    familiarityDelta,
    comfortDelta,
    summary,
  };
}
