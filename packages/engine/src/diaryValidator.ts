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

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickFrom<T>(list: T[], seed: number): T {
  return list[Math.abs(seed) % list.length];
}

const RANDOM_OPENINGS = [
  'Just got back and kicked my paws up, what a nice stretch of the day.',
  'Quick note before I forget how good earlier felt.',
  'Honestly, today had such an easygoing rhythm to it.',
  'Still smiling to myself thinking back on what I got up to.',
  'Grabbed my pen while everything from earlier is still fresh.',
  'Not gonna lie, today turned out way nicer than I expected.',
  'Funny how small little moments end up being the best part of a day.',
  'You know those days where you just wander and see what happens?',
  'Settling in for a breather and jotting down a few highlights.',
  'Had one of those really cozy, unhurried afternoons.',
  'Popped my notebook open because earlier actually made me grin.',
  'Took things at my own pace for a bit and loved every minute of it.',
  'Little update from my corner of the world:',
  'Honestly, I really needed a chill day like this.',
  'Before the day slips away, wanted to save a few memories here.',
  'Kind of a sweet, mellow one today.',
  'My paws are pleasantly tired after bouncing around out there.',
  'Felt like exploring somewhere fresh today, and I am so glad I went.',
  'Tucked a fresh page open while the memories are still warm.',
  'Every time I step outside lately, something unexpected catches my eye.',
];

const RANDOM_CLOSINGS = [
  'Definitely going back again soon.',
  'Gonna rest my paws for a bit now.',
  'All in all, a really good one.',
  'Glad I took a minute to write this down.',
  'Cannot wait to catch up next time we hang out.',
  'Feeling pretty content right about now.',
  'Curious to see where tomorrow takes me.',
  'Already wondering which spot I should wander to next.',
  'Saving the rest of my energy for our next outing together.',
  'Funny how quickly a little wander lifts my whole mood.',
  '',
];

const ACTIVITY_VERBS = [
  'spent a little while trying out',
  'got completely into',
  'passed some easy time with',
  'ended up enjoying',
  'wandered over for',
  'stayed a while to enjoy',
  'took my time with',
];

const DISCOVERY_VERBS = [
  'spotted',
  'came across',
  'tucked away',
  'picked up',
  'stumbled onto',
];

const TRANSITIONS = [
  'While I was around there, I',
  'A bit later, I',
  'Before heading off, I',
  'After that, I',
  'Along the way, I',
  'I also',
];

function stripRepeatedDestination(text: string, destName: string): string {
  const escapedDest = destName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text
    .replace(new RegExp(`\\s+(?:at|in|around|near)\\s+${escapedDest}(?=[.,!?;:]|$)`, 'gi'), '')
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function rewriteFactNaturally(params: {
  event: CompanionEvent;
  companionName: string;
  mentionedDestinations: Set<string>;
  sentenceIdx: number;
  seed: number;
}): string {
  const { event, companionName, mentionedDestinations, sentenceIdx, seed } = params;
  const escaped = companionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const destName = DESTINATIONS[event.destinationId]?.name ?? event.destinationId;
  const alreadyMentionedHere = mentionedDestinations.has(destName.toLowerCase());
  mentionedDestinations.add(destName.toLowerCase());

  let line = event.summary.trim();

  // Pattern 1: "<Name> chose "<Activity>" at <Place>." -> vivid conversational prose using activity description & landmark!
  const choseMatch = line.match(new RegExp(`^${escaped}\\s+chose\\s+"([^"]+)"\\s+(?:at|in)\\s+(.+?)[.!]?$`, 'i'));
  if (choseMatch) {
    const actPhrase = choseMatch[1].trim().toLowerCase();
    const facts = event.facts as Record<string, unknown> | undefined;
    const rawDesc = typeof facts?.activityDescription === 'string' ? facts.activityDescription.trim() : '';
    const landmark = typeof facts?.landmark === 'string' && facts.landmark.trim() ? facts.landmark.trim() : null;
    const lead = sentenceIdx === 0 ? 'I' : pickFrom(TRANSITIONS, seed + sentenceIdx * 11);
    const placeSuffix = alreadyMentionedHere ? '' : ` at ${destName}`;

    if (rawDesc.length > 12) {
      const cleanDesc = rawDesc
        .replace(/[.!]+$/, '')
        .replace(/^[A-Z]/, (ch) => ch.toLowerCase());
      const style = Math.abs(seed + sentenceIdx * 19) % 3;
      if (style === 0 && landmark) {
        return `${lead} stopped by the ${landmark}${placeSuffix} to ${cleanDesc}.`;
      }
      if (style === 1) {
        return `${lead} headed over${placeSuffix} to ${cleanDesc}.`;
      }
      return `${lead} ${pickFrom(ACTIVITY_VERBS, seed + sentenceIdx * 7)} ${actPhrase}${placeSuffix}, taking a moment to ${cleanDesc}.`;
    }

    const verb = pickFrom(ACTIVITY_VERBS, seed + sentenceIdx * 7);
    const spotBit = landmark && Math.abs(seed + sentenceIdx) % 2 === 0 ? ` near the ${landmark}` : '';
    return `${lead} ${verb} ${actPhrase}${spotBit}${placeSuffix}.`;
  }

  // Pattern 2: "<Name> discovered <Item> at <Place>." -> natural varied discovery sentence!
  const discMatch = line.match(new RegExp(`^${escaped}\\s+discovered\\s+(.+?)(?:\\s+(?:at|in)\\s+${destName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})?[.!]?$`, 'i'));
  if (discMatch) {
    const thing = discMatch[1].trim().replace(/[.!]+$/, '');
    const verb = pickFrom(DISCOVERY_VERBS, seed + sentenceIdx * 13);
    const lead = sentenceIdx === 0 ? 'I' : pickFrom(TRANSITIONS, seed + sentenceIdx * 5);
    const placeSuffix = alreadyMentionedHere ? '' : ` around ${destName}`;
    return `${lead} ${verb} ${thing}${placeSuffix}!`;
  }

  // Pattern 3: Social encounter "<A> and <B> met at <Place>; ..."
  const encMatch = line.match(new RegExp(`^${escaped}\\s+and\\s+([^;]+?)\\s+met\\s+at\\s+([^;]+?)(?:;\\s*(.*))?$`, 'i'));
  if (encMatch) {
    const friend = encMatch[1].trim();
    const tail = (encMatch[3] || '').trim();
    const placeBit = alreadyMentionedHere ? '' : ` at ${destName}`;
    const tailClean = tail
      ? tail
          .replace(/\bthey shared\b/gi, 'we had')
          .replace(/\bthey\b/gi, 'we')
          .replace(/[.!]+$/, '')
      : 'we had a really easygoing chat';
    return `Ran into ${friend}${placeBit} and ${tailClean.charAt(0).toLowerCase()}${tailClean.slice(1)}.`;
  }

  // General first-person rewrite with redundant destination stripping
  line = line.replace(new RegExp(`^${escaped}\\s+wrapped up\\s+`, 'i'), 'I finished ');
  line = line.replace(new RegExp(`^${escaped}\\s+developed\\s+`, 'i'), 'I have been feeling more ');
  line = line.replace(new RegExp(`^${escaped}\\s+and\\s+`, 'i'), 'I hung out with ');
  line = line.replace(new RegExp(`^${escaped}\\s+introduced themselves to\\s+`, 'i'), 'I said hi to ');
  line = line.replace(new RegExp(`^${escaped}\\s+`, 'i'), 'I ');
  // Remove quotes around system activity titles if any remain
  line = line.replace(/"([^"]+)"/g, (_, inner: string) => inner.toLowerCase());

  if (alreadyMentionedHere) {
    line = stripRepeatedDestination(line, destName);
  }
  if (!/[.!?]$/.test(line)) line += '.';
  return line;
}

export function buildVerifiedFallbackDiary(params: {
  companionName: string;
  personality: PersonalityDimensions;
  traits: CompanionTrait[];
  sourceEvents: CompanionEvent[];
}): { title: string; body: string; verifiedClaims: string[] } {
  const { companionName, sourceEvents } = params;
  const destinations = Array.from(
    new Set(sourceEvents.map((e) => DESTINATIONS[e.destinationId]?.name ?? e.destinationId)),
  );

  const seed = hashSeed(
    `${companionName}:${sourceEvents.map((e) => `${e.id}:${e.occurredAt}`).join('|')}`,
  );

  let includedSocial = 0;
  const seenKeys = new Set<string>();
  const filteredEvents = sourceEvents
    .filter((e) => {
      const facts = e.facts as Record<string, unknown> | undefined;
      if (
        facts &&
        typeof facts.otherCompanionName === 'string' &&
        facts.otherCompanionName.toLowerCase() === companionName.toLowerCase()
      ) {
        return false;
      }
      if (e.type === 'SOCIAL_ENCOUNTER') {
        if (includedSocial >= 1) return false;
        includedSocial++;
      }
      // Deduplicate repeated identical activities or summaries within the same journal entry
      const dedupeKey = `${e.type}:${e.activityId ?? ''}:${e.summary.trim().toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) return false;
      seenKeys.add(dedupeKey);
      return true;
    })
    .slice(0, 4);

  const mentionedDestinations = new Set<string>();
  const narrativeSentences = filteredEvents.map((ev, idx) =>
    rewriteFactNaturally({
      event: ev,
      companionName,
      mentionedDestinations,
      sentenceIdx: idx,
      seed,
    }),
  );

  const primaryDest = destinations[0] ?? 'Home Sanctuary';
  const weatherFact = sourceEvents
    .map((e) => {
      const f = e.facts as Record<string, unknown> | undefined;
      return typeof f?.weather === 'string' ? f.weather.toLowerCase().trim() : '';
    })
    .find((w) => w.length > 0 && w !== 'auto');

  const weatherSentenceMap: Record<string, string[]> = {
    rain: [
      'A gentle rain shower was falling while I was out, making everything smell fresh and cozy.',
      'Soft rain tapped lightly around me on the outing, which honestly made the whole walk extra peaceful.',
    ],
    rainy: [
      'A gentle rain shower was falling while I was out, making everything smell fresh and cozy.',
      'Soft rain tapped lightly around me on the outing, which honestly made the whole walk extra peaceful.',
    ],
    snow: [
      'Soft pastel snowflakes were drifting down the whole time I was out exploring.',
      'There was a gentle snowfall in the air today, turning every path into a cozy winter scene.',
    ],
    autumn: [
      'Golden autumn leaves were swirling on a crisp breeze while I wandered around.',
      'A breezy autumn sky drifted overhead with warm golden leaves floating past.',
    ],
    sunny: [
      'Warm golden sunshine followed me out the door and made the whole outing glow.',
      'The skies were bright and sunny today, perfect for taking my time outdoors.',
    ],
    breezy: [
      'A light, easygoing breeze swept through the paths while I stretched my paws outside.',
      'The air felt fresh and breezy out there, just right for a relaxed wander.',
    ],
    cloudy: [
      'Soft drifting clouds kept the day cool and mellow while I explored.',
      'A calm, overcast sky hung gently overhead and made wandering feel unhurried.',
    ],
    starry: [
      'Clear starry skies sparkled overhead while I took a quiet stroll.',
      'A soft starlit glow lit up the evening air during my wander.',
    ],
  };

  const weatherLine =
    weatherFact && weatherSentenceMap[weatherFact]
      ? pickFrom(weatherSentenceMap[weatherFact], seed + 41)
      : '';

  const discoveredItemName = sourceEvents
    .map((e) => {
      const f = e.facts as Record<string, unknown> | undefined;
      return typeof f?.itemName === 'string' && f.itemName.trim() ? f.itemName.trim() : null;
    })
    .find((n): n is string => Boolean(n));

  const titleOptions =
    destinations.length === 1
      ? [
          `A little wander around ${primaryDest}`,
          `Good vibes at ${primaryDest}`,
          `Quiet highlights from ${primaryDest}`,
          `Afternoon notes: ${primaryDest}`,
          `Easygoing moments at ${primaryDest}`,
          `Paws on the path at ${primaryDest}`,
          `Postcard memories from ${primaryDest}`,
          `Fresh air and small adventures at ${primaryDest}`,
          ...(discoveredItemName ? [`Found a ${discoveredItemName} at ${primaryDest}!`, `Lucky find: ${discoveredItemName}`] : []),
        ]
      : [
          `From ${destinations[0]} to ${destinations[1]}`,
          `Wandering between ${destinations[0]} & ${destinations[1]}`,
          `Notes from ${destinations[0]} and ${destinations[1]}`,
          `A full little loop out and about`,
          `Two stops today: ${destinations[0]} and ${destinations[1]}`,
          `Hopping across ${destinations[0]} and ${destinations[1]}`,
          ...(discoveredItemName ? [`A ${discoveredItemName} and a big day out`, `Out exploring: ${destinations[0]} to ${destinations[1]}`] : []),
        ];

  const title = pickFrom(titleOptions, seed + 3);
  const opening = pickFrom(RANDOM_OPENINGS, seed + 17);
  const closing = pickFrom(RANDOM_CLOSINGS, seed + 29);

  const mainNarrative = weatherLine
    ? `${weatherLine} ${narrativeSentences.join(' ')}`
    : narrativeSentences.join(' ');
  const paragraphs = [opening, mainNarrative];
  if (closing) paragraphs.push(closing);

  return {
    title,
    body: paragraphs.join('\n\n'),
    verifiedClaims: sourceEvents.map((e) => e.summary),
  };
}
