import type { NeedsState } from '@piku/shared';

// Offline decay never drops a need below SAFE_OFFLINE_FLOOR (no guilt or suffering mechanics)
export const SAFE_OFFLINE_FLOOR = 18;

export function clampNeed(value: number, floor = 0): number {
  return Math.round(Math.max(floor, Math.min(100, value)) * 10) / 10;
}

export function createInitialNeeds(): NeedsState {
  return {
    hunger: 78,
    energy: 85,
    comfort: 82,
    social: 72,
    stimulation: 75,
    rest: 84,
  };
}

export function applyNeedDecay(needs: NeedsState, elapsedMinutes: number): NeedsState {
  const hours = Math.min(elapsedMinutes / 60, 4); // Bounded per cycle
  return {
    hunger: clampNeed(needs.hunger - hours * 5.5, SAFE_OFFLINE_FLOOR),
    energy: clampNeed(needs.energy - hours * 4.5, SAFE_OFFLINE_FLOOR),
    comfort: clampNeed(needs.comfort - hours * 2.5, SAFE_OFFLINE_FLOOR),
    social: clampNeed(needs.social - hours * 3.5, SAFE_OFFLINE_FLOOR),
    stimulation: clampNeed(needs.stimulation - hours * 5.0, SAFE_OFFLINE_FLOOR),
    rest: clampNeed(needs.rest - hours * 4.0, SAFE_OFFLINE_FLOOR),
  };
}

export function applyNeedEffects(needs: NeedsState, effects: Partial<NeedsState>): NeedsState {
  return {
    hunger: clampNeed(needs.hunger + (effects.hunger ?? 0), 5),
    energy: clampNeed(needs.energy + (effects.energy ?? 0), 5),
    comfort: clampNeed(needs.comfort + (effects.comfort ?? 0), 5),
    social: clampNeed(needs.social + (effects.social ?? 0), 5),
    stimulation: clampNeed(needs.stimulation + (effects.stimulation ?? 0), 5),
    rest: clampNeed(needs.rest + (effects.rest ?? 0), 5),
  };
}
