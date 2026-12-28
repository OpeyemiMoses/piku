import type {
  CompanionEvent,
  EmotionType,
  MemoryCategory,
  MemoryRecord,
  PreferenceRecord,
} from '@piku/shared';

export function computeMemoryImportance(event: CompanionEvent, isNovel: boolean): number {
  let score = event.importanceHint;
  if (isNovel) score += 0.22;
  if (event.type === 'COMPANION_HATCHED' || event.type === 'RELATIONSHIP_MILESTONE' || event.type === 'TRAIT_ACQUIRED') {
    score = Math.max(score, 0.92);
  }
  if (event.type === 'ADVENTURE_COMPLETED' || event.type === 'SOCIAL_ENCOUNTER' || event.type === 'ITEM_DISCOVERED') {
    score = Math.max(score, 0.68);
  }
  if (event.actor === 'player') {
    score += 0.08;
  }
  return Math.round(Math.max(0.1, Math.min(1, score)) * 1000) / 1000;
}

export function deriveMemoryCategory(event: CompanionEvent): MemoryCategory {
  if (event.type === 'SOCIAL_ENCOUNTER' || event.type === 'RELATIONSHIP_MILESTONE') return 'social';
  if (event.type === 'ADVENTURE_COMPLETED' || event.type === 'ITEM_DISCOVERED') return 'world';
  if (event.type === 'PLAYER_CARE' || event.type === 'PLAYER_PLAY' || event.type === 'COMPANION_HATCHED') {
    return 'personal';
  }
  return 'preference';
}

export function shouldFormLongTermMemory(event: CompanionEvent, importance: number): boolean {
  if (event.type === 'COMPANION_HATCHED' || event.type === 'SOCIAL_ENCOUNTER' || event.type === 'ADVENTURE_COMPLETED' || event.type === 'ITEM_DISCOVERED' || event.type === 'RELATIONSHIP_MILESTONE' || event.type === 'TRAIT_ACQUIRED') {
    return true;
  }
  return importance >= 0.45;
}

export function buildMemoryRecord(
  id: string,
  event: CompanionEvent,
  emotionalContext: EmotionType,
  isNovel: boolean,
): MemoryRecord {
  const importance = computeMemoryImportance(event, isNovel);
  const category = deriveMemoryCategory(event);
  const participants = Array.isArray(event.facts.participants)
    ? (event.facts.participants as string[])
    : [];
  const tags = [
    event.type.toLowerCase(),
    event.destinationId,
    ...(event.activityId ? [event.activityId] : []),
    ...participants.map((p) => p.toLowerCase()),
  ];

  return {
    id,
    companionId: event.companionId,
    category,
    sourceEventIds: [event.id],
    occurredAt: event.occurredAt,
    participants,
    destinationId: event.destinationId,
    summary: event.summary,
    emotionalContext,
    importance,
    confidence: 0.95,
    tags: Array.from(new Set(tags)),
    privacyScope: category === 'social' ? 'shared_encounter' : 'owner_private',
    retentionClass: importance >= 0.85 ? 'milestone' : importance >= 0.5 ? 'standard' : 'transient',
    createdAt: event.createdAt,
  };
}

export function retrieveRelevantMemories(
  memories: MemoryRecord[],
  queryText: string,
  options: {
    limit?: number;
    includePrivate?: boolean;
    categories?: MemoryCategory[];
  } = {},
): MemoryRecord[] {
  const limit = options.limit ?? 6;
  const includePrivate = options.includePrivate ?? true;
  const tokens = queryText
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length >= 3);

  const filtered = memories.filter((m) => {
    if (!includePrivate && m.privacyScope === 'owner_private') return false;
    if (options.categories && !options.categories.includes(m.category)) return false;
    return true;
  });

  const scored = filtered.map((m) => {
    const haystack = `${m.summary} ${m.tags.join(' ')} ${m.destinationId ?? ''} ${m.participants.join(' ')}`.toLowerCase();
    let keywordHits = 0;
    for (const tok of tokens) {
      if (haystack.includes(tok)) keywordHits += 1;
    }
    const recencyHours = Math.max(
      0,
      (Date.now() - new Date(m.occurredAt).getTime()) / 3_600_000,
    );
    const recencyBoost = 1 / (1 + recencyHours / 48);
    const score = m.importance * 0.5 + recencyBoost * 0.25 + Math.min(1, keywordHits * 0.35) * 0.45;
    return { memory: m, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.memory);
}

export function updatePreferenceScore(
  existing: PreferenceRecord | null,
  params: {
    id: string;
    companionId: string;
    domain: PreferenceRecord['domain'];
    targetId: string;
    delta: number;
    nowIso: string;
  },
): PreferenceRecord {
  if (!existing) {
    return {
      id: params.id,
      companionId: params.companionId,
      domain: params.domain,
      targetId: params.targetId,
      score: Math.round(Math.max(-1, Math.min(1, params.delta)) * 1000) / 1000,
      confidence: 0.35,
      evidenceCount: 1,
      lastReinforcedAt: params.nowIso,
    };
  }
  const nextCount = existing.evidenceCount + 1;
  const nextScore = Math.max(-1, Math.min(1, existing.score + params.delta * 0.45));
  const nextConfidence = Math.min(0.98, existing.confidence + 0.12);
  return {
    ...existing,
    score: Math.round(nextScore * 1000) / 1000,
    confidence: Math.round(nextConfidence * 1000) / 1000,
    evidenceCount: nextCount,
    lastReinforcedAt: params.nowIso,
  };
}
