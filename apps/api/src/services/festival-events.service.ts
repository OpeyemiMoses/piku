import { generateId, type DbClient, type DbExecutor } from '@piku/db';
import { ITEM_CATALOGUE } from '@piku/shared';
import { recordCoinLedgerEntry } from './economy.service.js';
import { awardGrowthXpAndStreak } from './expansion.service.js';
import { indexMemoriesInBackground } from './memory-brain.service.js';

export type FestivalEventId = 'christmas_2026' | 'new_year_2027';
export type FestivalStatus = 'upcoming' | 'active' | 'ended';

export interface FestivalCheckInStep {
  day: number;
  label: string;
  coins: number;
  itemId?: string;
  itemQty?: number;
  xp: number;
}

export interface FestivalQuestSpec {
  id: string;
  title: string;
  description: string;
  targetCount: number;
  rewardCoins: number;
  rewardXp: number;
  metric: 'winter_world_visit' | 'holiday_photo' | 'gift_or_board' | 'cozy_care' | 'any_world_visit' | 'ny_wish' | 'ny_toast' | 'partner_or_craft';
}

export interface FestivalShopOffer {
  itemId: string;
  priceCoins: number;
  tag: string;
}

export interface FestivalSpec {
  id: FestivalEventId;
  name: string;
  tagline: string;
  badgeText: string;
  accentColor: string;
  accentSoft: string;
  startsAt: string;
  endsAt: string;
  totalDays: number;
  grandTrophyItemId: string;
  grandTrophyName: string;
  worldLandmarkModelUrl: string;
  worldLandmarkName: string;
  checkIns: FestivalCheckInStep[];
  quests: FestivalQuestSpec[];
  shopOffers: FestivalShopOffer[];
}

// Live Calendar Schedule (Real UTC Dates):
// - Cozy Christmas Finale: live right now (Dec 30, 2026) with 4 days remaining through Jan 3, 2027 23:59:59Z
// - Starlight New Year 2027: starts Jan 1, 2027 00:00:00Z and lasts 8 full days through Jan 9, 2027 00:00:00Z
export const FESTIVAL_SPECS: Record<FestivalEventId, FestivalSpec> = {
  christmas_2026: {
    id: 'christmas_2026',
    name: 'Cozy Christmas Finale',
    tagline: 'Unwrap 4 days of snowy stockings, festive treats, and earn the limited 2026 Winter Snow Globe.',
    badgeText: 'Christmas Event',
    accentColor: '#C82333',
    accentSoft: '#FFF1F2',
    startsAt: '2026-12-24T00:00:00.000Z',
    endsAt: '2027-01-03T23:59:59.000Z',
    totalDays: 4,
    grandTrophyItemId: 'fest_winter_snow_globe',
    grandTrophyName: '2026 Winter Snow Globe',
    worldLandmarkModelUrl: '/models/PIKU_SEASON_WINTER_V01.glb',
    worldLandmarkName: 'Festive Gift Tree',
    checkIns: [
      { day: 1, label: 'Day 1 Stocking', coins: 20, itemId: 'fest_gingerbread_cookie', itemQty: 1, xp: 15 },
      { day: 2, label: 'Day 2 Cocoa Mug', coins: 25, itemId: 'fest_peppermint_cocoa', itemQty: 1, xp: 18 },
      { day: 3, label: 'Day 3 Festive Feast', coins: 30, itemId: 'fest_gingerbread_cookie', itemQty: 2, xp: 22 },
      { day: 4, label: 'Day 4 Grand Snow Globe', coins: 40, itemId: 'fest_winter_snow_globe', itemQty: 1, xp: 35 },
    ],
    quests: [
      {
        id: 'xmas_winter_wander',
        title: 'Snowy Trail Stroll',
        description: 'Explore Mosslight Forest or Frostpeak Hot Springs once during the finale.',
        targetCount: 1,
        rewardCoins: 20,
        rewardXp: 18,
        metric: 'winter_world_visit',
      },
      {
        id: 'xmas_cozy_treat',
        title: 'Cozy Holiday Care',
        description: 'Feed, play, comfort, or rest with your companion 2 times.',
        targetCount: 2,
        rewardCoins: 20,
        rewardXp: 18,
        metric: 'cozy_care',
      },
      {
        id: 'xmas_holiday_snap',
        title: 'Winter Memory Postcard',
        description: 'Capture a photo with the Field Camera or Photo Booth.',
        targetCount: 1,
        rewardCoins: 25,
        rewardXp: 20,
        metric: 'holiday_photo',
      },
      {
        id: 'xmas_holiday_spirit',
        title: 'Share Holiday Cheer',
        description: 'Post a note on any Community Noticeboard or send a gift to a friend.',
        targetCount: 1,
        rewardCoins: 25,
        rewardXp: 22,
        metric: 'gift_or_board',
      },
    ],
    shopOffers: [
      { itemId: 'fest_gingerbread_cookie', priceCoins: 14, tag: 'Limited Treat' },
      { itemId: 'fest_peppermint_cocoa', priceCoins: 18, tag: 'Limited Drink' },
      { itemId: 'fest_winter_snow_globe', priceCoins: 95, tag: '2026 Legacy Trophy' },
    ],
  },
  new_year_2027: {
    id: 'new_year_2027',
    name: 'Starlight New Year 2027',
    tagline: 'Ring the Golden Wishing Bell, seal a 2027 Wishing Capsule with your pet, and celebrate across 8 days.',
    badgeText: 'New Year 8-Day Festival',
    accentColor: '#B45309',
    accentSoft: '#FFFBEB',
    startsAt: '2027-01-01T00:00:00.000Z',
    endsAt: '2027-01-09T00:00:00.000Z',
    totalDays: 8,
    grandTrophyItemId: 'fest_2027_star_lantern',
    grandTrophyName: '2027 Starlight Lantern Trophy',
    worldLandmarkModelUrl: '/models/PIKU_FEST_NEW_YEAR_BELL_V01.glb',
    worldLandmarkName: 'Golden New Year Wishing Bell',
    checkIns: [
      { day: 1, label: 'Day 1 First Dawn', coins: 25, itemId: 'fest_golden_mochi', itemQty: 1, xp: 15 },
      { day: 2, label: 'Day 2 Lucky Stars', coins: 25, xp: 16 },
      { day: 3, label: 'Day 3 Mochi Feast', coins: 30, itemId: 'fest_golden_mochi', itemQty: 1, xp: 18 },
      { day: 4, label: 'Day 4 Lantern Spark', coins: 35, xp: 20 },
      { day: 5, label: 'Day 5 Sky Toast', coins: 35, itemId: 'fest_golden_mochi', itemQty: 2, xp: 22 },
      { day: 6, label: 'Day 6 Bright Horizon', coins: 40, xp: 24 },
      { day: 7, label: 'Day 7 Wishing Bell', coins: 45, itemId: 'fest_golden_mochi', itemQty: 1, xp: 26 },
      { day: 8, label: 'Day 8 2027 Trophy', coins: 60, itemId: 'fest_2027_star_lantern', itemQty: 1, xp: 45 },
    ],
    quests: [
      {
        id: 'ny_seal_wish',
        title: 'Seal Your 2027 Wish',
        description: 'Write a 2027 Wishing Capsule together with your companion.',
        targetCount: 1,
        rewardCoins: 30,
        rewardXp: 25,
        metric: 'ny_wish',
      },
      {
        id: 'ny_world_tour',
        title: 'New Year Wanderlust',
        description: 'Explore any 2 open-world destinations to kick off 2027.',
        targetCount: 2,
        rewardCoins: 25,
        rewardXp: 20,
        metric: 'any_world_visit',
      },
      {
        id: 'ny_friend_toast',
        title: 'Happy 2027 Toast',
        description: 'Send a New Year Toast to any friend or post on a Noticeboard.',
        targetCount: 1,
        rewardCoins: 25,
        rewardXp: 20,
        metric: 'ny_toast',
      },
      {
        id: 'ny_craft_or_vault',
        title: 'Fresh Year Craft',
        description: 'Craft any recipe in the Workshop or solve any Partner Emblem Vault.',
        targetCount: 1,
        rewardCoins: 30,
        rewardXp: 25,
        metric: 'partner_or_craft',
      },
    ],
    shopOffers: [
      { itemId: 'fest_golden_mochi', priceCoins: 16, tag: 'Limited 2027 Treat' },
      { itemId: 'fest_2027_star_lantern', priceCoins: 110, tag: '2027 Legacy Trophy' },
    ],
  },
};

export function isValidFestivalId(raw: string): raw is FestivalEventId {
  return raw === 'christmas_2026' || raw === 'new_year_2027';
}

export function computeFestivalWindow(spec: FestivalSpec, now: Date = new Date()) {
  const nowMs = now.getTime();
  const startMs = new Date(spec.startsAt).getTime();
  const endMs = new Date(spec.endsAt).getTime();

  let status: FestivalStatus = 'active';
  if (nowMs < startMs) status = 'upcoming';
  else if (nowMs >= endMs) status = 'ended';

  const startsInSeconds = status === 'upcoming' ? Math.max(0, Math.ceil((startMs - nowMs) / 1000)) : 0;
  const remainingSeconds = status === 'active' ? Math.max(0, Math.ceil((endMs - nowMs) / 1000)) : 0;
  const remainingDays = status === 'active' ? Math.max(1, Math.ceil(remainingSeconds / 86_400)) : 0;

  return { status, startsInSeconds, remainingSeconds, remainingDays };
}

function todayDateKey(now: Date): string {
  return now.toISOString().slice(0, 10);
}

async function grantInventoryItem(
  tx: DbExecutor,
  companionId: string,
  itemDefinitionId: string,
  quantity: number,
  source: string,
  nowIso: string,
): Promise<number> {
  const existing = await tx.query<{ instance_id: string; quantity: number }>(
    'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
    [companionId, itemDefinitionId],
  );
  if (existing.rows.length > 0) {
    const nextQty = Number(existing.rows[0].quantity) + quantity;
    await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
      nextQty,
      nowIso,
      existing.rows[0].instance_id,
    ]);
    return nextQty;
  }
  await tx.query(
    `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [generateId('inv'), companionId, itemDefinitionId, quantity, source, nowIso],
  );
  return quantity;
}

async function computeQuestProgressMap(
  db: DbClient,
  companionId: string,
  userId: string,
  spec: FestivalSpec,
): Promise<Record<string, number>> {
  const sinceIso = spec.startsAt;
  const winterVisitRes = await db.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM companion_events
     WHERE companion_id = $1 AND occurred_at >= $2
       AND destination_id IN ('forest', 'hotsprings')`,
    [companionId, sinceIso],
  );
  const anyVisitRes = await db.query<{ cnt: number }>(
    `SELECT COUNT(DISTINCT destination_id)::int AS cnt FROM companion_events
     WHERE companion_id = $1 AND occurred_at >= $2 AND destination_id <> 'home'`,
    [companionId, sinceIso],
  );
  const careRes = await db.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM companion_events
     WHERE companion_id = $1 AND occurred_at >= $2
       AND type IN ('PLAYER_CARE', 'ACTIVITY_COMPLETED')`,
    [companionId, sinceIso],
  );
  const photoRes = await db.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM companion_photos
     WHERE companion_id = $1 AND created_at >= $2`,
    [companionId, sinceIso],
  );
  const boardRes = await db.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM community_board_notes
     WHERE author_user_id = $1 AND created_at >= $2`,
    [userId, sinceIso],
  );
  const giftRes = await db.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM gift_deliveries
     WHERE sender_companion_id = $1 AND created_at >= $2`,
    [companionId, sinceIso],
  );
  const wishRes = await db.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM festival_wishes
     WHERE companion_id = $1 AND event_id = $2`,
    [companionId, spec.id],
  );
  const toastRes = await db.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM festival_toasts
     WHERE sender_companion_id = $1 AND event_id = $2`,
    [companionId, spec.id],
  );
  const craftVaultRes = await db.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM companion_events
     WHERE companion_id = $1 AND occurred_at >= $2
       AND (type = 'ITEM_CRAFTED' OR (type = 'ITEM_DISCOVERED' AND facts_json ? 'partnerVault'))`,
    [companionId, sinceIso],
  );

  const map: Record<string, number> = {};
  for (const q of spec.quests) {
    let raw = 0;
    switch (q.metric) {
      case 'winter_world_visit':
        raw = Number(winterVisitRes.rows[0]?.cnt ?? 0);
        break;
      case 'any_world_visit':
        raw = Number(anyVisitRes.rows[0]?.cnt ?? 0);
        break;
      case 'cozy_care':
        raw = Number(careRes.rows[0]?.cnt ?? 0);
        break;
      case 'holiday_photo':
        raw = Number(photoRes.rows[0]?.cnt ?? 0);
        break;
      case 'gift_or_board':
        raw = Number(boardRes.rows[0]?.cnt ?? 0) + Number(giftRes.rows[0]?.cnt ?? 0);
        break;
      case 'ny_wish':
        raw = Number(wishRes.rows[0]?.cnt ?? 0);
        break;
      case 'ny_toast':
        raw = Number(toastRes.rows[0]?.cnt ?? 0) + Number(boardRes.rows[0]?.cnt ?? 0);
        break;
      case 'partner_or_craft':
        raw = Number(craftVaultRes.rows[0]?.cnt ?? 0);
        break;
    }
    map[q.id] = Math.min(q.targetCount, raw);
  }
  return map;
}

export async function getLiveFestivalsStatus(
  db: DbClient,
  companionId: string,
  userId: string,
  now: Date = new Date(),
) {
  const todayKey = todayDateKey(now);
  const events = [];

  for (const spec of Object.values(FESTIVAL_SPECS)) {
    const win = computeFestivalWindow(spec, now);
    const [checkinsRes, questClaimsRes, wishesRes, trophyRes, progressMap] = await Promise.all([
      db.query<{ day_number: number; claim_date: string; claimed_at: string }>(
        'SELECT day_number, claim_date, claimed_at FROM festival_checkins WHERE companion_id = $1 AND event_id = $2 ORDER BY day_number ASC',
        [companionId, spec.id],
      ),
      db.query<{ quest_id: string; claimed_at: string }>(
        'SELECT quest_id, claimed_at FROM festival_quest_claims WHERE companion_id = $1 AND event_id = $2',
        [companionId, spec.id],
      ),
      db.query<{ id: string; wish_text: string; pet_reply: string; created_at: string }>(
        'SELECT id, wish_text, pet_reply, created_at FROM festival_wishes WHERE companion_id = $1 AND event_id = $2 ORDER BY created_at DESC LIMIT 5',
        [companionId, spec.id],
      ),
      db.query<{ quantity: number }>(
        'SELECT quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
        [companionId, spec.grandTrophyItemId],
      ),
      computeQuestProgressMap(db, companionId, userId, spec),
    ]);

    const claimedDays = new Set(checkinsRes.rows.map((r) => Number(r.day_number)));
    const claimedToday = checkinsRes.rows.some((r) => r.claim_date === todayKey);
    const nextCheckInDay = checkinsRes.rows.length + 1;
    const canClaimCheckInToday =
      win.status === 'active' && !claimedToday && nextCheckInDay <= spec.checkIns.length;

    const claimedQuestIds = new Set(questClaimsRes.rows.map((r) => r.quest_id));
    const quests = spec.quests.map((q) => {
      const progress = progressMap[q.id] ?? 0;
      const claimed = claimedQuestIds.has(q.id);
      return {
        ...q,
        progress,
        claimed,
        canClaim: win.status === 'active' && !claimed && progress >= q.targetCount,
      };
    });

    const shopOffers = spec.shopOffers.map((o) => ({
      ...o,
      name: ITEM_CATALOGUE[o.itemId]?.name ?? o.itemId,
      description: ITEM_CATALOGUE[o.itemId]?.description ?? '',
      category: ITEM_CATALOGUE[o.itemId]?.category ?? 'collectible',
    }));

    events.push({
      id: spec.id,
      name: spec.name,
      tagline: spec.tagline,
      badgeText: spec.badgeText,
      accentColor: spec.accentColor,
      accentSoft: spec.accentSoft,
      startsAt: spec.startsAt,
      endsAt: spec.endsAt,
      totalDays: spec.totalDays,
      status: win.status,
      startsInSeconds: win.startsInSeconds,
      remainingSeconds: win.remainingSeconds,
      remainingDays: win.remainingDays,
      grandTrophyItemId: spec.grandTrophyItemId,
      grandTrophyName: spec.grandTrophyName,
      ownsGrandTrophy: Number(trophyRes.rows[0]?.quantity ?? 0) > 0,
      grandTrophyQty: Number(trophyRes.rows[0]?.quantity ?? 0),
      worldLandmarkModelUrl: spec.worldLandmarkModelUrl,
      worldLandmarkName: spec.worldLandmarkName,
      checkIns: spec.checkIns.map((c) => ({
        ...c,
        itemName: c.itemId ? ITEM_CATALOGUE[c.itemId]?.name ?? c.itemId : null,
        claimed: claimedDays.has(c.day),
      })),
      claimedCheckInCount: checkinsRes.rows.length,
      claimedToday,
      canClaimCheckInToday,
      nextCheckInDay: nextCheckInDay <= spec.checkIns.length ? nextCheckInDay : null,
      quests,
      claimedQuestCount: claimedQuestIds.size,
      shopOffers,
      wishes: wishesRes.rows.map((w) => ({
        id: w.id,
        wishText: w.wish_text,
        petReply: w.pet_reply,
        createdAt: w.created_at,
      })),
    });
  }

  return {
    serverTime: now.toISOString(),
    activeEventIds: events.filter((e) => e.status === 'active').map((e) => e.id),
    events,
  };
}

export async function claimFestivalDailyCheckIn(
  db: DbClient,
  companionId: string,
  eventId: FestivalEventId,
  now: Date = new Date(),
) {
  const spec = FESTIVAL_SPECS[eventId];
  const win = computeFestivalWindow(spec, now);
  if (win.status !== 'active') {
    throw new Error(
      win.status === 'upcoming'
        ? `EVENT_NOT_ACTIVE: ${spec.name} has not started yet! Come back when the countdown hits zero.`
        : `EVENT_NOT_ACTIVE: ${spec.name} has ended.`,
    );
  }

  const todayKey = todayDateKey(now);
  const existing = await db.query<{ day_number: number; claim_date: string }>(
    'SELECT day_number, claim_date FROM festival_checkins WHERE companion_id = $1 AND event_id = $2 ORDER BY day_number ASC',
    [companionId, eventId],
  );
  if (existing.rows.some((r) => r.claim_date === todayKey)) {
    throw new Error('ALREADY_CLAIMED_TODAY: You already unwrapped today’s holiday gift! Come back tomorrow.');
  }

  const nextDay = existing.rows.length + 1;
  const reward = spec.checkIns.find((c) => c.day === nextDay);
  if (!reward) {
    throw new Error(`ALL_DAYS_CLAIMED: You already claimed all ${spec.checkIns.length} daily gifts for ${spec.name}!`);
  }

  const nowIso = now.toISOString();
  const rewardParts = [`+${reward.coins} Star Coins`];
  if (reward.itemId) {
    const qty = reward.itemQty ?? 1;
    const itemName = ITEM_CATALOGUE[reward.itemId]?.name ?? reward.itemId;
    rewardParts.push(`${qty}× ${itemName}`);
  }
  const rewardSummary = rewardParts.join(' & ');

  let totalCoins = 0;
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO festival_checkins (id, companion_id, event_id, day_number, claim_date, reward_summary, claimed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [generateId('fchk'), companionId, eventId, nextDay, todayKey, rewardSummary, nowIso],
    );

    totalCoins = await grantInventoryItem(tx, companionId, 'currency_star_coin', reward.coins, 'festival_checkin', nowIso);
    await recordCoinLedgerEntry(
      tx,
      companionId,
      reward.coins,
      totalCoins,
      'festival',
      `${spec.name}: ${reward.label}`,
    );

    if (reward.itemId) {
      await grantInventoryItem(tx, companionId, reward.itemId, reward.itemQty ?? 1, 'festival_checkin', nowIso);
    }

    const evtId = generateId('evt');
    const summary = `Unwrapped ${reward.label} during ${spec.name} and received ${rewardSummary}!`;
    await tx.query(
      `INSERT INTO companion_events
        (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
       VALUES ($1, $2, 'ITEM_DISCOVERED', 'player', 'home', NULL, $3, $4::jsonb, 'excited', 0.72, $5, $5, $5)`,
      [
        evtId,
        companionId,
        summary,
        JSON.stringify({ eventId, day: nextDay, rewardCoins: reward.coins, itemDefinitionId: reward.itemId ?? null }),
        nowIso,
      ],
    );
  });

  await awardGrowthXpAndStreak(db, companionId, reward.xp, true, 'wish');

  return {
    ok: true,
    eventId,
    day: nextDay,
    label: reward.label,
    earnedCoins: reward.coins,
    totalCoins,
    awardedItemId: reward.itemId ?? null,
    awardedItemName: reward.itemId ? ITEM_CATALOGUE[reward.itemId]?.name ?? reward.itemId : null,
    rewardSummary,
    message: `Unwrapped ${reward.label}: ${rewardSummary}!`,
  };
}

export async function claimFestivalQuest(
  db: DbClient,
  companionId: string,
  userId: string,
  eventId: FestivalEventId,
  questId: string,
  now: Date = new Date(),
) {
  const spec = FESTIVAL_SPECS[eventId];
  const win = computeFestivalWindow(spec, now);
  if (win.status !== 'active') {
    throw new Error(`EVENT_NOT_ACTIVE: ${spec.name} is not currently active.`);
  }
  const quest = spec.quests.find((q) => q.id === questId);
  if (!quest) {
    throw new Error('QUEST_NOT_FOUND: Unknown festival quest.');
  }

  const existing = await db.query(
    'SELECT quest_id FROM festival_quest_claims WHERE companion_id = $1 AND event_id = $2 AND quest_id = $3',
    [companionId, eventId, questId],
  );
  if (existing.rows.length > 0) {
    throw new Error('ALREADY_CLAIMED: You already claimed this holiday stamp.');
  }

  const progressMap = await computeQuestProgressMap(db, companionId, userId, spec);
  if ((progressMap[quest.id] ?? 0) < quest.targetCount) {
    throw new Error(`QUEST_INCOMPLETE: Progress is ${progressMap[quest.id] ?? 0}/${quest.targetCount}.`);
  }

  const nowIso = now.toISOString();
  let totalCoins = 0;
  let unlockedGrandTrophy = false;

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO festival_quest_claims (companion_id, event_id, quest_id, claimed_at)
       VALUES ($1, $2, $3, $4)`,
      [companionId, eventId, questId, nowIso],
    );

    totalCoins = await grantInventoryItem(tx, companionId, 'currency_star_coin', quest.rewardCoins, 'festival_quest', nowIso);
    await recordCoinLedgerEntry(
      tx,
      companionId,
      quest.rewardCoins,
      totalCoins,
      'festival',
      `${spec.name} Stamp: ${quest.title}`,
    );

    // Check if ALL 4 festival stamps are now completed -> award Grand 3D Pedestal Trophy!
    const allClaims = await tx.query<{ cnt: number }>(
      'SELECT COUNT(*)::int AS cnt FROM festival_quest_claims WHERE companion_id = $1 AND event_id = $2',
      [companionId, eventId],
    );
    if (Number(allClaims.rows[0]?.cnt ?? 0) >= spec.quests.length) {
      unlockedGrandTrophy = true;
      await grantInventoryItem(tx, companionId, spec.grandTrophyItemId, 1, 'festival_grand_trophy', nowIso);
    }
  });

  await awardGrowthXpAndStreak(db, companionId, quest.rewardXp + (unlockedGrandTrophy ? 35 : 0), true, 'wish');

  return {
    ok: true,
    eventId,
    questId,
    earnedCoins: quest.rewardCoins,
    totalCoins,
    unlockedGrandTrophy,
    grandTrophyItemId: unlockedGrandTrophy ? spec.grandTrophyItemId : null,
    grandTrophyName: unlockedGrandTrophy ? spec.grandTrophyName : null,
    message: unlockedGrandTrophy
      ? `All ${spec.name} stamps complete! Earned +${quest.rewardCoins} Star Coins & the limited 3D ${spec.grandTrophyName}!`
      : `Claimed "${quest.title}" (+${quest.rewardCoins} Star Coins, +${quest.rewardXp} XP)!`,
  };
}

export async function buyFestivalShopItem(
  db: DbClient,
  companionId: string,
  eventId: FestivalEventId,
  itemId: string,
  now: Date = new Date(),
) {
  const spec = FESTIVAL_SPECS[eventId];
  const win = computeFestivalWindow(spec, now);
  if (win.status !== 'active') {
    throw new Error(`EVENT_NOT_ACTIVE: ${spec.name} shop is only open while the event is live.`);
  }
  const offer = spec.shopOffers.find((o) => o.itemId === itemId);
  if (!offer) {
    throw new Error('ITEM_NOT_IN_EVENT_SHOP: That item is not part of this festival shop.');
  }

  const nowIso = now.toISOString();
  const itemName = ITEM_CATALOGUE[offer.itemId]?.name ?? offer.itemId;
  let remainingCoins = 0;
  let newQty = 0;

  await db.transaction(async (tx) => {
    const coinRes = await tx.query<{ instance_id: string; quantity: number }>(
      `SELECT instance_id, quantity FROM inventory_items
       WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
      [companionId],
    );
    const have = Number(coinRes.rows[0]?.quantity ?? 0);
    if (have < offer.priceCoins) {
      throw new Error(`INSUFFICIENT_COINS: You need ${offer.priceCoins} Star Coins (you have ${have}).`);
    }
    remainingCoins = have - offer.priceCoins;
    await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
      remainingCoins,
      nowIso,
      coinRes.rows[0].instance_id,
    ]);
    await recordCoinLedgerEntry(
      tx,
      companionId,
      -offer.priceCoins,
      remainingCoins,
      'shop_spend',
      `Bought limited ${itemName} (${spec.name})`,
    );
    newQty = await grantInventoryItem(tx, companionId, offer.itemId, 1, 'festival_shop', nowIso);
  });

  return {
    ok: true,
    eventId,
    itemId: offer.itemId,
    itemName,
    spentCoins: offer.priceCoins,
    remainingCoins,
    ownedQuantity: newQty,
    message: `Picked up ${itemName} for ${offer.priceCoins} Star Coins!`,
  };
}

export async function sealNewYearWishCapsule(
  db: DbClient,
  companionId: string,
  rawWishText: string,
  now: Date = new Date(),
) {
  const spec = FESTIVAL_SPECS.new_year_2027;
  const win = computeFestivalWindow(spec, now);
  if (win.status !== 'active') {
    throw new Error('EVENT_NOT_ACTIVE: The 2027 Wishing Capsule opens on New Year Day (Jan 1, 2027)!');
  }
  const wishText = rawWishText.trim().slice(0, 240);
  if (wishText.length < 3) {
    throw new Error('INVALID_WISH: Write at least a few words for your 2027 New Year Wish.');
  }

  const compRes = await db.query<{ name: string; sprite_id: string | null }>(
    `SELECT c.name, cra.sprite_id
     FROM companions c
     LEFT JOIN companion_runtime_assignments cra ON cra.companion_id = c.id
     WHERE c.id = $1`,
    [companionId],
  );
  const petName = compRes.rows[0]?.name ?? 'Your companion';
  const spriteId = compRes.rows[0]?.sprite_id ?? `local_${companionId}`;
  const petReply = `I tucked your 2027 wish ("${wishText}") right under my favorite lantern! Let’s make every day of the new year cozy, curious, and bright together.`;
  const nowIso = now.toISOString();
  const wishId = generateId('fwsh');
  const memId = generateId('mem');

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO festival_wishes (id, companion_id, event_id, wish_text, pet_reply, created_at)
       VALUES ($1, $2, 'new_year_2027', $3, $4, $5)`,
      [wishId, companionId, wishText, petReply, nowIso],
    );

    const evtId = generateId('evt');
    const summary = `${petName} sealed a 2027 New Year Wishing Capsule: "${wishText}"`;
    await tx.query(
      `INSERT INTO companion_events
        (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
       VALUES ($1, $2, 'PLAYER_CARE', 'player', 'home', NULL, $3, $4::jsonb, 'proud', 0.9, $5, $5, $5)`,
      [evtId, companionId, summary, JSON.stringify({ eventId: 'new_year_2027', wishText }), nowIso],
    );

    await tx.query(
      `INSERT INTO companion_memories
        (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
       VALUES ($1, $2, 'personal', $3::jsonb, $4, '[]'::jsonb, 'home', $5, 'proud', 0.92, 1.0, '["new_year_2027","wish_capsule"]'::jsonb, 'owner_private', 'milestone', $4)`,
      [memId, companionId, JSON.stringify([evtId]), nowIso, summary],
    );

    // Pin a celebratory 2027 Wishing Capsule page directly into the companion's Diary!
    await tx.query(
      `INSERT INTO diary_entries
        (id, companion_id, entry_type, title, body, source_event_ids, verified_claims, validation_status, connector_used, period_start, period_end, created_at)
       VALUES ($1, $2, 'milestone', $3, $4, $5::jsonb, $6::jsonb, 'verified', NULL, $7, $7, $7)`,
      [
        generateId('dry'),
        companionId,
        '2027 New Year Wishing Capsule',
        `Happy New Year! We rang the Golden Wishing Bell and sealed our 2027 wish together:\n\n"${wishText}"\n\n${petReply}`,
        JSON.stringify([evtId]),
        JSON.stringify([summary]),
        nowIso,
      ],
    );
  });

  // Index the milestone into Pinecone semantic memory in the background
  indexMemoriesInBackground(db, companionId, spriteId, [
    {
      id: memId,
      companionId,
      category: 'personal',
      sourceEventIds: [],
      occurredAt: nowIso,
      participants: [],
      destinationId: 'home',
      summary: `${petName} sealed a 2027 New Year Wishing Capsule: "${wishText}"`,
      emotionalContext: 'proud',
      importance: 0.92,
      confidence: 1.0,
      tags: ['new_year_2027', 'wish_capsule'],
      privacyScope: 'owner_private',
      retentionClass: 'milestone',
      createdAt: nowIso,
    },
  ]);

  await awardGrowthXpAndStreak(db, companionId, 25, true, 'wish');

  return {
    ok: true,
    wish: { id: wishId, wishText, petReply, createdAt: nowIso },
    message: 'Sealed your 2027 Wishing Capsule and pinned it into your Diary!',
  };
}

export async function sendNewYearFriendToast(
  db: DbClient,
  senderCompanionId: string,
  recipientCompanionId: string,
  rawMessage?: string,
  now: Date = new Date(),
) {
  const spec = FESTIVAL_SPECS.new_year_2027;
  const win = computeFestivalWindow(spec, now);
  if (win.status !== 'active') {
    throw new Error('EVENT_NOT_ACTIVE: New Year Friend Toasts unlock on Jan 1, 2027!');
  }
  if (senderCompanionId === recipientCompanionId) {
    throw new Error('INVALID_RECIPIENT: Pick a friend to send a New Year Toast!');
  }

  const [senderRes, recipRes] = await Promise.all([
    db.query<{ name: string }>('SELECT name FROM companions WHERE id = $1', [senderCompanionId]),
    db.query<{ name: string; owner_user_id: string }>(
      'SELECT name, owner_user_id FROM companions WHERE id = $1',
      [recipientCompanionId],
    ),
  ]);
  if (recipRes.rows.length === 0) {
    throw new Error('FRIEND_NOT_FOUND: Could not find that companion.');
  }

  const senderName = senderRes.rows[0]?.name ?? 'A friend';
  const recipName = recipRes.rows[0].name;
  const recipUserId = recipRes.rows[0].owner_user_id;
  const todayKey = todayDateKey(now);
  const message = (rawMessage?.trim() || 'Happy New Year 2027! Wishing you cozy adventures ahead!').slice(0, 160);
  const nowIso = now.toISOString();

  const existing = await db.query(
    `SELECT id FROM festival_toasts
     WHERE sender_companion_id = $1 AND recipient_companion_id = $2 AND event_id = 'new_year_2027' AND toast_date = $3`,
    [senderCompanionId, recipientCompanionId, todayKey],
  );
  if (existing.rows.length > 0) {
    throw new Error(`ALREADY_TOASTED: You already sent a New Year Toast to ${recipName} today!`);
  }

  const bonusCoins = 12;
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO festival_toasts (id, sender_companion_id, recipient_companion_id, event_id, toast_date, message, created_at)
       VALUES ($1, $2, $3, 'new_year_2027', $4, $5, $6)`,
      [generateId('ftst'), senderCompanionId, recipientCompanionId, todayKey, message, nowIso],
    );

    const senderBal = await grantInventoryItem(tx, senderCompanionId, 'currency_star_coin', bonusCoins, 'festival_toast', nowIso);
    const recipBal = await grantInventoryItem(tx, recipientCompanionId, 'currency_star_coin', bonusCoins, 'festival_toast', nowIso);
    await recordCoinLedgerEntry(tx, senderCompanionId, bonusCoins, senderBal, 'festival', `New Year Toast to ${recipName}`);
    await recordCoinLedgerEntry(tx, recipientCompanionId, bonusCoins, recipBal, 'festival', `New Year Toast from ${senderName}`);

    await tx.query(
      `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
       VALUES ($1, $2, $3, 'social', $4, $5, $6)`,
      [
        generateId('notif'),
        recipUserId,
        recipientCompanionId,
        `Happy 2027 Toast from ${senderName}!`,
        `${senderName} raised a Golden Lantern Toast to ${recipName}: "${message}" (+${bonusCoins} Star Coins!)`,
        nowIso,
      ],
    );
  });

  return {
    ok: true,
    earnedCoins: bonusCoins,
    recipientName: recipName,
    message: `Sent a Happy 2027 Toast to ${recipName}! Both of you received +${bonusCoins} Star Coins!`,
  };
}
