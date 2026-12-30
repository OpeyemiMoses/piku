import {
  computeHomeSanctuaryBuffs,
  computeQuickSellPrice,
  formatPetHandle,
  generatePetTag,
  getLifeStageSpec,
  getSpeciesPerk,
  ITEM_CATALOGUE,
  type GrowthStage,
} from '@piku/shared';
import { generateId, type DbClient, type DbExecutor } from '@piku/db';

const RARE_WORLD_ITEM_SET = new Set([
  'world_diamond',
  'world_mini_crown',
  'world_ruby_ring',
  'world_gold_key',
  'world_pocket_watch',
  'world_camera',
  'item_sea_glass',
  'item_star_token',
  'item_amethyst_geode',
  'item_sky_rune_shard',
  'item_star_chart',
  'item_crafted_memory_charm',
  'partner_logo_box',
  'partner_logo_pinecone',
  'partner_logo_deepgram',
  'partner_logo_flyio',
  'partner_logo_workos',
  'keep_box_parcel',
  'keep_pinecone_acorn',
  'keep_deepgram_mic',
  'keep_flyio_balloon',
  'keep_workos_compass',
]);

export const DAILY_ARCADE_COIN_CAP = 120;

export function todayUtcStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function recordCoinLedgerEntry(
  tx: DbExecutor,
  companionId: string,
  delta: number,
  balanceAfter: number,
  source: string,
  summary: string,
): Promise<void> {
  if (delta === 0) return;
  await tx.query(
    `INSERT INTO coin_ledger (id, companion_id, delta, balance_after, source, summary, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
    [generateId('cl'), companionId, Math.round(delta), Math.max(0, Math.round(balanceAfter)), source, summary.slice(0, 160)],
  );
}

export async function getRemainingDailyCoinAllowance(
  db: DbClient,
  companionId: string,
  source: string,
  dailyCap: number,
): Promise<number> {
  const todayStart = `${todayUtcStr()}T00:00:00.000Z`;
  const res = await db.query<{ earned: string | number }>(
    `SELECT COALESCE(SUM(delta), 0) AS earned
     FROM coin_ledger
     WHERE companion_id = $1 AND source = $2 AND delta > 0 AND created_at >= $3::timestamptz`,
    [companionId, source, todayStart],
  );
  const earned = Number(res.rows[0]?.earned ?? 0);
  return Math.max(0, dailyCap - earned);
}

export async function countUniqueRareTreasures(db: DbClient, companionId: string): Promise<number> {
  const res = await db.query<{ item_definition_id: string }>(
    'SELECT item_definition_id FROM inventory_items WHERE companion_id = $1 AND quantity > 0',
    [companionId],
  );
  let count = 0;
  for (const r of res.rows) {
    const id = String(r.item_definition_id);
    const def = ITEM_CATALOGUE[id];
    if (RARE_WORLD_ITEM_SET.has(id) || (def?.category === 'collectible' && def.rarity === 'rare')) {
      count += 1;
    }
  }
  return count;
}

export async function getCompanionMechanicsSheet(db: DbClient, companionId: string) {
  const [compRes, plcRes, invRes, ledgerRes] = await Promise.all([
    db.query<{
      id: string;
      name: string;
      pet_tag: string | null;
      species_id: string;
      growth_xp: number;
      growth_stage: string;
      care_streak_days: number;
      last_dividend_date: string | null;
      last_renamed_at: string | null;
    }>(
      `SELECT id, name, pet_tag, species_id, growth_xp, growth_stage, care_streak_days, last_dividend_date, last_renamed_at
       FROM companions WHERE id = $1`,
      [companionId],
    ),
    db.query<{ item_definition_id: string }>(
      'SELECT item_definition_id FROM home_placements WHERE companion_id = $1',
      [companionId],
    ),
    db.query<{ instance_id: string; item_definition_id: string; quantity: number }>(
      'SELECT instance_id, item_definition_id, quantity FROM inventory_items WHERE companion_id = $1 AND quantity > 0 ORDER BY acquired_at DESC',
      [companionId],
    ),
    db.query<{ id: string; delta: number; balance_after: number; source: string; summary: string; created_at: string }>(
      'SELECT id, delta, balance_after, source, summary, created_at FROM coin_ledger WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 20',
      [companionId],
    ),
  ]);

  if (compRes.rows.length === 0) return null;
  const comp = compRes.rows[0];
  let petTag = comp.pet_tag;
  if (!petTag) {
    petTag = generatePetTag(comp.id);
    await db.query('UPDATE companions SET pet_tag = $1 WHERE id = $2', [petTag, comp.id]);
  }

  const stage = (comp.growth_stage as GrowthStage) || 'baby';
  const placedIds = plcRes.rows.map((p) => String(p.item_definition_id));
  const placedSet = new Set(placedIds);
  const uniqueRareCount = await countUniqueRareTreasures(db, companionId);
  const speciesPerk = getSpeciesPerk(comp.species_id);
  const lifeStage = getLifeStageSpec(stage);
  const roomBuffs = computeHomeSanctuaryBuffs(placedIds, uniqueRareCount, stage);

  const today = todayUtcStr();
  const dividendClaimedToday = comp.last_dividend_date === today;
  const starCoins = Number(
    invRes.rows.find((i) => i.item_definition_id === 'currency_star_coin')?.quantity ?? 0,
  );

  // Build sellable excess list (collectibles, crafted items, or unplaced extra furniture)
  const sellableItems = invRes.rows
    .filter((row) => {
      const id = String(row.item_definition_id);
      if (id === 'currency_star_coin' || id === 'item_wall_clock') return false;
      const def = ITEM_CATALOGUE[id];
      if (!def) return false;
      if (def.category === 'clothing' || def.category === 'accessory') return false;
      if ((def.category === 'furniture' || def.category === 'toy') && placedSet.has(id) && Number(row.quantity) <= 1) {
        return false; // Must store away placed furniture before selling it
      }
      return true;
    })
    .slice(0, 24)
    .map((row) => {
      const id = String(row.item_definition_id);
      const def = ITEM_CATALOGUE[id];
      const unitPrice = computeQuickSellPrice(id);
      const maxSellQty = placedSet.has(id) ? Math.max(0, Number(row.quantity) - 1) : Number(row.quantity);
      return {
        itemDefinitionId: id,
        name: def?.name ?? id,
        category: def?.category ?? 'collectible',
        rarity: def?.rarity ?? 'common',
        quantity: Number(row.quantity),
        maxSellQty,
        unitPrice,
      };
    })
    .filter((it) => it.maxSellQty > 0);

  const todayStart = `${today}T00:00:00.000Z`;
  const earnedTodayRes = await db.query<{ earned: string | number; spent: string | number }>(
    `SELECT
       COALESCE(SUM(CASE WHEN delta > 0 THEN delta ELSE 0 END), 0) AS earned,
       COALESCE(SUM(CASE WHEN delta < 0 THEN -delta ELSE 0 END), 0) AS spent
     FROM coin_ledger
     WHERE companion_id = $1 AND created_at >= $2::timestamptz`,
    [companionId, todayStart],
  );

  return {
    companionId: comp.id,
    name: comp.name,
    petTag,
    petHandle: formatPetHandle(comp.name, petTag),
    growthXp: Number(comp.growth_xp ?? 0),
    careStreakDays: Number(comp.care_streak_days ?? 1),
    speciesPerk,
    lifeStage,
    roomBuffs,
    uniqueRareTreasureCount: uniqueRareCount,
    trophyDividend: {
      eligible: roomBuffs.hasTrophyShelf,
      claimedToday: dividendClaimedToday,
      amount: roomBuffs.trophyDailyDividend,
    },
    economy: {
      starCoins,
      earnedToday: Number(earnedTodayRes.rows[0]?.earned ?? 0),
      spentToday: Number(earnedTodayRes.rows[0]?.spent ?? 0),
      arcadeRemainingToday: await getRemainingDailyCoinAllowance(db, companionId, 'arcade_game', DAILY_ARCADE_COIN_CAP),
      ledger: ledgerRes.rows.map((r) => ({
        id: r.id,
        delta: Number(r.delta),
        balanceAfter: Number(r.balance_after),
        source: r.source,
        summary: r.summary,
        createdAt: new Date(String(r.created_at)).toISOString(),
      })),
      sellableItems,
    },
  };
}

export async function claimDailyTrophyDividend(
  db: DbClient,
  companionId: string,
): Promise<{ ok: boolean; earnedCoins: number; totalCoins: number; message: string }> {
  const sheet = await getCompanionMechanicsSheet(db, companionId);
  if (!sheet) throw new Error('NO_COMPANION');
  if (!sheet.trophyDividend.eligible) {
    throw new Error('NO_TROPHY_SHELF: Buy and place the Treasure Trophy Shelf in your room first to earn daily dividends!');
  }
  if (sheet.trophyDividend.claimedToday) {
    throw new Error('ALREADY_CLAIMED: You already collected today’s Trophy Shelf dividend! Come back tomorrow.');
  }

  const bonus = Math.round(sheet.trophyDividend.amount * (1 + sheet.speciesPerk.coinBonusPct / 100));
  const now = new Date().toISOString();
  const today = todayUtcStr();
  let totalCoins = bonus;

  await db.transaction(async (tx) => {
    await tx.query('UPDATE companions SET last_dividend_date = $1 WHERE id = $2', [today, companionId]);
    const exCoins = await tx.query<{ instance_id: string; quantity: number }>(
      `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
      [companionId],
    );
    if (exCoins.rows.length > 0) {
      totalCoins = Number(exCoins.rows[0].quantity) + bonus;
      await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
        totalCoins,
        now,
        exCoins.rows[0].instance_id,
      ]);
    } else {
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
         VALUES ($1, $2, 'currency_star_coin', $3, 'trophy_dividend', $4)`,
        [generateId('inv'), companionId, bonus, now],
      );
    }
    await recordCoinLedgerEntry(
      tx,
      companionId,
      bonus,
      totalCoins,
      'trophy_dividend',
      `Daily Trophy Shelf dividend (${sheet.uniqueRareTreasureCount} rare treasures)`,
    );
  });

  return {
    ok: true,
    earnedCoins: bonus,
    totalCoins,
    message: `Collected +${bonus} Star Coins from your Trophy Shelf gallery!`,
  };
}

export async function quickSellInventoryItem(
  db: DbClient,
  companionId: string,
  itemDefinitionId: string,
  quantity = 1,
): Promise<{ ok: boolean; soldName: string; soldQty: number; earnedCoins: number; totalCoins: number }> {
  const def = ITEM_CATALOGUE[itemDefinitionId];
  if (!def || itemDefinitionId === 'currency_star_coin' || itemDefinitionId === 'item_wall_clock') {
    throw new Error('ITEM_NOT_SELLABLE: That item cannot be sold.');
  }
  const qty = Math.max(1, Math.min(50, Math.floor(Number(quantity) || 1)));
  const unitPrice = computeQuickSellPrice(itemDefinitionId);
  const earnedCoins = unitPrice * qty;
  const now = new Date().toISOString();
  let totalCoins = earnedCoins;

  await db.transaction(async (tx) => {
    const [invRes, plcRes] = await Promise.all([
      tx.query<{ instance_id: string; quantity: number }>(
        'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
        [companionId, itemDefinitionId],
      ),
      tx.query<{ id: string }>(
        'SELECT id FROM home_placements WHERE companion_id = $1 AND item_definition_id = $2',
        [companionId, itemDefinitionId],
      ),
    ]);
    const ownedQty = Number(invRes.rows[0]?.quantity ?? 0);
    const isPlaced = plcRes.rows.length > 0;
    const sellableQty = isPlaced ? Math.max(0, ownedQty - 1) : ownedQty;
    if (sellableQty < qty) {
      throw new Error(
        isPlaced
          ? 'ITEM_PLACED: Store this furniture away from your room before selling it.'
          : 'INSUFFICIENT_QUANTITY: Not enough copies in inventory to sell.',
      );
    }

    const remaining = ownedQty - qty;
    if (remaining <= 0) {
      await tx.query('DELETE FROM inventory_items WHERE instance_id = $1', [invRes.rows[0].instance_id]);
    } else {
      await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
        remaining,
        now,
        invRes.rows[0].instance_id,
      ]);
    }

    const exCoins = await tx.query<{ instance_id: string; quantity: number }>(
      `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
      [companionId],
    );
    if (exCoins.rows.length > 0) {
      totalCoins = Number(exCoins.rows[0].quantity) + earnedCoins;
      await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
        totalCoins,
        now,
        exCoins.rows[0].instance_id,
      ]);
    } else {
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
         VALUES ($1, $2, 'currency_star_coin', $3, 'market_sell', $4)`,
        [generateId('inv'), companionId, earnedCoins, now],
      );
    }

    await recordCoinLedgerEntry(
      tx,
      companionId,
      earnedCoins,
      totalCoins,
      'market_sell',
      `Sold ${qty}x ${def.name} at Bramble Market`,
    );
  });

  return { ok: true, soldName: def.name, soldQty: qty, earnedCoins, totalCoins };
}
