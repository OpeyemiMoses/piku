import {
  CRAFT_RECIPES,
  ITEM_CATALOGUE,
  type CompanionWish,
  type GrowthStage,
  type HomeZoneId,
  type TradeOfferRecord,
} from '@piku/shared';
import { generateId, type DbClient, type DbExecutor } from '@piku/db';

export function deriveGrowthStage(xp: number): GrowthStage {
  if (xp >= 600) return 'radiant';
  if (xp >= 300) return 'grown';
  if (xp >= 100) return 'sprout';
  return 'baby';
}

export function getNextStageThreshold(stage: GrowthStage): number {
  if (stage === 'baby') return 100;
  if (stage === 'sprout') return 300;
  if (stage === 'grown') return 600;
  return 600;
}

export function getStageFloor(stage: GrowthStage): number {
  if (stage === 'baby') return 0;
  if (stage === 'sprout') return 100;
  if (stage === 'grown') return 300;
  return 600;
}

export function getStageCoinMultiplier(stage: GrowthStage): number {
  if (stage === 'radiant') return 1.3;
  if (stage === 'grown') return 1.2;
  if (stage === 'sprout') return 1.1;
  return 1.0;
}

function todayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export type XpSourceCategory = 'care' | 'chat' | 'explore' | 'craft' | 'wish' | 'social';

/**
 * Authoritative anti-spam XP rules per action source:
 * enforces both a minimum cooldown between XP awards and a daily UTC XP cap
 * so players grow steadily through genuine play without spam-farming.
 */
export const XP_SOURCE_LIMITS: Record<XpSourceCategory, { cooldownSeconds: number; dailyCap: number }> = {
  care: { cooldownSeconds: 180, dailyCap: 60 },
  chat: { cooldownSeconds: 120, dailyCap: 36 },
  explore: { cooldownSeconds: 45, dailyCap: 90 },
  craft: { cooldownSeconds: 0, dailyCap: 120 },
  wish: { cooldownSeconds: 0, dailyCap: 220 },
  social: { cooldownSeconds: 180, dailyCap: 60 },
};

/**
 * Awards non-punitive Growth XP with server-side anti-spam cooldowns & daily caps,
 * and updates gentle care streak once per UTC calendar day.
 */
export async function awardGrowthXpAndStreak(
  db: DbClient,
  companionId: string,
  xpDelta: number,
  touchCareStreak = false,
  source: XpSourceCategory = 'care',
): Promise<{
  growthXp: number;
  growthStage: GrowthStage;
  careStreakDays: number;
  leveledUp: boolean;
  xpAwarded: number;
  xpCappedReason: 'cooldown' | 'daily_cap' | null;
}> {
  const res = await db.query<{
    growth_xp: number;
    growth_stage: string;
    care_streak_days: number;
    last_care_date: string | null;
    owner_user_id: string;
    name: string;
  }>(
    'SELECT growth_xp, growth_stage, care_streak_days, last_care_date, owner_user_id, name FROM companions WHERE id = $1',
    [companionId],
  );
  if (res.rows.length === 0) {
    return { growthXp: 0, growthStage: 'baby', careStreakDays: 1, leveledUp: false, xpAwarded: 0, xpCappedReason: null };
  }

  const row = res.rows[0];
  const prevXp = Number(row.growth_xp ?? 0);
  const prevStage = (row.growth_stage as GrowthStage) || 'baby';

  let nextStreak = Number(row.care_streak_days ?? 1);
  let nextLastCare = row.last_care_date;
  if (touchCareStreak) {
    const today = todayUtcDate();
    if (nextLastCare !== today) {
      if (nextLastCare) {
        const diffDays = Math.round(
          (new Date(`${today}T00:00:00Z`).getTime() - new Date(`${nextLastCare}T00:00:00Z`).getTime()) / 86_400_000,
        );
        // Non-punitive: consecutive days increment streak; returning after a break gently resumes at 1
        nextStreak = diffDays === 1 ? nextStreak + 1 : Math.max(1, nextStreak);
      } else {
        nextStreak = 1;
      }
      nextLastCare = today;
    }
  }

  // Enforce server-side per-source cooldown & daily cap via companion_xp_ledger
  const rule = XP_SOURCE_LIMITS[source] ?? XP_SOURCE_LIMITS.care;
  let xpCappedReason: 'cooldown' | 'daily_cap' | null = null;
  let effectiveXp = 0;

  if (xpDelta > 0) {
    const todayStart = `${todayUtcDate()}T00:00:00.000Z`;
    const [lastRes, sumRes] = await Promise.all([
      rule.cooldownSeconds > 0
        ? db.query<{ created_at: string }>(
            `SELECT created_at FROM companion_xp_ledger
             WHERE companion_id = $1 AND source = $2
             ORDER BY created_at DESC LIMIT 1`,
            [companionId, source],
          )
        : Promise.resolve({ rows: [] as Array<{ created_at: string }> }),
      db.query<{ total: string | number }>(
        `SELECT COALESCE(SUM(xp_awarded), 0) AS total FROM companion_xp_ledger
         WHERE companion_id = $1 AND source = $2 AND created_at >= $3::timestamptz`,
        [companionId, source, todayStart],
      ),
    ]);

    const earnedToday = Number(sumRes.rows[0]?.total ?? 0);
    const remainingToday = Math.max(0, rule.dailyCap - earnedToday);

    if (remainingToday <= 0) {
      xpCappedReason = 'daily_cap';
    } else if (rule.cooldownSeconds > 0 && lastRes.rows.length > 0) {
      const elapsedSec = (Date.now() - new Date(String(lastRes.rows[0].created_at)).getTime()) / 1000;
      if (elapsedSec < rule.cooldownSeconds) {
        xpCappedReason = 'cooldown';
      }
    }

    if (!xpCappedReason) {
      const streakBonus = Math.min(10, Math.max(0, (nextStreak - 1) * 2));
      effectiveXp = Math.min(remainingToday, Math.max(0, Math.round(xpDelta + streakBonus)));
    }
  }

  const nextXp = prevXp + effectiveXp;
  const nextStage = deriveGrowthStage(nextXp);
  const leveledUp = nextStage !== prevStage;

  await db.query(
    `UPDATE companions
     SET growth_xp = $1, growth_stage = $2, care_streak_days = $3, last_care_date = $4
     WHERE id = $5`,
    [nextXp, nextStage, nextStreak, nextLastCare, companionId],
  );

  if (effectiveXp > 0) {
    await db.query(
      `INSERT INTO companion_xp_ledger (id, companion_id, source, xp_awarded, created_at)
       VALUES ($1, $2, $3, $4, NOW())`,
      [generateId('xp'), companionId, source, effectiveXp],
    );
  }

  if (leveledUp) {
    const stageLabel =
      nextStage === 'radiant'
        ? 'Radiant Companion'
        : nextStage === 'grown'
          ? 'Grown Companion'
          : 'Sprout Companion';
    await db.query(
      `INSERT INTO companion_memories
        (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
       VALUES ($1, $2, 'personal', '[]'::jsonb, NOW(), '[]'::jsonb, 'home', $3, 'proud', 0.92, 1.0, '["growth","milestone"]'::jsonb, 'owner_private', 'milestone', NOW())`,
      [generateId('mem'), companionId, `${row.name} blossomed into a ${stageLabel}!`],
    );
    await db.query(
      `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
       VALUES ($1, $2, $3, 'growth_milestone', $4, $5, NOW())`,
      [
        generateId('notif'),
        row.owner_user_id,
        companionId,
        `${row.name} Grew Up!`,
        `${row.name} reached the ${stageLabel} stage!`,
      ],
    );
  }

  return { growthXp: nextXp, growthStage: nextStage, careStreakDays: nextStreak, leveledUp, xpAwarded: effectiveXp, xpCappedReason };
}

interface DailyWishTemplate {
  wishKey: string;
  title: string;
  description: string;
  category: CompanionWish['category'];
  targetCount: number;
  rewardCoins: number;
  rewardXp: number;
}

const DAILY_WISH_POOLS: Record<'care' | 'explore' | 'craft' | 'social', DailyWishTemplate[]> = {
  care: [
    {
      wishKey: 'care_cuddle_day',
      title: 'Warm Cuddles & Treats',
      description: 'Feed, play, rest, or comfort your companion twice today.',
      category: 'care',
      targetCount: 2,
      rewardCoins: 20,
      rewardXp: 32,
    },
    {
      wishKey: 'care_happy_hearts',
      title: 'Happy Paws Check-In',
      description: 'Spend a cozy care moment together in your Sanctuary.',
      category: 'care',
      targetCount: 1,
      rewardCoins: 16,
      rewardXp: 26,
    },
    {
      wishKey: 'care_pamper_session',
      title: 'Cozy Pamper Hour',
      description: 'Share two care actions (snack, play, nap, or comfort) today.',
      category: 'care',
      targetCount: 2,
      rewardCoins: 24,
      rewardXp: 36,
    },
    {
      wishKey: 'care_gentle_routine',
      title: 'Sanctuary Wellness',
      description: 'Keep spirits bright with two gentle care moments today.',
      category: 'care',
      targetCount: 2,
      rewardCoins: 22,
      rewardXp: 34,
    },
  ],
  explore: [
    {
      wishKey: 'explore_quick_stroll',
      title: 'Breezy Outing Discovery',
      description: 'Collect a 3D treasure or enjoy a landmark activity in any world.',
      category: 'explore',
      targetCount: 1,
      rewardCoins: 24,
      rewardXp: 35,
    },
    {
      wishKey: 'explore_treasure_hunt',
      title: 'Open-World Treasure Hunt',
      description: 'Discover two 3D treasures or mini-game rewards out exploring.',
      category: 'explore',
      targetCount: 2,
      rewardCoins: 32,
      rewardXp: 46,
    },
    {
      wishKey: 'explore_world_wander',
      title: 'Curious Trail Wander',
      description: 'Pick up a shiny world find or visit a cozy shop counter.',
      category: 'explore',
      targetCount: 1,
      rewardCoins: 25,
      rewardXp: 38,
    },
    {
      wishKey: 'explore_scenic_finds',
      title: 'Pocketful of Curiosities',
      description: 'Gather two treasures across any of the 12 open worlds.',
      category: 'explore',
      targetCount: 2,
      rewardCoins: 34,
      rewardXp: 48,
    },
  ],
  craft: [
    {
      wishKey: 'craft_kitchen_bake',
      title: 'Homemade Kitchen Treat',
      description: 'Craft a fresh meal or snack inside the Cozy Workshop.',
      category: 'craft',
      targetCount: 1,
      rewardCoins: 30,
      rewardXp: 45,
    },
    {
      wishKey: 'craft_artisan_bench',
      title: 'Artisan Bench Creation',
      description: 'Combine collected treasures into a crafted creation today.',
      category: 'craft',
      targetCount: 1,
      rewardCoins: 32,
      rewardXp: 48,
    },
    {
      wishKey: 'craft_double_batch',
      title: 'Workshop Inspiration',
      description: 'Craft two treats or handmade keepsakes in the Workshop.',
      category: 'craft',
      targetCount: 2,
      rewardCoins: 46,
      rewardXp: 65,
    },
  ],
  social: [
    {
      wishKey: 'social_heart_chat',
      title: 'Heart-to-Heart Chat',
      description: 'Have a friendly chat with your companion or greet a friend.',
      category: 'social',
      targetCount: 1,
      rewardCoins: 20,
      rewardXp: 32,
    },
    {
      wishKey: 'social_story_share',
      title: 'Share a Cozy Moment',
      description: 'Talk with your companion, visit a friend, or send a trade offer.',
      category: 'social',
      targetCount: 1,
      rewardCoins: 22,
      rewardXp: 35,
    },
    {
      wishKey: 'social_neighbor_hello',
      title: 'Friendly Neighborhood Hello',
      description: 'Chat twice or spend time with friends in the shared world.',
      category: 'social',
      targetCount: 2,
      rewardCoins: 30,
      rewardXp: 44,
    },
  ],
};

function pickRandomOne<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function pickRandomDailyTrio(): DailyWishTemplate[] {
  const thirdPool = Math.random() < 0.5 ? DAILY_WISH_POOLS.craft : DAILY_WISH_POOLS.social;
  return [
    pickRandomOne(DAILY_WISH_POOLS.care),
    pickRandomOne(DAILY_WISH_POOLS.explore),
    pickRandomOne(thirdPool),
  ];
}

function mapWishRow(r: Record<string, unknown>): CompanionWish {
  return {
    id: String(r.id),
    companionId: String(r.companion_id),
    wishDate: String(r.wish_date),
    wishKey: String(r.wish_key),
    title: String(r.title),
    description: String(r.description),
    category: r.category as CompanionWish['category'],
    targetCount: Number(r.target_count),
    progress: Number(r.progress),
    rewardCoins: Number(r.reward_coins),
    rewardXp: Number(r.reward_xp),
    claimedAt: r.claimed_at ? new Date(String(r.claimed_at)).toISOString() : null,
  };
}

export async function getOrCreateDailyWishes(db: DbClient, companionId: string): Promise<CompanionWish[]> {
  const today = todayUtcDate();
  const existing = await db.query<Record<string, unknown>>(
    `SELECT * FROM companion_wishes WHERE companion_id = $1 AND wish_date = $2 ORDER BY created_at ASC`,
    [companionId, today],
  );
  if (existing.rows.length >= 3) {
    return existing.rows.map(mapWishRow);
  }

  const chosen = pickRandomDailyTrio();
  for (const tpl of chosen) {
    await db.query(
      `INSERT INTO companion_wishes
        (id, companion_id, wish_date, wish_key, title, description, category, target_count, progress, reward_coins, reward_xp, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9, $10, NOW())
       ON CONFLICT (companion_id, wish_date, wish_key) DO NOTHING`,
      [
        generateId('wish'),
        companionId,
        today,
        tpl.wishKey,
        tpl.title,
        tpl.description,
        tpl.category,
        tpl.targetCount,
        tpl.rewardCoins,
        tpl.rewardXp,
      ],
    );
  }
  const res = await db.query<Record<string, unknown>>(
    `SELECT * FROM companion_wishes WHERE companion_id = $1 AND wish_date = $2 ORDER BY created_at ASC`,
    [companionId, today],
  );
  return res.rows.map(mapWishRow);
}

export async function advanceWishProgress(
  db: DbClient,
  companionId: string,
  category: CompanionWish['category'],
  delta = 1,
): Promise<void> {
  await getOrCreateDailyWishes(db, companionId);
  const today = todayUtcDate();
  await db.query(
    `UPDATE companion_wishes
     SET progress = LEAST(target_count, progress + $1)
     WHERE companion_id = $2 AND wish_date = $3 AND category = $4 AND claimed_at IS NULL`,
    [delta, companionId, today, category],
  );
}

export async function claimDailyWish(
  db: DbClient,
  companionId: string,
  wishId: string,
): Promise<{ wish: CompanionWish; starCoinsAdded: number; growth: { growthXp: number; growthStage: GrowthStage; careStreakDays: number; leveledUp: boolean } }> {
  const res = await db.query<Record<string, unknown>>(
    'SELECT * FROM companion_wishes WHERE id = $1 AND companion_id = $2',
    [wishId, companionId],
  );
  if (res.rows.length === 0) throw new Error('WISH_NOT_FOUND');
  const wish = mapWishRow(res.rows[0]);
  if (wish.claimedAt) throw new Error('WISH_ALREADY_CLAIMED');
  if (wish.progress < wish.targetCount) throw new Error('WISH_INCOMPLETE');

  // Apply companion growth-stage Star Coin multiplier perk!
  const stageRes = await db.query<{ growth_stage: string }>('SELECT growth_stage FROM companions WHERE id = $1', [
    companionId,
  ]);
  const curStage = (stageRes.rows[0]?.growth_stage ?? 'baby') as GrowthStage;
  const finalCoins = Math.round(wish.rewardCoins * getStageCoinMultiplier(curStage));

  await db.transaction(async (tx) => {
    await tx.query('UPDATE companion_wishes SET claimed_at = NOW() WHERE id = $1', [wishId]);
    const coinRes = await tx.query<{ instance_id: string }>(
      `SELECT instance_id FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin' LIMIT 1`,
      [companionId],
    );
    if (coinRes.rows.length > 0) {
      await tx.query('UPDATE inventory_items SET quantity = quantity + $1 WHERE instance_id = $2', [
        finalCoins,
        coinRes.rows[0].instance_id,
      ]);
    } else {
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
         VALUES ($1, $2, 'currency_star_coin', $3, 'daily_wish', NOW())`,
        [generateId('inv'), companionId, finalCoins],
      );
    }
  });

  const growth = await awardGrowthXpAndStreak(db, companionId, wish.rewardXp, true, 'wish');
  const updatedRes = await db.query<Record<string, unknown>>('SELECT * FROM companion_wishes WHERE id = $1', [wishId]);
  return {
    wish: mapWishRow(updatedRes.rows[0]),
    starCoinsAdded: finalCoins,
    growth,
  };
}

export async function craftRecipeItem(
  db: DbClient,
  companionId: string,
  recipeId: string,
): Promise<{ recipe: (typeof CRAFT_RECIPES)[number]; outputItemName: string; growthXp: number; growthStage: GrowthStage }> {
  const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) throw new Error('RECIPE_NOT_FOUND');

  const outDef = ITEM_CATALOGUE[recipe.outputItemDefinitionId];
  const outputItemName = outDef?.name ?? recipe.name;

  await db.transaction(async (tx) => {
    for (const ing of recipe.ingredients) {
      const invRes = await tx.query<{ instance_id: string; quantity: number }>(
        `SELECT instance_id, quantity FROM inventory_items
         WHERE companion_id = $1 AND item_definition_id = $2 AND equipped_slot IS NULL
         LIMIT 1`,
        [companionId, ing.itemDefinitionId],
      );
      const have = Number(invRes.rows[0]?.quantity ?? 0);
      if (have < ing.quantity) {
        const ingName = ITEM_CATALOGUE[ing.itemDefinitionId]?.name ?? ing.itemDefinitionId;
        throw new Error(`MISSING_INGREDIENT: Need ${ing.quantity}x ${ingName} to craft ${recipe.name}.`);
      }
      if (have === ing.quantity) {
        await tx.query('DELETE FROM inventory_items WHERE instance_id = $1', [invRes.rows[0].instance_id]);
      } else {
        await tx.query('UPDATE inventory_items SET quantity = quantity - $1 WHERE instance_id = $2', [
          ing.quantity,
          invRes.rows[0].instance_id,
        ]);
      }
    }

    const existingOut = await tx.query<{ instance_id: string }>(
      `SELECT instance_id FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2 LIMIT 1`,
      [companionId, recipe.outputItemDefinitionId],
    );
    if (existingOut.rows.length > 0) {
      await tx.query('UPDATE inventory_items SET quantity = quantity + 1 WHERE instance_id = $1', [
        existingOut.rows[0].instance_id,
      ]);
    } else {
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
         VALUES ($1, $2, $3, 1, 'cozy_crafting', NOW())`,
        [generateId('inv'), companionId, recipe.outputItemDefinitionId],
      );
    }

    const compRes = await tx.query<{ name: string }>('SELECT name FROM companions WHERE id = $1', [companionId]);
    const compName = compRes.rows[0]?.name ?? 'Companion';
    const evId = generateId('evt');
    await tx.query(
      `INSERT INTO companion_events
        (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
       VALUES ($1, $2, 'PLAYER_CARE', 'player', 'home', 'cozy_craft', $3, $4::jsonb, 'proud', 0.65, NOW(), NOW(), NOW())`,
      [
        evId,
        companionId,
        `${compName} crafted ${outputItemName} in the Cozy Workshop!`,
        JSON.stringify({ recipeId, outputItemDefinitionId: recipe.outputItemDefinitionId }),
      ],
    );
    await tx.query(
      `INSERT INTO companion_memories
        (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
       VALUES ($1, $2, 'personal', $3::jsonb, NOW(), '[]'::jsonb, 'home', $4, 'proud', 0.68, 0.9, '["craft","kitchen"]'::jsonb, 'owner_private', 'standard', NOW())`,
      [generateId('mem'), companionId, JSON.stringify([evId]), `${compName} crafted a homemade ${outputItemName}!`],
    );
  });

  await advanceWishProgress(db, companionId, 'craft', 1);
  const growth = await awardGrowthXpAndStreak(db, companionId, recipe.rewardXp, true, 'craft');
  return { recipe, outputItemName, growthXp: growth.growthXp, growthStage: growth.growthStage };
}

export async function updateHomeZone(
  db: DbClient,
  companionId: string,
  homeZone: HomeZoneId,
): Promise<HomeZoneId> {
  await db.query('UPDATE companions SET home_zone = $1 WHERE id = $2', [homeZone, companionId]);
  return homeZone;
}

export async function updateDisplayPedestal(
  db: DbClient,
  companionId: string,
  itemDefinitionId: string | null,
): Promise<string | null> {
  if (itemDefinitionId) {
    const owned = await db.query<{ quantity: number }>(
      'SELECT quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2 LIMIT 1',
      [companionId, itemDefinitionId],
    );
    if (owned.rows.length === 0 || Number(owned.rows[0].quantity) <= 0) {
      throw new Error('ITEM_NOT_OWNED: Collect or buy this item before showcasing it on your pedestal.');
    }
  }
  await db.query('UPDATE companions SET display_pedestal_item_id = $1 WHERE id = $2', [
    itemDefinitionId,
    companionId,
  ]);
  return itemDefinitionId;
}

function mapTradeRow(r: Record<string, unknown>): TradeOfferRecord {
  return {
    id: String(r.id),
    fromCompanionId: String(r.from_companion_id),
    fromCompanionName: r.from_companion_name ? String(r.from_companion_name) : undefined,
    toCompanionId: String(r.to_companion_id),
    toCompanionName: r.to_companion_name ? String(r.to_companion_name) : undefined,
    offerItemDefId: r.offer_item_def_id ? String(r.offer_item_def_id) : null,
    offerCoins: Number(r.offer_coins ?? 0),
    requestItemDefId: String(r.request_item_def_id),
    note: r.note ? String(r.note) : null,
    status: r.status as TradeOfferRecord['status'],
    createdAt: new Date(String(r.created_at)).toISOString(),
    respondedAt: r.responded_at ? new Date(String(r.responded_at)).toISOString() : null,
  };
}

export async function listTradeOffers(db: DbClient, companionId: string): Promise<TradeOfferRecord[]> {
  const res = await db.query<Record<string, unknown>>(
    `SELECT t.*, cf.name AS from_companion_name, ct.name AS to_companion_name
     FROM trade_offers t
     JOIN companions cf ON cf.id = t.from_companion_id
     JOIN companions ct ON ct.id = t.to_companion_id
     WHERE t.from_companion_id = $1 OR t.to_companion_id = $1
     ORDER BY t.created_at DESC
     LIMIT 30`,
    [companionId],
  );
  return res.rows.map(mapTradeRow);
}

export async function createTradeOffer(
  db: DbClient,
  fromCompanionId: string,
  payload: {
    targetCompanionId: string;
    offerItemDefId?: string | null;
    offerCoins?: number;
    requestItemDefId: string;
    note?: string;
  },
): Promise<TradeOfferRecord> {
  if (fromCompanionId === payload.targetCompanionId) {
    throw new Error('CANNOT_TRADE_SELF');
  }
  const offerCoins = Math.max(0, Math.round(payload.offerCoins ?? 0));
  const offerItemDefId = payload.offerItemDefId || null;
  if (!offerItemDefId && offerCoins <= 0) {
    throw new Error('TRADE_EMPTY_OFFER: Offer at least one item or Star Coins.');
  }

  const comps = await db.query<{ id: string; owner_user_id: string; name: string }>(
    'SELECT id, owner_user_id, name FROM companions WHERE id IN ($1, $2)',
    [fromCompanionId, payload.targetCompanionId],
  );
  const fromComp = comps.rows.find((c) => c.id === fromCompanionId);
  const toComp = comps.rows.find((c) => c.id === payload.targetCompanionId);
  if (!fromComp || !toComp) throw new Error('COMPANION_NOT_FOUND');

  // Enforce user blocks
  const blk = await db.query(
    `SELECT 1 FROM user_blocks
     WHERE (blocker_user_id = $1 AND blocked_user_id = $2)
        OR (blocker_user_id = $2 AND blocked_user_id = $1)`,
    [fromComp.owner_user_id, toComp.owner_user_id],
  );
  if (blk.rows.length > 0) throw new Error('TRADE_BLOCKED');

  // Validate sender owns the offered item / coins
  if (offerItemDefId) {
    const haveItem = await db.query<{ quantity: number }>(
      `SELECT quantity FROM inventory_items
       WHERE companion_id = $1 AND item_definition_id = $2 AND equipped_slot IS NULL LIMIT 1`,
      [fromCompanionId, offerItemDefId],
    );
    if (Number(haveItem.rows[0]?.quantity ?? 0) < 1) {
      throw new Error('OFFER_ITEM_NOT_OWNED');
    }
  }
  if (offerCoins > 0) {
    const haveCoins = await db.query<{ quantity: number }>(
      `SELECT quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin' LIMIT 1`,
      [fromCompanionId],
    );
    if (Number(haveCoins.rows[0]?.quantity ?? 0) < offerCoins) {
      throw new Error('INSUFFICIENT_COINS');
    }
  }

  const tradeId = generateId('trd');
  await db.query(
    `INSERT INTO trade_offers
      (id, from_companion_id, to_companion_id, offer_item_def_id, offer_coins, request_item_def_id, note, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING', NOW())`,
    [
      tradeId,
      fromCompanionId,
      payload.targetCompanionId,
      offerItemDefId,
      offerCoins,
      payload.requestItemDefId,
      payload.note ?? null,
    ],
  );

  const reqName = ITEM_CATALOGUE[payload.requestItemDefId]?.name ?? payload.requestItemDefId;
  await db.query(
    `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
     VALUES ($1, $2, $3, 'trade_offer', $4, $5, NOW())`,
    [
      generateId('notif'),
      toComp.owner_user_id,
      toComp.id,
      `Trade Offer from ${fromComp.name}`,
      `${fromComp.name} would like to trade for your ${reqName}!`,
    ],
  );

  const created = await db.query<Record<string, unknown>>(
    `SELECT t.*, cf.name AS from_companion_name, ct.name AS to_companion_name
     FROM trade_offers t
     JOIN companions cf ON cf.id = t.from_companion_id
     JOIN companions ct ON ct.id = t.to_companion_id
     WHERE t.id = $1`,
    [tradeId],
  );
  return mapTradeRow(created.rows[0]);
}

async function transferInventoryItem(
  tx: DbExecutor,
  fromCompId: string,
  toCompId: string,
  itemDefId: string,
  qty: number,
  source: string,
): Promise<void> {
  const fromRes = await tx.query<{ instance_id: string; quantity: number }>(
    `SELECT instance_id, quantity FROM inventory_items
     WHERE companion_id = $1 AND item_definition_id = $2 AND equipped_slot IS NULL LIMIT 1`,
    [fromCompId, itemDefId],
  );
  const have = Number(fromRes.rows[0]?.quantity ?? 0);
  if (have < qty) throw new Error(`TRADE_ITEM_UNAVAILABLE:${itemDefId}`);
  if (have === qty) {
    await tx.query('DELETE FROM inventory_items WHERE instance_id = $1', [fromRes.rows[0].instance_id]);
  } else {
    await tx.query('UPDATE inventory_items SET quantity = quantity - $1 WHERE instance_id = $2', [
      qty,
      fromRes.rows[0].instance_id,
    ]);
  }

  const toRes = await tx.query<{ instance_id: string }>(
    `SELECT instance_id FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2 LIMIT 1`,
    [toCompId, itemDefId],
  );
  if (toRes.rows.length > 0) {
    await tx.query('UPDATE inventory_items SET quantity = quantity + $1 WHERE instance_id = $2', [
      qty,
      toRes.rows[0].instance_id,
    ]);
  } else {
    await tx.query(
      `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [generateId('inv'), toCompId, itemDefId, qty, source],
    );
  }
}

export async function respondToTradeOffer(
  db: DbClient,
  actorCompanionId: string,
  tradeId: string,
  action: 'accept' | 'decline' | 'cancel',
): Promise<TradeOfferRecord> {
  const res = await db.query<Record<string, unknown>>('SELECT * FROM trade_offers WHERE id = $1', [tradeId]);
  if (res.rows.length === 0) throw new Error('TRADE_NOT_FOUND');
  const trade = mapTradeRow(res.rows[0]);
  if (trade.status !== 'PENDING') throw new Error('TRADE_ALREADY_RESOLVED');

  if (action === 'cancel') {
    if (trade.fromCompanionId !== actorCompanionId) throw new Error('FORBIDDEN');
    await db.query(`UPDATE trade_offers SET status = 'CANCELLED', responded_at = NOW() WHERE id = $1`, [tradeId]);
  } else if (action === 'decline') {
    if (trade.toCompanionId !== actorCompanionId) throw new Error('FORBIDDEN');
    await db.query(`UPDATE trade_offers SET status = 'DECLINED', responded_at = NOW() WHERE id = $1`, [tradeId]);
  } else {
    if (trade.toCompanionId !== actorCompanionId) throw new Error('FORBIDDEN');
    await db.transaction(async (tx) => {
      // Recipient transfers requested item to proposer
      await transferInventoryItem(tx, trade.toCompanionId, trade.fromCompanionId, trade.requestItemDefId, 1, 'friend_trade');
      // Proposer transfers offered item and/or coins to recipient
      if (trade.offerItemDefId) {
        await transferInventoryItem(tx, trade.fromCompanionId, trade.toCompanionId, trade.offerItemDefId, 1, 'friend_trade');
      }
      if (trade.offerCoins > 0) {
        await transferInventoryItem(tx, trade.fromCompanionId, trade.toCompanionId, 'currency_star_coin', trade.offerCoins, 'friend_trade');
      }
      await tx.query(`UPDATE trade_offers SET status = 'ACCEPTED', responded_at = NOW() WHERE id = $1`, [tradeId]);

      const comps = await tx.query<{ id: string; owner_user_id: string; name: string }>(
        'SELECT id, owner_user_id, name FROM companions WHERE id IN ($1, $2)',
        [trade.fromCompanionId, trade.toCompanionId],
      );
      const fromC = comps.rows.find((c) => c.id === trade.fromCompanionId);
      const toC = comps.rows.find((c) => c.id === trade.toCompanionId);
      const reqName = ITEM_CATALOGUE[trade.requestItemDefId]?.name ?? trade.requestItemDefId;
      if (fromC && toC) {
        await tx.query(
          `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
           VALUES ($1, $2, $3, 'trade_accepted', $4, $5, NOW())`,
          [
            generateId('notif'),
            fromC.owner_user_id,
            fromC.id,
            `Trade Accepted by ${toC.name}!`,
            `${toC.name} traded ${reqName} with ${fromC.name}!`,
          ],
        );
      }
    });
    await awardGrowthXpAndStreak(db, trade.fromCompanionId, 20, false, 'social');
    await awardGrowthXpAndStreak(db, trade.toCompanionId, 20, true, 'social');
    await advanceWishProgress(db, trade.fromCompanionId, 'social', 1);
    await advanceWishProgress(db, trade.toCompanionId, 'social', 1);
  }

  const finalRes = await db.query<Record<string, unknown>>(
    `SELECT t.*, cf.name AS from_companion_name, ct.name AS to_companion_name
     FROM trade_offers t
     JOIN companions cf ON cf.id = t.from_companion_id
     JOIN companions ct ON ct.id = t.to_companion_id
     WHERE t.id = $1`,
    [tradeId],
  );
  return mapTradeRow(finalRes.rows[0]);
}
