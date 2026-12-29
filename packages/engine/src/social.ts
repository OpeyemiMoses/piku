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

  const familiarPhrases: Record<CompanionEncounter['outcome'], string[]> = {
    warm: [
      `caught up with ${params.companionBName} at ${params.destinationName} over a relaxed chat`,
      `spotted ${params.companionBName} at ${params.destinationName} and spent a cozy moment catching up`,
      `crossed paths with ${params.companionBName} at ${params.destinationName} and traded stories from the day`,
      `hung out with ${params.companionBName} at ${params.destinationName} and enjoyed some easygoing company`,
    ],
    playful: [
      `bumped into ${params.companionBName} at ${params.destinationName} and goofed around together`,
      `found ${params.companionBName} at ${params.destinationName} and turned the afternoon into a mini game`,
      `met ${params.companionBName} at ${params.destinationName} and traded playful antics along the way`,
      `laughed and raced around ${params.destinationName} with ${params.companionBName}`,
    ],
    curious: [
      `wandered ${params.destinationName} alongside ${params.companionBName}, pointing out neat details`,
      `compared little discoveries with ${params.companionBName} while exploring ${params.destinationName}`,
      `teamed up with ${params.companionBName} at ${params.destinationName} to inspect the sights nearby`,
    ],
    shy: [
      `shared a quiet, friendly wave with ${params.companionBName} across ${params.destinationName}`,
      `sat peacefully near ${params.companionBName} at ${params.destinationName} for a calm breather`,
    ],
  };

  const firstTimePhrases: Record<CompanionEncounter['outcome'], string[]> = {
    warm: [
      `met ${params.companionBName} for the first time at ${params.destinationName} and hit it off right away`,
      `introduced themselves to ${params.companionBName} at ${params.destinationName} and had a sweet chat`,
    ],
    playful: [
      `met ${params.companionBName} at ${params.destinationName} and quickly started playing together`,
      `made a new friend in ${params.companionBName} at ${params.destinationName} over some lighthearted fun`,
    ],
    curious: [
      `met ${params.companionBName} at ${params.destinationName} and curiously compared notes about the place`,
      `ran into ${params.companionBName} at ${params.destinationName} and explored a corner of it together`,
    ],
    shy: [
      `noticed ${params.companionBName} at ${params.destinationName} and offered a gentle, polite wave`,
      `exchanged a shy little hello with ${params.companionBName} at ${params.destinationName}`,
    ],
  };

  const pool = params.priorSharedCount > 0 ? familiarPhrases[outcome] : firstTimePhrases[outcome];
  const chosenClause = pool[Math.floor(rng.next() * pool.length) % pool.length];
  const summary = `${params.companionAName} ${chosenClause}.`;

  return {
    outcome,
    familiarityDelta,
    comfortDelta,
    summary,
  };
}
