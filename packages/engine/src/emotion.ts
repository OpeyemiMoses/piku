import type {
  EmotionState,
  EmotionType,
  NeedsState,
  SemanticAnimationCue,
} from '@piku/shared';

const EMOTION_TO_CUE: Record<EmotionType, SemanticAnimationCue> = {
  happy: 'celebrate',
  excited: 'celebrate',
  curious: 'curious_reaction',
  lonely: 'idle',
  tired: 'sleep',
  frustrated: 'sad_reaction',
  affectionate: 'greet',
  nervous: 'curious_reaction',
  bored: 'idle',
  proud: 'celebrate',
  relaxed: 'idle',
  surprised: 'surprised_reaction',
};

export function createInitialEmotion(nowIso: string): EmotionState {
  return {
    primary: 'curious',
    secondary: 'happy',
    intensity: 0.72,
    triggerEventId: null,
    context: 'Freshly hatched and taking in the world for the first time.',
    expressionCue: 'curious_reaction',
    updatedAt: nowIso,
    decaysAt: new Date(new Date(nowIso).getTime() + 90 * 60_000).toISOString(),
  };
}

export function deriveEmotionFromContext(
  needs: NeedsState,
  trigger: {
    eventId: string | null;
    emotionHint?: EmotionType | null;
    context: string;
    intensity?: number;
  },
  nowIso: string,
): EmotionState {
  let primary: EmotionType = trigger.emotionHint ?? 'relaxed';
  let secondary: EmotionType | null = null;
  let intensity = trigger.intensity ?? 0.65;

  if (!trigger.emotionHint) {
    if (needs.energy < 30 || needs.rest < 30) {
      primary = 'tired';
      secondary = needs.comfort > 65 ? 'relaxed' : null;
      intensity = 0.7;
    } else if (needs.stimulation < 35) {
      primary = 'bored';
      secondary = 'curious';
      intensity = 0.55;
    } else if (needs.social < 32) {
      primary = 'lonely';
      intensity = 0.5;
    } else if (needs.hunger > 70 && needs.comfort > 70 && needs.stimulation > 65) {
      primary = 'happy';
      secondary = 'relaxed';
      intensity = 0.75;
    }
  } else if (needs.energy < 32 && primary !== 'tired') {
    // Support blended states such as tired-but-happy
    secondary = 'tired';
  }

  return {
    primary,
    secondary,
    intensity: Math.round(Math.max(0.2, Math.min(1, intensity)) * 100) / 100,
    triggerEventId: trigger.eventId,
    context: trigger.context,
    expressionCue: EMOTION_TO_CUE[primary],
    updatedAt: nowIso,
    decaysAt: new Date(new Date(nowIso).getTime() + 90 * 60_000).toISOString(),
  };
}
