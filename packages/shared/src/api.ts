import { z } from 'zod';

export const DestinationIdSchema = z.enum([
  'home',
  'park',
  'cafe',
  'forest',
  'beach',
  'city',
  'arcade',
  'marketplace',
  'hotsprings',
  'crystal_cave',
  'floating_ruins',
  'bakery_interior',
  'observatory',
]);

export const FestivalSeasonSchema = z.enum([
  'auto',
  'spring_easter',
  'summer',
  'autumn',
  'winter',
  'valentine',
]);

export const HomeZoneSchema = z.enum(['room', 'yard']);

export const CraftItemSchema = z.object({
  recipeId: z.string().min(1).max(64),
});

export const UpdatePedestalSchema = z.object({
  itemDefinitionId: z.string().max(80).nullable(),
});

export const UpdateHomeZoneSchema = z.object({
  homeZone: HomeZoneSchema,
});

export const CreateTradeSchema = z.object({
  targetCompanionId: z.string().min(1),
  offerItemDefId: z.string().min(1).max(80).nullable().optional(),
  offerCoins: z.number().int().min(0).max(200).default(0),
  requestItemDefId: z.string().min(1).max(80),
  note: z.string().max(140).optional(),
});

export const RespondTradeSchema = z.object({
  action: z.enum(['accept', 'decline', 'cancel']),
});

export const PresenceVisibilitySchema = z.enum(['public', 'friends', 'private']);

export const OutfitStateSchema = z.enum(['bare', 'hat', 'top', 'bottoms', 'full']);

export const UpdateOutfitSchema = z.object({
  outfitState: OutfitStateSchema,
});

export const RegisterSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  displayName: z.string().min(1).max(60),
  acceptedPrivacyTerms: z.literal(true),
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const EggInteractSchema = z.object({
  action: z.enum(['warm', 'talk', 'gentle_rock', 'music']),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

export const HatchEggSchema = z.object({
  companionName: z.string().trim().min(1).max(32),
  speciesId: z.string().trim().min(1).max(48).optional(),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

export const CompanionInteractionSchema = z.object({
  type: z.enum(['feed', 'play', 'rest', 'comfort', 'visit', 'chat_prompt']),
  itemInstanceId: z.string().optional(),
  destinationId: DestinationIdSchema.optional(),
  note: z.string().max(240).optional(),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

export const StartAdventureSchema = z.object({
  destinationId: DestinationIdSchema.refine((d) => d !== 'home', {
    message: 'Adventures must target a destination outside home',
  }),
  kitId: z.string().optional(),
  objective: z.string().max(160).optional(),
  durationMinutes: z.number().int().min(15).max(240).optional(),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

export const ConversationRequestSchema = z.object({
  message: z.string().trim().min(1).max(800),
});

export const EquipItemSchema = z.object({
  itemInstanceId: z.string().min(1),
  equip: z.boolean(),
});

export const HomePlacementSchema = z.object({
  roomId: z.string().default('main_room'),
  itemInstanceId: z.string().min(1),
  position: z.object({
    x: z.number().min(-4).max(4),
    y: z.number().min(0).max(3),
    z: z.number().min(-4).max(4),
  }),
  rotation: z.object({
    x: z.number().min(-6.29).max(6.29),
    y: z.number().min(-6.29).max(6.29),
    z: z.number().min(-6.29).max(6.29),
  }).default({ x: 0, y: 0, z: 0 }),
  scale: z.number().min(0.5).max(1.8).default(1),
});

export const SocialInteractionRequestSchema = z.object({
  targetCompanionId: z.string().min(1),
  destinationId: DestinationIdSchema.optional(),
  activityId: z.string().default('socialize_greet'),
});

export const SendGiftSchema = z.object({
  targetCompanionId: z.string().min(1),
  giftKind: z.enum(['coins', 'item']).default('coins'),
  coinsAmount: z.number().int().min(5).max(50).optional(),
  itemDefinitionId: z.string().min(1).max(80).optional(),
  note: z.string().max(140).optional(),
});

export const BlockReportSchema = z.object({
  targetUserId: z.string().optional(),
  targetCompanionId: z.string().optional(),
  reason: z.string().min(3).max(400),
});

export const SettingsUpdateSchema = z.object({
  presenceVisibility: PresenceVisibilitySchema.optional(),
  notificationsEnabled: z.boolean().optional(),
  diaryNotifications: z.boolean().optional(),
  socialNotifications: z.boolean().optional(),
  homeDecorTheme: z.string().min(1).max(64).optional(),
  activeSeason: FestivalSeasonSchema.optional(),
});

export const EnqueueSimulationSchema = z.object({
  simulatedElapsedMinutes: z.number().int().min(5).max(720).default(90),
  forceDiary: z.boolean().default(false),
  idempotencyKey: z.string().min(4).max(128).optional(),
});
