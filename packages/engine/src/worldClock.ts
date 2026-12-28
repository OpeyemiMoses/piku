import type { SeasonType, TimeOfDay, WeatherType, WorldConditions } from '@piku/shared';
import { createSeededRng } from './rng.js';

export const MAX_SIMULATION_WINDOW_MINUTES = 240; // 4-hour bounded cap per cycle
export const MAX_STEPS_PER_CYCLE = 3;

export function deriveWorldConditions(simulationTimeIso: string): WorldConditions {
  const date = new Date(simulationTimeIso);
  const hour = date.getUTCHours();
  const month = date.getUTCMonth(); // 0..11
  const dayOfWeek = date.getUTCDay();

  let timeOfDay: TimeOfDay;
  if (hour >= 6 && hour < 12) timeOfDay = 'morning';
  else if (hour >= 12 && hour < 17) timeOfDay = 'afternoon';
  else if (hour >= 17 && hour < 21) timeOfDay = 'evening';
  else timeOfDay = 'night';

  let season: SeasonType;
  if (month >= 2 && month <= 4) season = 'spring';
  else if (month >= 5 && month <= 7) season = 'summer';
  else if (month >= 8 && month <= 10) season = 'autumn';
  else season = 'winter';

  const dayKey = `${date.getUTCFullYear()}-${month}-${date.getUTCDate()}-${Math.floor(hour / 6)}`;
  const rng = createSeededRng(`weather:${dayKey}`);
  const weathers: WeatherType[] =
    timeOfDay === 'night'
      ? ['starry', 'cloudy', 'breezy']
      : ['sunny', 'breezy', 'cloudy', 'rainy'];
  const weather = rng.pick(weathers);

  const activeWorldEvent =
    dayOfWeek === 6 ? 'Weekend Lantern Stroll' : dayOfWeek === 0 ? 'Sunbeam Picnic Day' : null;

  return {
    simulationTime: date.toISOString(),
    timeOfDay,
    dayOfWeek,
    weather,
    season,
    activeWorldEvent,
  };
}

export function computeBoundedSimulationPlan(
  lastSimulatedAtIso: string,
  targetTimeIso: string,
): {
  clampedElapsedMinutes: number;
  stepCount: number;
  minutesPerStep: number;
  nextSimulationTimeIso: string;
} {
  const startMs = new Date(lastSimulatedAtIso).getTime();
  const endMs = new Date(targetTimeIso).getTime();
  const rawMinutes = Math.max(0, Math.floor((endMs - startMs) / 60_000));
  const clampedElapsedMinutes = Math.min(rawMinutes, MAX_SIMULATION_WINDOW_MINUTES);

  if (clampedElapsedMinutes < 5) {
    return {
      clampedElapsedMinutes,
      stepCount: 0,
      minutesPerStep: 0,
      nextSimulationTimeIso: new Date(startMs + clampedElapsedMinutes * 60_000).toISOString(),
    };
  }

  const stepCount = Math.min(MAX_STEPS_PER_CYCLE, Math.max(1, Math.floor(clampedElapsedMinutes / 45)));
  const minutesPerStep = Math.floor(clampedElapsedMinutes / stepCount);
  const nextSimulationTimeIso = new Date(startMs + clampedElapsedMinutes * 60_000).toISOString();

  return {
    clampedElapsedMinutes,
    stepCount,
    minutesPerStep,
    nextSimulationTimeIso,
  };
}
