import {
  TRAIT_CATALOGUE,
  type CompanionEvent,
  type CompanionTrait,
  type PersonalityDimensions,
  type TraitId,
} from '@piku/shared';
import { createSeededRng } from './rng.js';

function clamp01(v: number): number {
  return Math.round(Math.max(0.05, Math.min(0.95, v)) * 1000) / 1000;
}

export function generateInitialPersonality(seed: string): PersonalityDimensions {
  const rng = createSeededRng(`personality:${seed}`);
  // Balanced initial range (0.30..0.70) so no companion starts objectively better
  return {
    sociability: clamp01(rng.range(0.3, 0.7)),
    curiosity: clamp01(rng.range(0.3, 0.7)),
    energy: clamp01(rng.range(0.3, 0.7)),
    affection: clamp01(rng.range(0.35, 0.7)),
    independence: clamp01(rng.range(0.3, 0.7)),
  };
}

export interface PersonalityUpdateTrace {
  previous: PersonalityDimensions;
  next: PersonalityDimensions;
  deltas: Partial<Record<keyof PersonalityDimensions, number>>;
  reason: string;
}

export function updatePersonalityFromExperience(
  current: PersonalityDimensions,
  affinities: Partial<Record<keyof PersonalityDimensions, number>>,
  options: {
    autonomous: boolean;
    playerEncouraged: boolean;
    positiveOutcome: boolean;
    reason: string;
  },
): PersonalityUpdateTrace {
  const baseStep = 0.018;
  const multiplier =
    (options.autonomous ? 1.15 : 1.0) *
    (options.playerEncouraged ? 1.2 : 1.0) *
    (options.positiveOutcome ? 1.0 : -0.35);

  const next: PersonalityDimensions = { ...current };
  const deltas: Partial<Record<keyof PersonalityDimensions, number>> = {};

  for (const key of Object.keys(affinities) as (keyof PersonalityDimensions)[]) {
    const weight = affinities[key] ?? 0;
    if (weight === 0) continue;
    // Diminishing returns near extremes
    const distanceFromEdge = weight > 0 ? 1 - current[key] : current[key];
    const delta = Math.round(weight * baseStep * multiplier * (0.4 + 0.6 * distanceFromEdge) * 1000) / 1000;
    next[key] = clamp01(current[key] + delta);
    if (delta !== 0) {
      deltas[key] = delta;
    }
  }

  return { previous: current, next, deltas, reason: options.reason };
}

export function evaluateAcquiredTraits(
  existingTraits: CompanionTrait[],
  personality: PersonalityDimensions,
  recentEvents: CompanionEvent[],
  nowIso: string,
): { traits: CompanionTrait[]; newlyAcquired: TraitId[] } {
  const traitMap = new Map<TraitId, CompanionTrait>(
    existingTraits.map((t) => [t.traitId, { ...t, sourceEventIds: [...t.sourceEventIds] }]),
  );
  const newlyAcquired: TraitId[] = [];

  for (const def of Object.values(TRAIT_CATALOGUE)) {
    const matchingEvents = recentEvents.filter(
      (ev) => ev.activityId !== null && def.relatedActivities.includes(ev.activityId),
    );
    const evidenceCount = matchingEvents.length;

    // Dimension alignment score (0..1)
    let dimScore = 0.5;
    let weightSum = 0;
    for (const [dim, w] of Object.entries(def.dimensionWeights) as [keyof PersonalityDimensions, number][]) {
      const val = w >= 0 ? personality[dim] : 1 - personality[dim];
      dimScore += (val - 0.5) * Math.abs(w);
      weightSum += Math.abs(w);
    }
    const normalizedDim = Math.max(0, Math.min(1, weightSum > 0 ? dimScore : 0.5));
    const evidenceFactor = Math.min(1, evidenceCount / Math.max(1, def.evidenceThreshold));
    const confidence = Math.round((0.55 * evidenceFactor + 0.45 * normalizedDim) * 1000) / 1000;

    // Check conflicts with already-strong traits
    const hasStrongConflict = def.conflictingTraits.some((conflictId) => {
      const existing = traitMap.get(conflictId);
      return existing && existing.strength >= 0.65;
    });

    const existing = traitMap.get(def.id);
    if (existing) {
      if (evidenceCount > 0) {
        existing.evidenceCount = Math.max(existing.evidenceCount, evidenceCount);
        existing.confidence = Math.max(existing.confidence, confidence);
        existing.strength = Math.min(1, Math.round((existing.strength + 0.04) * 1000) / 1000);
        const mergedIds = new Set([...existing.sourceEventIds, ...matchingEvents.map((e) => e.id)]);
        existing.sourceEventIds = Array.from(mergedIds).slice(-12);
        existing.updatedAt = nowIso;
      }
    } else if (
      !hasStrongConflict &&
      evidenceCount >= def.evidenceThreshold &&
      confidence >= def.confidenceThreshold
    ) {
      traitMap.set(def.id, {
        traitId: def.id,
        strength: Math.round((0.45 + 0.35 * confidence) * 1000) / 1000,
        confidence,
        evidenceCount,
        sourceEventIds: matchingEvents.slice(-8).map((e) => e.id),
        acquiredAt: nowIso,
        updatedAt: nowIso,
      });
      newlyAcquired.push(def.id);
    }
  }

  return {
    traits: Array.from(traitMap.values()).sort((a, b) => b.strength - a.strength),
    newlyAcquired,
  };
}

export function describePersonality(
  dims: PersonalityDimensions,
  traits: CompanionTrait[],
): string[] {
  const lines: string[] = [];
  if (dims.sociability >= 0.62) lines.push('Enjoys meeting other companions and sharing lively moments.');
  else if (dims.sociability <= 0.38) lines.push('Prefers gentle, low-key company and familiar faces.');
  else lines.push('Comfortable balancing friendly visits with quiet solo time.');

  if (dims.curiosity >= 0.62) lines.push('Eagerly investigates new trails, trinkets, and unfamiliar corners.');
  else if (dims.curiosity <= 0.38) lines.push('Finds comfort in cozy routines and well-loved spots.');

  if (dims.energy >= 0.62) lines.push('Full of bounce and drawn to active games and outings.');
  else if (dims.energy <= 0.38) lines.push('Appreciates unhurried naps, warm drinks, and calm afternoons.');

  if (dims.affection >= 0.62) lines.push('Warm and expressive toward its caretaker and close friends.');
  if (dims.independence >= 0.62) lines.push('Confident making its own plans when exploring.');

  if (traits.length > 0) {
    const names = traits.slice(0, 4).map((t) => TRAIT_CATALOGUE[t.traitId]?.displayName ?? t.traitId);
    lines.push(`Emerging traits: ${names.join(', ')}.`);
  }
  return lines;
}
