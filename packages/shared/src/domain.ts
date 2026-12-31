export type EggStatus =
  | 'RECEIVED'
  | 'INCUBATING'
  | 'READY_TO_HATCH'
  | 'HATCHING'
  | 'HATCHED'
  | 'PAUSED'
  | 'RECOVERY_REQUIRED';

export interface EggRecord {
  id: string;
  ownerUserId: string;
  status: EggStatus;
  incubationProgress: number; // 0..100
  personalitySeed: string;
  speciesId: string;
  assetId: string;
  lineage: string;
  interactionCount: number;
  hatchedCompanionId: string | null;
  createdAt: string;
  updatedAt: string;
  hatchedAt: string | null;
}

export interface NeedsState {
  hunger: number;      // 0..100 (100 = well fed)
  energy: number;      // 0..100 (100 = fully rested)
  comfort: number;     // 0..100
  social: number;      // 0..100
  stimulation: number; // 0..100
  rest: number;        // 0..100
}

export interface PersonalityDimensions {
  sociability: number;  // 0..1
  curiosity: number;    // 0..1
  energy: number;       // 0..1
  affection: number;    // 0..1
  independence: number; // 0..1
}

export type TraitId =
  | 'foodie'
  | 'adventurous'
  | 'playful'
  | 'shy'
  | 'mischievous'
  | 'fashion_conscious'
  | 'artistic'
  | 'competitive'
  | 'curious'
  | 'affectionate'
  | 'independent'
  | 'social'
  | 'collector'
  | 'nature_loving'
  | 'relaxed'
  | 'brave'
  | 'introverted'
  | 'energetic';

export interface TraitDefinition {
  id: TraitId;
  displayName: string;
  description: string;
  relatedActivities: string[];
  dimensionWeights: Partial<Record<keyof PersonalityDimensions, number>>;
  evidenceThreshold: number;
  confidenceThreshold: number;
  decayPerWeek: number;
  compatibleTraits: TraitId[];
  conflictingTraits: TraitId[];
  activityModifiers: Record<string, number>;
  version: number;
}

export interface CompanionTrait {
  traitId: TraitId;
  strength: number;   // 0..1
  confidence: number; // 0..1
  evidenceCount: number;
  sourceEventIds: string[];
  acquiredAt: string;
  updatedAt: string;
}

export type EmotionType =
  | 'happy'
  | 'excited'
  | 'curious'
  | 'lonely'
  | 'tired'
  | 'frustrated'
  | 'affectionate'
  | 'nervous'
  | 'bored'
  | 'proud'
  | 'relaxed'
  | 'surprised';

export type SemanticAnimationCue =
  | 'idle'
  | 'walk'
  | 'run'
  | 'eat'
  | 'sleep'
  | 'play'
  | 'greet'
  | 'celebrate'
  | 'curious_reaction'
  | 'sad_reaction'
  | 'surprised_reaction';

export interface EmotionState {
  primary: EmotionType;
  secondary: EmotionType | null;
  intensity: number; // 0..1
  triggerEventId: string | null;
  context: string;
  expressionCue: SemanticAnimationCue;
  updatedAt: string;
  decaysAt: string;
}

export interface PreferenceRecord {
  id: string;
  companionId: string;
  domain: 'food' | 'activity' | 'destination' | 'companion' | 'item';
  targetId: string;
  score: number;      // -1..1
  confidence: number; // 0..1
  evidenceCount: number;
  lastReinforcedAt: string;
}

export interface HabitRecord {
  id: string;
  companionId: string;
  activityId: string;
  destinationId: DestinationId;
  preferredTimeOfDay: TimeOfDay;
  strength: number; // 0..1
  occurrences: number;
  updatedAt: string;
}

export type DestinationId =
  | 'home'
  | 'park'
  | 'cafe'
  | 'forest'
  | 'beach'
  | 'city'
  | 'arcade'
  | 'marketplace'
  | 'hotsprings'
  | 'crystal_cave'
  | 'floating_ruins'
  | 'bakery_interior'
  | 'observatory';

export type GrowthStage = 'baby' | 'sprout' | 'grown' | 'radiant';
export type HomeZoneId = 'room' | 'yard';
export type FestivalSeasonId =
  | 'auto'
  | 'spring_easter'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'valentine';

export interface CraftRecipe {
  id: string;
  name: string;
  emoji: string;
  category: 'kitchen' | 'workshop';
  description: string;
  ingredients: Array<{ itemDefinitionId: string; quantity: number }>;
  outputItemDefinitionId: string;
  rewardXp: number;
}

export interface CompanionWish {
  id: string;
  companionId: string;
  wishDate: string;
  wishKey: string;
  title: string;
  description: string;
  category: 'care' | 'explore' | 'craft' | 'social';
  targetCount: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimedAt: string | null;
}

export interface TradeOfferRecord {
  id: string;
  fromCompanionId: string;
  fromCompanionName?: string;
  toCompanionId: string;
  toCompanionName?: string;
  offerItemDefId: string | null;
  offerCoins: number;
  requestItemDefId: string;
  note: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
  createdAt: string;
  respondedAt: string | null;
}

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';
export type WeatherType = 'sunny' | 'breezy' | 'rainy' | 'cloudy' | 'starry';
export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';

export interface WorldConditions {
  simulationTime: string;
  timeOfDay: TimeOfDay;
  dayOfWeek: number; // 0..6
  weather: WeatherType;
  season: SeasonType;
  activeWorldEvent: string | null;
}

export interface DestinationDefinition {
  id: DestinationId;
  name: string;
  description: string;
  environmentAssetId: string;
  availableActivityIds: string[];
  interactiveObjects: string[];
  collectibleItemIds: string[];
  socialEncounterChance: number; // 0..1
  isPublic: boolean;
}

export interface ActivityDefinition {
  id: string;
  name: string;
  description: string;
  eligibleDestinations: DestinationId[];
  durationMinutes: [number, number];
  needEffects: Partial<NeedsState>;
  requiredItemCategories?: ItemCategory[];
  preferredKitCategories?: KitCategory[];
  socialEligible: boolean;
  personalityAffinities: Partial<Record<keyof PersonalityDimensions, number>>;
  traitAffinities: Partial<Record<TraitId, number>>;
  rewardCollectibleIds?: string[];
  cooldownMinutes: number;
  animationCue: SemanticAnimationCue;
}

export type AdventureStatus =
  | 'PLANNED'
  | 'PREPARING'
  | 'IN_PROGRESS'
  | 'RESOLVING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'INTERRUPTED'
  | 'RECOVERY_REQUIRED';

export interface AdventureRecord {
  id: string;
  companionId: string;
  destinationId: DestinationId;
  initiatedBy: 'player' | 'companion';
  status: AdventureStatus;
  objective: string | null;
  kitId: string | null;
  equippedItemIds: string[];
  activitiesAttempted: string[];
  encounterIds: string[];
  discoveries: string[];
  rewards: string[];
  eventIds: string[];
  diaryEligible: boolean;
  startedAt: string;
  endsAt: string;
  completedAt: string | null;
}

export type MemoryCategory = 'personal' | 'social' | 'world' | 'preference';

export interface MemoryRecord {
  id: string;
  companionId: string;
  category: MemoryCategory;
  sourceEventIds: string[];
  occurredAt: string;
  participants: string[];
  destinationId: DestinationId | null;
  summary: string;
  emotionalContext: EmotionType;
  importance: number; // 0..1
  confidence: number; // 0..1
  tags: string[];
  privacyScope: 'owner_private' | 'shared_encounter';
  retentionClass: 'milestone' | 'standard' | 'transient';
  createdAt: string;
}

export interface CompanionEvent {
  id: string;
  companionId: string;
  type:
    | 'EGG_RECEIVED'
    | 'EGG_INTERACTION'
    | 'COMPANION_HATCHED'
    | 'PLAYER_CARE'
    | 'PLAYER_PLAY'
    | 'ACTIVITY_COMPLETED'
    | 'ADVENTURE_STARTED'
    | 'ADVENTURE_COMPLETED'
    | 'ITEM_DISCOVERED'
    | 'WORLD_ITEM_COLLECTED'
    | 'WORLD_ACTIVITY_COMPLETED'
    | 'ITEM_EQUIPPED'
    | 'SOCIAL_ENCOUNTER'
    | 'RELATIONSHIP_MILESTONE'
    | 'PERSONALITY_SHIFT'
    | 'TRAIT_ACQUIRED'
    | 'DIARY_CREATED'
    | 'CONVERSATION_TURN';
  actor: 'player' | 'companion' | 'world' | 'sprite_runtime';
  destinationId: DestinationId;
  activityId: string | null;
  summary: string;
  facts: Record<string, unknown>;
  emotionImpact: EmotionType | null;
  importanceHint: number; // 0..1
  idempotencyKey: string | null;
  occurredAt: string;
  simulationTime: string;
  createdAt: string;
}

export interface CandidateScore {
  activityId: string;
  destinationId: DestinationId;
  eligible: boolean;
  ineligibleReason?: string;
  totalScore: number;
  factors: Record<string, number>;
}

export interface DecisionTrace {
  id: string;
  companionId: string;
  jobId: string | null;
  ruleVersion: string;
  candidates: CandidateScore[];
  selectedActivityId: string;
  selectedDestinationId: DestinationId;
  outcomeEventId: string;
  createdAt: string;
}

export type KitCategory =
  | 'adventure'
  | 'exploration'
  | 'camping'
  | 'beach'
  | 'hiking'
  | 'sports'
  | 'play'
  | 'art_creativity'
  | 'photography'
  | 'travel'
  | 'seasonal'
  | 'social_event'
  | 'food_picnic'
  | 'weather'
  | 'special_discovery';

export type ItemCategory =
  | 'clothing'
  | 'shoes'
  | 'headwear'
  | 'accessory'
  | 'bag'
  | 'jewellery'
  | 'furniture'
  | 'decoration'
  | 'toy'
  | 'adventure_equipment'
  | 'collectible'
  | 'consumable'
  | 'special_event';

export type EquipmentSlot =
  | 'head'
  | 'body'
  | 'feet'
  | 'back'
  | 'accessory'
  | 'held';

export interface ItemDefinition {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  assetId: string;
  assetVersion: string;
  compatibleRigs: string[];
  slot: EquipmentSlot | null;
  attachmentPoint: string | null;
  rarity: 'common' | 'uncommon' | 'rare' | 'special';
  stackable: boolean;
  consumable: boolean;
  tradeable: boolean;
  kitIds: string[];
  foodPreferenceTag?: string;
  needBoost?: Partial<NeedsState>;
}

export interface InventoryItem {
  instanceId: string;
  companionId: string;
  itemDefinitionId: string;
  quantity: number;
  acquiredSource: string;
  acquiredAt: string;
  equippedSlot: EquipmentSlot | null;
}

export interface KitDefinition {
  id: string;
  name: string;
  category: KitCategory;
  description: string;
  itemDefinitionIds: string[];
  eligibleDestinations: DestinationId[];
  activityBonusIds: string[];
  discoveryBonusChance: number;
}

export interface HomePlacement {
  id: string;
  companionId: string;
  roomId: string;
  itemInstanceId: string;
  itemDefinitionId: string;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  scale: number;
  assetVersion: string;
  updatedAt: string;
}

export type PresenceVisibility = 'public' | 'friends' | 'private';

export type RelationshipStage =
  | 'stranger'
  | 'acquaintance'
  | 'familiar'
  | 'friend'
  | 'close_friend';

export type OutfitStateValue = 'bare' | 'hat' | 'top' | 'bottoms' | 'full';

export interface CompanionPresence {
  companionId: string;
  companionName: string;
  speciesId: string;
  activeOutfitState?: OutfitStateValue;
  destinationId: DestinationId;
  activityId: string | null;
  visibility: PresenceVisibility;
  availableForEncounter: boolean;
  updatedAt: string;
  ownerUserId?: string;
  ownerName?: string;
  ownerUsername?: string;
  petHandle?: string;
  isOnline?: boolean;
  isFriend?: boolean;
  liveX?: number | null;
  liveZ?: number | null;
  liveYaw?: number | null;
  animationClip?: string | null;
}

export interface CompanionRelationship {
  id: string;
  companionAId: string;
  companionBId: string;
  otherCompanionId: string;
  otherCompanionName: string;
  otherOwnerUserId?: string;
  otherOwnerName?: string;
  otherOwnerUsername?: string;
  otherPetHandle?: string;
  otherSpeciesId?: string;
  otherDestinationId?: DestinationId | null;
  otherIsOnline?: boolean;
  stage: RelationshipStage;
  familiarity: number; // 0..100
  comfort: number;     // 0..100
  sharedExperienceCount: number;
  positiveEvidence: number;
  negativeEvidence: number;
  lastEncounterAt: string | null;
  muted: boolean;
}

export interface CompanionEncounter {
  id: string;
  companionAId: string;
  companionBId: string;
  destinationId: DestinationId;
  activityId: string;
  outcome: 'warm' | 'playful' | 'curious' | 'shy';
  summary: string;
  eventAId: string;
  eventBId: string;
  occurredAt: string;
}

export interface DiaryEntry {
  id: string;
  companionId: string;
  entryType: 'daily' | 'adventure' | 'milestone';
  title: string;
  body: string;
  sourceEventIds: string[];
  verifiedClaims: string[];
  validationStatus: 'verified' | 'fallback_template';
  connectorUsed: string | null;
  periodStart: string;
  periodEnd: string;
  createdAt: string;
}

export interface ConversationMessage {
  id: string;
  companionId: string;
  role: 'player' | 'companion';
  content: string;
  referencedMemoryIds: string[];
  emotionAtTurn: EmotionType;
  connectorUsed: string | null;
  createdAt: string;
}

export type SimulationJobStatus =
  | 'QUEUED'
  | 'CLAIMED'
  | 'RUNNING'
  | 'COMMITTING'
  | 'COMPLETED'
  | 'RETRY_PENDING'
  | 'FAILED'
  | 'CANCELLED'
  | 'RECOVERY_REQUIRED';

export interface SimulationJob {
  id: string;
  companionId: string;
  spriteId: string;
  windowStart: string;
  windowEnd: string;
  idempotencyKey: string;
  attemptCount: number;
  status: SimulationJobStatus;
  errorMessage: string | null;
  eventsCreated: number;
  diaryEntryId: string | null;
  durationMs: number | null;
  createdAt: string;
  completedAt: string | null;
}

export interface RuntimeAssignment {
  id: string;
  companionId: string;
  spriteName: string;
  spriteId: string;
  mode: 'fly_sprite' | 'local_dev_fallback';
  status: 'provisioning' | 'ready' | 'sleeping' | 'running' | 'error';
  connectorProvider: string;
  connectorConnectionId: string | null;
  lastWokenAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export type ConnectorTaskType =
  | 'diary'
  | 'conversation'
  | 'memory_embed'
  | 'memory_upsert'
  | 'memory_search'
  | 'voice_stt'
  | 'voice_tts'
  | 'vault_sync'
  | 'vault_read'
  | 'auth_audit';

export interface ConnectorCallRecord {
  id: string;
  companionId: string;
  spriteId: string;
  provider: string;
  connectionId: string;
  taskType: ConnectorTaskType;
  gatewayUrl: string;
  model: string;
  status: 'success' | 'error' | 'fallback';
  latencyMs: number;
  tokenUsage: { prompt: number; completion: number; total: number } | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface SemanticMemoryHit {
  memoryId: string;
  summary: string;
  category: string;
  destinationId: string | null;
  emotionalContext: string | null;
  occurredAt: string;
  importance: number;
  score: number;
  source: 'pinecone' | 'local_semantic';
  tags: string[];
}

export interface MemoryPatternInsight {
  id: string;
  label: string;
  detail: string;
  count: number;
  category: string;
}

export interface PineconeMemoryStatus {
  configured: boolean;
  provider: 'pinecone';
  connectionId: string;
  indexName: string;
  embedModel: string;
  namespace: string;
  gatewayUrlPreview: string;
  totalMemories: number;
  syncedMemories: number;
  lastSyncedAt: string | null;
  patterns: MemoryPatternInsight[];
}

export type VoiceEmotion =
  | 'excited'
  | 'happy'
  | 'playful'
  | 'proud'
  | 'curious'
  | 'warm'
  | 'cozy'
  | 'sleepy'
  | 'tender'
  | 'festive';

export interface VoiceEmotionTone {
  emotion: VoiceEmotion;
  label: string;
  pitchDelta: number;
  rateScale: number;
  warmthDeltaDb: number;
  brightnessDeltaDb: number;
  lowpassHz: number | null;
  volumeScale: number;
  contourMode: 'rise' | 'bounce' | 'fall' | 'steady' | 'swell';
  inflectionCents: number;
}

export interface CompanionVoiceProfile {
  speciesSlug: string;
  personaName: string;
  voiceStyle: string;
  deepgramModel: string;
  pitchSemitones: number;
  speakingRate: number;
  formantBrightHz: number;
  warmthGainDb: number;
  airSparkleDb: number;
  chirpNotesHz: number[];
  chirpWave: 'sine' | 'triangle';
}

export interface DeepgramVoiceStatus {
  configured: boolean;
  provider: 'deepgram';
  connectionId: string;
  sttModel: string;
  gatewayUrlPreview: string;
  activeVoice: CompanionVoiceProfile;
  allVoices: CompanionVoiceProfile[];
}

export interface BoxVaultFileRecord {
  id: string;
  companionId: string;
  folder: 'Diaries' | 'Photos' | 'Mailbox' | 'Reading' | 'Chronicles' | 'Shared';
  fileName: string;
  boxFileId: string | null;
  sourceType:
    | 'diary'
    | 'photo'
    | 'caretaker_letter'
    | 'companion_reply'
    | 'reading_note'
    | 'field_report'
    | 'shared_almanac';
  sourceRefId: string | null;
  contentPreview: string;
  syncedToBox: boolean;
  readByCompanion: boolean;
  companionReaction: string | null;
  createdAt: string;
}

export interface BoxVaultStatus {
  configured: boolean;
  provider: 'box';
  connectionId: string;
  rootFolderName: string;
  vaultPath: string;
  gatewayUrlPreview: string;
  archivedDiaries: number;
  archivedPhotos: number;
  mailboxLetters: number;
  unreadLetters: number;
  lastSyncedAt: string | null;
  files: BoxVaultFileRecord[];
}

export interface WorkosAuditRecord {
  id: string;
  userId: string;
  companionId: string | null;
  action: string;
  actorType: 'caretaker' | 'sprite_agent';
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  workosEventId: string | null;
  status: 'recorded' | 'synced_workos' | 'fallback';
  createdAt: string;
}

export interface WorkosIdentityStatus {
  configured: boolean;
  provider: 'workos';
  clientId: string;
  organizationId: string | null;
  redirectUri: string;
  authKitUrl: string | null;
  linkedWorkosUserId: string | null;
  authProvider: 'local' | 'workos_authkit';
  agentBlueprint: {
    blueprintId: string;
    spriteId: string;
    delegatedCaretakerEmail: string;
    allowedConnectors: string[];
    grantedScopes: string[];
    zeroRawKeysOnSprite: boolean;
  };
  recentAuditEvents: WorkosAuditRecord[];
}

export interface CompanionProfile {
  id: string;
  ownerUserId: string;
  eggId: string;
  name: string;
  petTag?: string;
  petHandle?: string;
  speciesId: string;
  activeOutfitState?: OutfitStateValue;
  growthXp?: number;
  growthStage?: GrowthStage;
  careStreakDays?: number;
  homeZone?: HomeZoneId;
  displayPedestalItemId?: string | null;
  rigId: string;
  assetId: string;
  personalitySeed: string;
  hatchedAt: string;
  createdAt: string;
}

export interface CompanionSnapshot {
  profile: CompanionProfile;
  version: number;
  needs: NeedsState;
  personality: PersonalityDimensions;
  personalitySummary: string[];
  traits: CompanionTrait[];
  emotion: EmotionState;
  currentDestination: DestinationId;
  currentActivityId: string | null;
  activeAdventure: AdventureRecord | null;
  ownerBond: number; // 0..100
  presenceVisibility: PresenceVisibility;
  lastSimulatedAt: string;
  lastPlayerSeenAt: string;
  simulationTime: string;
  runtime: RuntimeAssignment | null;
}
