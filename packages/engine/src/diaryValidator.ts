import {
  DESTINATIONS,
  type CompanionEvent,
  type CompanionTrait,
  type DestinationId,
  type PersonalityDimensions,
} from '@piku/shared';

const FORBIDDEN_GUILT_PHRASES = [
  'abandoned',
  'starving',
  'suffering',
  'you never visit',
  'you forgot me',
  'left me alone to',
  'dying',
  'neglected me',
];

export interface DiaryValidationResult {
  valid: boolean;
  reasons: string[];
  verifiedClaims: string[];
}

export function validateDiaryAgainstEvents(
  title: string,
  body: string,
  sourceEvents: CompanionEvent[],
): DiaryValidationResult {
  const reasons: string[] = [];
  const combined = `${title} ${body}`.toLowerCase();

  if (sourceEvents.length === 0) {
    reasons.push('Diary entry has zero verified source events.');
  }
  if (body.trim().length < 25) {
    reasons.push('Diary body is too short.');
  }

  // Emotional safety check: no guilt or suffering language
  for (const phrase of FORBIDDEN_GUILT_PHRASES) {
    if (combined.includes(phrase)) {
      reasons.push(`Contains disallowed guilt/distress phrase: "${phrase}"`);
    }
  }

  // Fact check: ensure destinations mentioned in the diary actually appear in source events
  const eventDestinations = new Set<DestinationId>(sourceEvents.map((e) => e.destinationId));
  for (const dest of Object.values(DESTINATIONS)) {
    const destNameLower = dest.name.toLowerCase();
    if (combined.includes(destNameLower) && !eventDestinations.has(dest.id)) {
      reasons.push(`Mentions destination "${dest.name}" which is absent from source events.`);
    }
  }

  const verifiedClaims = sourceEvents.map((e) => e.summary);

  return {
    valid: reasons.length === 0,
    reasons,
    verifiedClaims,
  };
}

function rewriteFactAsFirstPerson(summary: string, companionName: string): string {
  const escaped = companionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let line = summary.trim();
  // Convert leading "<Name> ..." into warm first-person "I ..."
  line = line.replace(new RegExp(`^${escaped}\\s+chose\\s+"([^"]+)"\\s+at\\s+`, 'i'), 'I went to spend time on "$1" at ');
  line = line.replace(new RegExp(`^${escaped}\\s+discovered\\s+`, 'i'), 'I discovered ');
  line = line.replace(new RegExp(`^${escaped}\\s+wrapped up\\s+`, 'i'), 'I finished ');
  line = line.replace(new RegExp(`^${escaped}\\s+developed\\s+`, 'i'), 'I noticed I have been feeling more ');
  // Legacy encounter format "<A> and <B> met at <Dest>; ..." -> "I met up with <B> at <Dest>; ..."
  line = line.replace(new RegExp(`^${escaped}\\s+and\\s+([^;]+?)\\s+met\\s+at\\s+`, 'i'), 'I met up with $1 at ');
  line = line.replace(new RegExp(`^${escaped}\\s+and\\s+`, 'i'), 'I hung out with ');
  line = line.replace(new RegExp(`^${escaped}\\s+introduced themselves to\\s+`, 'i'), 'I introduced myself to ');
  line = line.replace(new RegExp(`^${escaped}\\s+`, 'i'), 'I ');
  return line;
}

export function buildVerifiedFallbackDiary(params: {
  companionName: string;
  personality: PersonalityDimensions;
  traits: CompanionTrait[];
  sourceEvents: CompanionEvent[];
}): { title: string; body: string; verifiedClaims: string[] } {
  const { companionName, personality, sourceEvents } = params;
  const destinations = Array.from(
    new Set(sourceEvents.map((e) => DESTINATIONS[e.destinationId]?.name ?? e.destinationId)),
  );
  const toneOpening =
    personality.curiosity >= 0.6
      ? 'Dear Diary, there was so much to notice today!'
      : personality.sociability >= 0.6
        ? 'Dear Diary, it felt really lovely being out and about today.'
        : 'Dear Diary, I took today at my own cozy pace.';

  let includedSocial = 0;
  const seenSummaries = new Set<string>();
  const narrativeSentences = sourceEvents
    .filter((e) => {
      const facts = e.facts as Record<string, unknown> | undefined;
      if (facts && typeof facts.otherCompanionName === 'string' && facts.otherCompanionName.toLowerCase() === companionName.toLowerCase()) {
        return false;
      }
      if (e.type === 'SOCIAL_ENCOUNTER') {
        if (includedSocial >= 1) return false;
        includedSocial++;
      }
      const norm = e.summary.trim().toLowerCase();
      if (seenSummaries.has(norm)) return false;
      seenSummaries.add(norm);
      return true;
    })
    .slice(0, 5)
    .map((e) => rewriteFactAsFirstPerson(e.summary, companionName));

  const title =
    destinations.length === 1
      ? `My time at ${destinations[0]}`
      : `Notes from ${destinations.slice(0, 2).join(' & ')}`;

  const body = [
    toneOpening,
    '',
    narrativeSentences.join(' '),
    '',
    `I can't wait to tell you all about it next time we hang out! - ${companionName}`,
  ].join('\n');

  return {
    title,
    body,
    verifiedClaims: sourceEvents.map((e) => e.summary),
  };
}
