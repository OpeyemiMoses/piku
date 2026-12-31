import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDbClient, runMigrations, type DbClient } from '@piku/db';
import { createApp } from './app.js';
import {
  claimFestivalDailyCheckIn,
  getLiveFestivalsStatus,
  sealNewYearWishCapsule,
  sendNewYearFriendToast,
} from './services/festival-events.service.js';

describe('@piku/api end-to-end & reliability tests', () => {
  let db: DbClient;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    // Ensure all external partner connector IDs are empty during offline unit tests
    process.env.SPRITES_TOKEN = '';
    process.env.SPRITES_CONNECTOR_CONNECTION_ID = '';
    process.env.SPRITES_PINECONE_CONNECTION_ID = '';
    process.env.SPRITES_DEEPGRAM_CONNECTION_ID = '';
    process.env.SPRITES_BOX_CONNECTION_ID = '';
    process.env.WORKOS_CLIENT_ID = '';
    process.env.WORKOS_API_KEY = '';
    process.env.WORKOS_ORGANIZATION_ID = '';
    process.env.PIKU_LIVE_SPRITE_NAME = '';
    db = await createDbClient({ inMemory: true });
    await runMigrations(db);
    app = createApp(db, {
      authSecret: 'test-secret-key-32-bytes-minimum!',
      apiBaseUrl: 'http://localhost:4000',
      webOrigin: 'http://localhost:5173',
      adminApiKey: 'test-admin-key',
    });
  }, 30_000);

  afterAll(async () => {
    await db.close();
  });

  async function req(path: string, options: { method?: string; token?: string; body?: unknown } = {}) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    const res = await app.request(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = (await res.json()) as any;
    return { status: res.status, json };
  }

  it('runs the full PIKU lifecycle: account -> egg -> hatch -> care -> kit adventure -> offline Sprite cycle -> diary -> conversation -> shared social world', async () => {
    // 1. Register User A & receive egg
    const regA = await req('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'alice@piku.test',
        password: 'password123',
        displayName: 'Alice',
        acceptedPrivacyTerms: true,
      },
    });
    expect(regA.status).toBe(201);
    const tokenA = regA.json.token as string;
    expect(regA.json.egg.status).toBe('INCUBATING');

    // 2. Interact with egg until ready to hatch
    for (const action of ['warm', 'talk', 'music'] as const) {
      const r = await req('/api/egg/interact', { method: 'POST', token: tokenA, body: { action } });
      expect(r.status).toBe(200);
    }

    // 3. Hatch companion & verify one-companion invariant on duplicate hatch
    const hatch1 = await req('/api/egg/hatch', {
      method: 'POST',
      token: tokenA,
      body: { companionName: 'Mochi' },
    });
    expect(hatch1.status).toBe(201);
    const mochiId = hatch1.json.companion.profile.id as string;
    expect(hatch1.json.companion.runtime.spriteName).toMatch(/^piku-/);

    const hatchDup = await req('/api/egg/hatch', {
      method: 'POST',
      token: tokenA,
      body: { companionName: 'DuplicateMochi' },
    });
    expect(hatchDup.json.companion.profile.id).toBe(mochiId);

    // 4. Feed & play updates state, personality, preferences, memories
    const feedRes = await req('/api/companion/interact', {
      method: 'POST',
      token: tokenA,
      body: { type: 'feed' },
    });
    expect(feedRes.status).toBe(200);

    const playRes = await req('/api/companion/interact', {
      method: 'POST',
      token: tokenA,
      body: { type: 'play' },
    });
    expect(playRes.status).toBe(200);
    expect(playRes.json.snapshot.version).toBeGreaterThan(1);

    // 5. Fresh-start progression: starter inventory has ONLY clothing & food (zero free furniture!),
    // so player equips starter hat, earns Star Coins via open-world activity, buys lamp, and places it at home!
    const invRes = await req('/api/inventory', { token: tokenA });
    const items = invRes.json.items as Array<{ instance_id: string; item_definition_id: string }>;
    const hat = items.find((i) => i.item_definition_id === 'item_explorer_hat')!;
    expect(hat).toBeTruthy();
    expect(items.some((i) => i.item_definition_id === 'item_warm_lamp')).toBe(false);

    const equipRes = await req('/api/inventory/equip', {
      method: 'POST',
      token: tokenA,
      body: { itemInstanceId: hat.instance_id, equip: true },
    });
    expect(equipRes.status).toBe(200);

    // Earn Star Coins through world play & buy Warm Floor Lamp from the Shop
    await req('/api/world/activity', {
      method: 'POST',
      token: tokenA,
      body: { destinationId: 'arcade', activityTitle: 'Star Catcher', coins: 60 },
    });
    const buyLamp = await req('/api/shop/buy', {
      method: 'POST',
      token: tokenA,
      body: { itemDefinitionId: 'item_warm_lamp' },
    });
    expect(buyLamp.status).toBe(201);
    const boughtLamp = (buyLamp.json.items as Array<{ instance_id: string; item_definition_id: string }>).find(
      (i) => i.item_definition_id === 'item_warm_lamp',
    )!;

    const placeRes = await req('/api/home/placements', {
      method: 'POST',
      token: tokenA,
      body: { itemInstanceId: boughtLamp.instance_id, position: { x: 1.5, y: 0, z: -1 } },
    });
    expect(placeRes.status).toBe(201);

    // 5b. Play a DIFFERENT arcade game (no farming Star Catcher!) to buy Cozy Dining Table + Berry Smoothie
    await req('/api/world/activity', {
      method: 'POST',
      token: tokenA,
      body: { destinationId: 'arcade', activityTitle: 'Neon Snake', coins: 60 },
    });
    const buyTable = await req('/api/shop/buy', {
      method: 'POST',
      token: tokenA,
      body: { itemDefinitionId: 'item_dining_table' },
    });
    expect(buyTable.status).toBe(201);
    expect(buyTable.json.autoPlaced).toBe(true);
    expect(
      (buyTable.json.placements as Array<{ item_definition_id: string }>).some(
        (p) => p.item_definition_id === 'item_dining_table',
      ),
    ).toBe(true);

    const buySmoothie = await req('/api/shop/buy', {
      method: 'POST',
      token: tokenA,
      body: { itemDefinitionId: 'food_berry_smoothie' },
    });
    expect(buySmoothie.status).toBe(201);
    const smoothieItem = (
      buySmoothie.json.items as Array<{ instance_id: string; item_definition_id: string; quantity: number }>
    ).find((i) => i.item_definition_id === 'food_berry_smoothie')!;
    expect(Number(smoothieItem.quantity)).toBe(1);

    // Play once first so hunger/energy are slightly below 100 and perks are observable
    await req('/api/companion/interact', {
      method: 'POST',
      token: tokenA,
      body: { type: 'play' },
    });
    const eatSmoothie = await req('/api/companion/interact', {
      method: 'POST',
      token: tokenA,
      body: { type: 'feed', itemInstanceId: smoothieItem.instance_id },
    });
    expect(eatSmoothie.status).toBe(200);
    expect(eatSmoothie.json.accepted).toBe(true);
    expect(eatSmoothie.json.consumedFoodName).toBe('Meadow Berry Smoothie');
    expect(eatSmoothie.json.appliedBoost.hunger).toBeGreaterThanOrEqual(32);
    expect(eatSmoothie.json.appliedBoost.energy).toBeGreaterThanOrEqual(30);
    expect(eatSmoothie.json.appliedBoost.comfort).toBeGreaterThanOrEqual(16);

    const invAfterEat = await req('/api/inventory', { token: tokenA });
    const smoothieAfter = (
      invAfterEat.json.items as Array<{ instance_id: string; quantity: number }>
    ).find((i) => i.instance_id === smoothieItem.instance_id);
    expect(Number(smoothieAfter?.quantity ?? 0)).toBe(0);

    // 6. Start adventure with compatible kit (and reject incompatible kit)
    const badAdv = await req('/api/adventures', {
      method: 'POST',
      token: tokenA,
      body: { destinationId: 'arcade', kitId: 'kit_beach_day' },
    });
    expect(badAdv.status).toBe(400);

    const goodAdv = await req('/api/adventures', {
      method: 'POST',
      token: tokenA,
      body: { destinationId: 'forest', kitId: 'kit_forest_explorer', objective: 'Find mossy curiosities' },
    });
    expect(goodAdv.status).toBe(201);

    // 7. Trigger offline Sprite simulation cycle & verify idempotency on duplicate key
    const sim1 = await req('/api/ops/simulate', {
      method: 'POST',
      token: tokenA,
      body: { simulatedElapsedMinutes: 120, forceDiary: true, idempotencyKey: 'sim_run_001' },
    });
    expect(sim1.status).toBe(200);
    expect(sim1.json.job.status).toBe('COMPLETED');
    expect(sim1.json.job.eventsCreated).toBeGreaterThan(0);

    const simDup = await req('/api/ops/simulate', {
      method: 'POST',
      token: tokenA,
      body: { simulatedElapsedMinutes: 120, forceDiary: true, idempotencyKey: 'sim_run_001' },
    });
    expect(simDup.json.job.id).toBe(sim1.json.job.id);

    // 8. Verify diary entry, decision traces, and conversation memory retrieval
    const diaryRes = await req('/api/diary', { token: tokenA });
    expect(diaryRes.json.entries.length).toBeGreaterThanOrEqual(1);
    expect(diaryRes.json.entries[0].source_event_ids.length).toBeGreaterThan(0);

    const traceRes = await req('/api/companion/traces', { token: tokenA });
    expect(traceRes.json.traces.length).toBeGreaterThanOrEqual(1);

    const chatRes = await req('/api/conversation', {
      method: 'POST',
      token: tokenA,
      body: { message: 'How was your forest adventure today?' },
    });
    expect(chatRes.status).toBe(200);
    expect(chatRes.json.reply.length).toBeGreaterThan(10);
    expect(chatRes.json.referencedMemories.length).toBeGreaterThan(0);

    // 9. Second player + companion -> shared-world encounter + relationship + block safety
    const regB = await req('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'bob@piku.test',
        password: 'password123',
        displayName: 'Bob',
        acceptedPrivacyTerms: true,
      },
    });
    const tokenB = regB.json.token as string;
    for (const action of ['warm', 'talk', 'music'] as const) {
      await req('/api/egg/interact', { method: 'POST', token: tokenB, body: { action } });
    }
    const hatchB = await req('/api/egg/hatch', {
      method: 'POST',
      token: tokenB,
      body: { companionName: 'Pip' },
    });
    const pipId = hatchB.json.companion.profile.id as string;

    const encRes = await req('/api/social/interact', {
      method: 'POST',
      token: tokenA,
      body: { targetCompanionId: pipId, destinationId: 'park' },
    });
    expect(encRes.status).toBe(201);
    expect(encRes.json.relationship.stage).toBe('acquaintance');

    // Verify both companions have the relationship persisted
    const relB = await req('/api/social/relationships', { token: tokenB });
    expect(relB.json.relationships.length).toBe(1);
    expect(relB.json.relationships[0].otherCompanionId).toBe(mochiId);

    // Block user B and verify further encounters are forbidden
    await req('/api/social/block', {
      method: 'POST',
      token: tokenA,
      body: { targetCompanionId: pipId, reason: 'Testing block enforcement' },
    });
    const blockedEnc = await req('/api/social/interact', {
      method: 'POST',
      token: tokenA,
      body: { targetCompanionId: pipId, destinationId: 'park' },
    });
    expect(blockedEnc.status).toBe(403);
  });

  it('collects 3D partner logo medallions, awards idempotent first-visit keepsakes, and mails pet postcards', async () => {
    const regP = await req('/api/auth/register', {
      method: 'POST',
      body: {
        email: `partner_tester_${Date.now()}@example.com`,
        password: 'password123',
        displayName: 'Partner Explorer',
        acceptedPrivacyTerms: true,
      },
    });
    expect(regP.status).toBe(201);
    const tokenP = regP.json.token as string;
    for (const action of ['warm', 'talk', 'music'] as const) {
      await req('/api/egg/interact', { method: 'POST', token: tokenP, body: { action } });
    }
    const hatchP = await req('/api/egg/hatch', {
      method: 'POST',
      token: tokenP,
      body: { companionName: 'Koko' },
    });
    expect(hatchP.status).toBe(201);

    // 1. Collect sculpted 3D Box Logo Medallion in Bramble Market
    const colRes = await req('/api/world/collect', {
      method: 'POST',
      token: tokenP,
      body: {
        itemId: 'partner_logo_box',
        itemName: 'Box Cobalt Emblem',
        destinationId: 'marketplace',
      },
    });
    expect(colRes.status).toBe(201);
    expect(colRes.json.itemDefinitionId).toBe('partner_logo_box');
    expect(colRes.json.items.some((i: any) => i.item_definition_id === 'partner_logo_box')).toBe(true);

    // 2. First visit to Box Post Office awards 3D keepsake souvenir + coins; second visit is idempotent
    const firstVisit = await req('/api/world/partner-visit', {
      method: 'POST',
      token: tokenP,
      body: {
        placeId: 'box_post',
        placeName: 'Box Post Office',
        keepsakeItemId: 'keep_box_parcel',
        destinationId: 'marketplace',
      },
    });
    expect(firstVisit.status).toBe(201);
    expect(firstVisit.json.firstVisit).toBe(true);
    expect(firstVisit.json.awardedKeepsake.id).toBe('keep_box_parcel');

    const secondVisit = await req('/api/world/partner-visit', {
      method: 'POST',
      token: tokenP,
      body: {
        placeId: 'box_post',
        placeName: 'Box Post Office',
        keepsakeItemId: 'keep_box_parcel',
        destinationId: 'marketplace',
      },
    });
    expect(secondVisit.status).toBe(200);
    expect(secondVisit.json.firstVisit).toBe(false);

    // 3. Pet mails a postcard to a friend from Box Post Office
    const pcRes = await req('/api/world/partner-postcard', {
      method: 'POST',
      token: tokenP,
      body: {
        recipientName: 'Pip',
        message: 'Sunny greetings from Bramble Market!',
        destinationId: 'marketplace',
      },
    });
    expect(pcRes.status).toBe(201);
    expect(pcRes.json.ok).toBe(true);
    expect(pcRes.json.recipientName).toBe('Pip');
  });

  it('enforces pet naming rules & tags, returns species perks/life-stage/buffs, pays Trophy Shelf dividend, and supports quick-sell coin ledger', async () => {
    const regM = await req('/api/auth/register', {
      method: 'POST',
      body: {
        email: `mechanics_${Date.now()}@example.com`,
        password: 'password123',
        displayName: 'Mechanics Player',
        acceptedPrivacyTerms: true,
      },
    });
    const tokenM = regM.json.token as string;
    for (const action of ['warm', 'talk', 'music'] as const) {
      await req('/api/egg/interact', { method: 'POST', token: tokenM, body: { action } });
    }
    // Reject invalid/reserved companion name on hatch
    const badHatch = await req('/api/egg/hatch', {
      method: 'POST',
      token: tokenM,
      body: { companionName: 'admin' },
    });
    expect(badHatch.status).toBe(400);

    // Valid name normalizes title-case and assigns unique 4-digit petTag
    const goodHatch = await req('/api/egg/hatch', {
      method: 'POST',
      token: tokenM,
      body: { companionName: '  mochi   bun ' },
    });
    expect(goodHatch.status).toBe(201);
    expect(goodHatch.json.companion.profile.name).toBe('Mochi Bun');
    expect(goodHatch.json.companion.profile.petTag).toMatch(/^\d{4}$/);

    // Collect a rare diamond (+25 base coins + species perk bonus) and verify mechanics sheet & coin ledger
    const findRes = await req('/api/world/collect', {
      method: 'POST',
      token: tokenM,
      body: { itemId: 'diamond', itemName: 'Brilliant Diamond', destinationId: 'forest' },
    });
    expect(findRes.status).toBe(201);
    expect(findRes.json.earnedCoins).toBeGreaterThanOrEqual(25);

    const mechRes = await req('/api/companion/mechanics', { token: tokenM });
    expect(mechRes.status).toBe(200);
    expect(mechRes.json.mechanics.petHandle).toMatch(/^Mochi Bun#\d{4}$/);
    expect(mechRes.json.mechanics.speciesPerk.perkTitle).toBeTruthy();
    expect(mechRes.json.mechanics.lifeStage.stage).toBe('baby');
    expect(mechRes.json.mechanics.economy.ledger.length).toBeGreaterThan(0);

    // Single copy cannot be quick-sold (spare requires > 1 copy!)
    const sellSingle = await req('/api/economy/sell', {
      method: 'POST',
      token: tokenM,
      body: { itemDefinitionId: 'world_diamond', quantity: 1 },
    });
    expect(sellSingle.status).toBe(400);
    expect(sellSingle.json.error).toBe('NO_SPARE_COPIES');

    // Find a second diamond -> now 1 spare copy can be quick-sold cleanly
    await req('/api/world/collect', {
      method: 'POST',
      token: tokenM,
      body: { itemId: 'diamond', itemName: 'Brilliant Diamond', destinationId: 'forest' },
    });
    const sellRes = await req('/api/economy/sell', {
      method: 'POST',
      token: tokenM,
      body: { itemDefinitionId: 'world_diamond', quantity: 1 },
    });
    expect(sellRes.status).toBe(200);
    expect(sellRes.json.earnedCoins).toBeGreaterThan(0);

    // Rename companion cleanly
    const renameRes = await req('/api/companion/name', {
      method: 'PATCH',
      token: tokenM,
      body: { name: 'starlight pip' },
    });
    expect(renameRes.status).toBe(200);
    expect(renameRes.json.name).toBe('Starlight Pip');
  });

  it('supports Player-to-Player Bazaar atomic escrow & bargain furniture resale plus Crafted Friendship Charm gifting & 3D unwrap inbox', async () => {
    const mkUser = async (email: string, petName: string) => {
      const r = await req('/api/auth/register', {
        method: 'POST',
        body: { email, password: 'password123', displayName: petName, acceptedPrivacyTerms: true },
      });
      const tok = r.json.token as string;
      for (const action of ['warm', 'talk', 'music'] as const) {
        await req('/api/egg/interact', { method: 'POST', token: tok, body: { action } });
      }
      const h = await req('/api/egg/hatch', { method: 'POST', token: tok, body: { companionName: petName } });
      return { token: tok, companionId: h.json.companion.profile.id as string };
    };

    const seller = await mkUser(`bazaar_seller_${Date.now()}@example.com`, 'Clover');
    const buyer = await mkUser(`bazaar_buyer_${Date.now()}@example.com`, 'Biscuit');

    // Give seller 1 diamond first -> listing with only 1 copy MUST fail (spare requires > 1)
    await req('/api/world/collect', {
      method: 'POST',
      token: seller.token,
      body: { itemId: 'diamond', itemName: 'Brilliant Diamond', destinationId: 'forest' },
    });
    const listSingle = await req('/api/bazaar/listings', {
      method: 'POST',
      token: seller.token,
      body: { itemDefinitionId: 'world_diamond', priceCoins: 18 },
    });
    expect(listSingle.status).toBe(400);
    expect(listSingle.json.error).toBe('NO_SPARE_COPIES');

    // Give seller a 2nd & 3rd diamond (now 2 true spares) & buyer coins/item
    await req('/api/world/collect', {
      method: 'POST',
      token: seller.token,
      body: { itemId: 'diamond', itemName: 'Brilliant Diamond', destinationId: 'forest' },
    });
    await req('/api/world/collect', {
      method: 'POST',
      token: seller.token,
      body: { itemId: 'diamond', itemName: 'Brilliant Diamond', destinationId: 'forest' },
    });
    await req('/api/world/collect', {
      method: 'POST',
      token: buyer.token,
      body: { itemId: 'diamond', itemName: 'Brilliant Diamond', destinationId: 'forest' },
    });

    // 1. Seller lists 2 spare diamonds on Player Bazaar for 24 coins -> escrowed cleanly (keeping 1 copy for self!)
    const listRes = await req('/api/bazaar/listings', {
      method: 'POST',
      token: seller.token,
      body: { itemDefinitionId: 'world_diamond', quantity: 2, priceCoins: 24, note: 'Sparkly 2-pack bargain!' },
    });
    expect(listRes.status).toBe(201);
    expect(listRes.json.quantity).toBe(2);
    const listingId = listRes.json.listingId as string;

    // 2. Buyer sees it in Bazaar & buys it atomically -> buyer gets both diamonds, seller gets coins + sale notification
    const bzrView = await req('/api/bazaar', { token: buyer.token });
    expect(bzrView.status).toBe(200);
    expect(bzrView.json.listings.some((l: any) => l.id === listingId && l.quantity === 2)).toBe(true);

    const buyRes = await req(`/api/bazaar/listings/${listingId}/buy`, {
      method: 'POST',
      token: buyer.token,
    });
    expect(buyRes.status).toBe(200);
    expect(buyRes.json.priceCoins).toBe(24);

    const sellerNotifs = await req('/api/notifications', { token: seller.token });
    expect(sellerNotifs.json.notifications.some((n: any) => String(n.title).includes('Bazaar Sale'))).toBe(true);

    // 3. Buyer crafts or acquires a Woven Friendship Charm & gifts it to Seller -> solidifies friendship + appears in Seller's unopened gift inbox!
    await req('/api/world/collect', {
      method: 'POST',
      token: buyer.token,
      body: { itemId: 'item_crafted_memory_charm', itemName: 'Woven Friendship Charm', destinationId: 'marketplace' },
    });
    const giftRes = await req('/api/social/gift', {
      method: 'POST',
      token: buyer.token,
      body: {
        targetCompanionId: seller.companionId,
        giftKind: 'item',
        itemDefinitionId: 'item_crafted_memory_charm',
        note: 'Best buddies forever!',
      },
    });
    expect(giftRes.status).toBe(201);
    expect(['acquaintance', 'familiar', 'friend', 'close_friend']).toContain(giftRes.json.relationship.stage);

    const inboxRes = await req('/api/social/gifts/inbox', { token: seller.token });
    expect(inboxRes.status).toBe(200);
    expect(inboxRes.json.unopened.length).toBe(1);
    expect(inboxRes.json.unopened[0].isFriendshipMilestone).toBe(true);

    // 4. Seller unwraps & opens gift in 3D -> moves out of unopened inbox
    const openRes = await req(`/api/social/gifts/${inboxRes.json.unopened[0].id}/open`, {
      method: 'POST',
      token: seller.token,
    });
    expect(openRes.status).toBe(200);
    const inboxAfter = await req('/api/social/gifts/inbox', { token: seller.token });
    expect(inboxAfter.json.unopened.length).toBe(0);
  }, 15_000);

  it('performs true autonomous pantry self-feeding and nap self-care when away or idle and reports them in catchup', async () => {
    const regI = await req('/api/auth/register', {
      method: 'POST',
      body: {
        email: `idle_life_${Date.now()}@example.com`,
        password: 'password123',
        displayName: 'Idle Tester',
        acceptedPrivacyTerms: true,
      },
    });
    const tokI = regI.json.token as string;
    for (const action of ['warm', 'talk', 'music'] as const) {
      await req('/api/egg/interact', { method: 'POST', token: tokI, body: { action } });
    }
    const hatchI = await req('/api/egg/hatch', { method: 'POST', token: tokI, body: { companionName: 'Nori' } });
    const noriId = hatchI.json.companion.profile.id as string;

    // Make Nori hungry & tired and backdate last_simulated_at & last_player_seen_at to simulate 2 hours away
    await db.query(
      `UPDATE companion_state_snapshots
       SET needs_json = '{"hunger":34,"energy":32,"rest":30,"stimulation":60,"comfort":55,"social":50}'::jsonb,
           last_simulated_at = NOW() - INTERVAL '2 hours',
           last_player_seen_at = NOW() - INTERVAL '2 hours'
       WHERE companion_id = $1`,
      [noriId],
    );

    const catchup = await req('/api/companion/catchup', { token: tokI });
    expect(catchup.status).toBe(200);
    expect(catchup.json.awayMinutes).toBeGreaterThanOrEqual(100);
    expect(Array.isArray(catchup.json.selfCareActions)).toBe(true);
    expect(catchup.json.selfCareActions.length).toBeGreaterThan(0);
  }, 15_000);

  it('powers Phase 4: real-only live multiplayer presence, friend requests by Pet Tag, persistent noticeboard, owner chat, and meetups with +20 coin bonus', async () => {
    // Register two real users (Alice + Bob) and hatch both
    const regA = await req('/api/auth/register', {
      method: 'POST',
      body: { email: 'alice-p4@piku.test', password: 'password123', displayName: 'Alice', acceptedPrivacyTerms: true },
    });
    expect(regA.status).toBe(201);
    const tokA = regA.json.token as string;
    const userAId = regA.json.user.id as string;
    for (const action of ['warm', 'talk', 'music'] as const) {
      await req('/api/egg/interact', { method: 'POST', token: tokA, body: { action } });
    }
    const hatchA = await req('/api/egg/hatch', {
      method: 'POST',
      token: tokA,
      body: { companionName: 'Pippin' },
    });
    expect(hatchA.status).toBe(201);
    const compAId = hatchA.json.companion.profile.id as string;
    const handleA = hatchA.json.companion.profile.petHandle as string;

    const regB = await req('/api/auth/register', {
      method: 'POST',
      body: { email: 'bob-p4@piku.test', password: 'password123', displayName: 'Bob', acceptedPrivacyTerms: true },
    });
    expect(regB.status).toBe(201);
    const tokB = regB.json.token as string;
    const userBId = regB.json.user.id as string;
    for (const action of ['warm', 'talk', 'music'] as const) {
      await req('/api/egg/interact', { method: 'POST', token: tokB, body: { action } });
    }
    const hatchB = await req('/api/egg/hatch', {
      method: 'POST',
      token: tokB,
      body: { companionName: 'Bramble' },
    });
    expect(hatchB.status).toBe(201);
    const compBId = hatchB.json.companion.profile.id as string;

    // 1. Live multiplayer heartbeat & zero seed_% filler bots
    const hbA = await req('/api/world/live-presence', {
      method: 'POST',
      token: tokA,
      body: { destinationId: 'beach', x: 14.5, z: -8.2, yaw: 1.25, animationClip: 'walk', outfitState: 'full', isOnline: true },
    });
    expect(hbA.status).toBe(200);

    const peersForB = await req('/api/world/live-presence?destination=beach', { token: tokB });
    expect(peersForB.status).toBe(200);
    expect(peersForB.json.peers.every((p: any) => !String(p.ownerUserId).startsWith('seed_'))).toBe(true);
    const alicePeer = peersForB.json.peers.find((p: any) => p.companionId === compAId);
    expect(alicePeer).toBeDefined();
    expect(alicePeer.isOnline).toBe(true);
    expect(alicePeer.x).toBeCloseTo(14.5, 1);
    expect(alicePeer.animationClip).toBe('walk');

    // 2. Search by Pet Tag + two-way Friend Request -> Accept -> Remove
    const searchRes = await req(`/api/friends/search?q=${encodeURIComponent(handleA)}`, { token: tokB });
    expect(searchRes.status).toBe(200);
    expect(searchRes.json.results.some((r: any) => r.companionId === compAId)).toBe(true);

    const sendReq = await req('/api/friends/requests', {
      method: 'POST',
      token: tokB,
      body: { targetCompanionId: compAId },
    });
    expect(sendReq.status).toBe(201);
    expect(sendReq.json.status).toBe('pending');

    const reqsA = await req('/api/friends/requests', { token: tokA });
    expect(reqsA.status).toBe(200);
    expect(reqsA.json.incoming.length).toBe(1);
    const reqId = reqsA.json.incoming[0].id as string;

    const acceptRes = await req(`/api/friends/requests/${reqId}/respond`, {
      method: 'POST',
      token: tokA,
      body: { action: 'accept' },
    });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.json.status).toBe('ACCEPTED');

    const relsA = await req('/api/social/relationships', { token: tokA });
    expect(relsA.json.relationships.some((r: any) => r.otherCompanionId === compBId && r.stage === 'friend')).toBe(true);

    // 3. Persistent Shared Community Noticeboard (post -> list -> like -> delete)
    const postNote = await req('/api/world/noticeboard', {
      method: 'POST',
      token: tokA,
      body: { destinationId: 'beach', text: 'Found a glowing seashell by Tideglass Pier!' },
    });
    expect(postNote.status).toBe(201);
    const noteId = postNote.json.note.id as string;

    const notesB = await req('/api/world/noticeboard?destination=beach', { token: tokB });
    expect(notesB.status).toBe(200);
    expect(notesB.json.notes.some((n: any) => n.id === noteId && n.authorPetName === 'Pippin')).toBe(true);

    const likeNote = await req(`/api/world/noticeboard/${noteId}/like`, { method: 'POST', token: tokB });
    expect(likeNote.status).toBe(200);
    expect(likeNote.json.liked).toBe(true);
    expect(likeNote.json.likesCount).toBe(1);

    const delNote = await req(`/api/world/noticeboard/${noteId}`, { method: 'DELETE', token: tokA });
    expect(delNote.status).toBe(200);

    // 4. Owner-to-Owner Direct Chat + World Chat
    const dmSend = await req(`/api/owners/chat/${userBId}`, {
      method: 'POST',
      token: tokA,
      body: { body: 'Hey Bob! Want to meet at Tideglass Beach?' },
    });
    expect(dmSend.status).toBe(201);

    const threadsB = await req('/api/owners/chat/threads', { token: tokB });
    expect(threadsB.status).toBe(200);
    expect(threadsB.json.totalUnread).toBeGreaterThanOrEqual(1);

    const dmReadB = await req(`/api/owners/chat/${userAId}`, { token: tokB });
    expect(dmReadB.status).toBe(200);
    expect(dmReadB.json.messages.some((m: any) => m.body.includes('Tideglass Beach'))).toBe(true);

    const wChatA = await req('/api/world/chat', {
      method: 'POST',
      token: tokA,
      body: { destinationId: 'beach', body: 'Hello everyone on the boardwalk!' },
    });
    expect(wChatA.status).toBe(201);
    const wChatList = await req('/api/world/chat?destination=beach', { token: tokB });
    expect(wChatList.json.messages.some((m: any) => m.body.includes('boardwalk'))).toBe(true);

    // 5. Owner Meetups: Host -> Join (+20 coins for joiner & host!) -> Close
    const invBBefore = await req('/api/inventory', { token: tokB });
    const coinsBBefore = Number(
      invBBefore.json.items.find((i: any) => i.item_definition_id === 'currency_star_coin')?.quantity ?? 0,
    );

    const hostMeetup = await req('/api/meetups', {
      method: 'POST',
      token: tokA,
      body: { destinationId: 'beach', title: 'Sunset Bonfire Meetup', spotX: 4, spotZ: 8 },
    });
    expect(hostMeetup.status).toBe(201);
    const meetupId = hostMeetup.json.meetup.id as string;

    const joinMeetup = await req(`/api/meetups/${meetupId}/join`, { method: 'POST', token: tokB });
    expect(joinMeetup.status).toBe(200);
    expect(joinMeetup.json.bonusCoins).toBe(20);
    expect(joinMeetup.json.destinationId).toBe('beach');

    const invBAfter = await req('/api/inventory', { token: tokB });
    const coinsBAfter = Number(
      invBAfter.json.items.find((i: any) => i.item_definition_id === 'currency_star_coin')?.quantity ?? 0,
    );
    expect(coinsBAfter).toBe(coinsBBefore + 20);

    const closeRes = await req(`/api/meetups/${meetupId}/close`, { method: 'POST', token: tokA });
    expect(closeRes.status).toBe(200);

    // 6. Clean @username handle update & search
    const updUserA = await req('/api/account/username', {
      method: 'PATCH',
      token: tokA,
      body: { username: 'alice_meadow' },
    });
    expect(updUserA.status).toBe(200);
    expect(updUserA.json.username).toBe('alice_meadow');

    const searchByUsername = await req('/api/friends/search?q=@alice_meadow', { token: tokB });
    expect(searchByUsername.status).toBe(200);
    expect(searchByUsername.json.results.some((r: any) => r.companionId === compAId && r.petHandle === '@alice_meadow')).toBe(
      true,
    );

    // 7. Online-only Home Visits, Host sees Live Visitor, and Host Kick-Out!
    // First simulate Alice offline -> Bob's visit MUST be rejected with 409 HOST_OFFLINE
    await db.query(`UPDATE users SET last_seen_at = NOW() - INTERVAL '5 minutes' WHERE id = $1`, [userAId]);
    await db.query(`UPDATE world_live_presence SET is_online = FALSE, updated_at = NOW() - INTERVAL '5 minutes' WHERE user_id = $1`, [
      userAId,
    ]);
    const offlineVisit = await req(`/api/social/visit/${compAId}`, { method: 'POST', token: tokB });
    expect(offlineVisit.status).toBe(409);
    expect(offlineVisit.json.error).toBe('HOST_OFFLINE');

    // Bring Alice back online via heartbeat -> Bob can visit & Alice sees Bob live in her home!
    const pingA = await req('/api/account/heartbeat', { method: 'POST', token: tokA });
    expect(pingA.status).toBe(200);

    const liveVisit = await req(`/api/social/visit/${compAId}`, { method: 'POST', token: tokB });
    expect(liveVisit.status).toBe(201);
    const visitId = liveVisit.json.visit.visitId as string;
    expect(visitId).toBeTruthy();

    const hostSees = await req('/api/social/home/visitors', { token: tokA });
    expect(hostSees.status).toBe(200);
    expect(hostSees.json.visitors.some((v: any) => v.visitId === visitId && v.visitorCompanionId === compBId)).toBe(true);

    // Alice kicks Bob out -> Bob's visit heartbeat immediately reports KICKED!
    const kickRes = await req(`/api/social/home/visitors/${visitId}/kick`, { method: 'POST', token: tokA });
    expect(kickRes.status).toBe(200);

    const bobPoll = await req(`/api/social/visit/${visitId}/heartbeat`, {
      method: 'POST',
      token: tokB,
      body: { x: 0, z: 1, yaw: 0, animationClip: 'idle' },
    });
    expect(bobPoll.status).toBe(200);
    expect(bobPoll.json.status).toBe('KICKED');

    // 8. Coin-based photo capture: Photo Booth costs 10 Star Coins, Field Camera costs 5, and low balance is rejected
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=';
    const invBeforePhoto = await req('/api/inventory', { token: tokA });
    const coinsBeforePhoto = Number(
      invBeforePhoto.json.items.find((i: any) => i.item_definition_id === 'currency_star_coin')?.quantity ?? 0,
    );
    const boothSnap = await req('/api/photos', {
      method: 'POST',
      token: tokA,
      body: { source: 'player_photobooth', destinationId: 'beach', caption: 'Pier Postcard', imageDataUrl: tinyPng },
    });
    expect(boothSnap.status).toBe(201);
    expect(boothSnap.json.costCoins).toBe(10);
    expect(boothSnap.json.remainingCoins).toBe(coinsBeforePhoto - 10);

    const camSnap = await req('/api/photos', {
      method: 'POST',
      token: tokA,
      body: { source: 'player_camera', destinationId: 'beach', caption: 'Field Snap', imageDataUrl: tinyPng },
    });
    expect(camSnap.status).toBe(201);
    expect(camSnap.json.costCoins).toBe(5);
    expect(camSnap.json.remainingCoins).toBe(coinsBeforePhoto - 15);

    // Zero out Alice's Star Coins -> taking another photo MUST be rejected with 400 INSUFFICIENT_COINS
    await db.query(
      `UPDATE inventory_items SET quantity = 2 WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
      [compAId],
    );
    const brokeSnap = await req('/api/photos', {
      method: 'POST',
      token: tokA,
      body: { source: 'player_camera', destinationId: 'beach', caption: 'Should fail', imageDataUrl: tinyPng },
    });
    expect(brokeSnap.status).toBe(400);
    expect(brokeSnap.json.error).toBe('INSUFFICIENT_COINS');

    // 9. Anti-coin-farming cooldown on repeated world landmark mini-games (e.g. Inspect Giant Mushroom)
    const firstShroom = await req('/api/world/activity', {
      method: 'POST',
      token: tokA,
      body: {
        destinationId: 'forest',
        activityTitle: 'Inspect Giant Mushroom',
        summary: 'Bounced on giant toadstools!',
        coins: 20,
      },
    });
    expect(firstShroom.status).toBe(201);
    expect(firstShroom.json.earnedCoins).toBe(20);
    expect(firstShroom.json.cooldownActive).toBe(false);

    const spamShroom = await req('/api/world/activity', {
      method: 'POST',
      token: tokA,
      body: {
        destinationId: 'forest',
        activityTitle: 'Inspect Giant Mushroom',
        summary: 'Bounced on giant toadstools again!',
        coins: 20,
      },
    });
    expect(spamShroom.status).toBe(201);
    expect(spamShroom.json.earnedCoins).toBe(0);
    expect(spamShroom.json.cooldownActive).toBe(true);
    expect(spamShroom.json.cooldownRemainingSeconds).toBeGreaterThan(0);

    // 10. Pet name can only be changed while Baby; once grown to Sprout, rename MUST return 403 RENAME_LOCKED
    await db.query(`UPDATE companions SET growth_stage = 'sprout' WHERE id = $1`, [compAId]);
    const lockedRename = await req('/api/companion/name', {
      method: 'PATCH',
      token: tokA,
      body: { name: 'TooLateName' },
    });
    expect(lockedRename.status).toBe(403);
    expect(lockedRename.json.error).toBe('RENAME_LOCKED');

    // 10. Remove friend cleanly
    const unfriend = await req(`/api/friends/${compBId}`, { method: 'DELETE', token: tokA });
    expect(unfriend.status).toBe(200);

    // 11. Partner judge upgrades: Deepgram hands-free voice commands, Pinecone hybrid swarm + kindred spirits, Box reading satchel + shared almanac
    const voiceExplore = await req('/api/voice/command', {
      method: 'POST',
      token: tokA,
      body: { transcript: 'Let us go explore Mosslight Forest', language: 'en' },
    });
    expect(voiceExplore.status).toBe(200);
    expect(voiceExplore.json.ok).toBe(true);
    expect(voiceExplore.json.action.type).toBe('travel');
    expect(voiceExplore.json.action.target).toBe('forest');

    const voiceGoHome = await req('/api/voice/command', {
      method: 'POST',
      token: tokA,
      body: { transcript: 'Go back home.', language: 'en' },
    });
    expect(voiceGoHome.status).toBe(200);
    expect(voiceGoHome.json.ok).toBe(true);
    expect(voiceGoHome.json.action.type).toBe('travel');
    expect(voiceGoHome.json.action.target).toBe('home');

    const voiceSpanishFeed = await req('/api/voice/command', {
      method: 'POST',
      token: tokA,
      body: { transcript: 'Quiero comer un snack', language: 'es' },
    });
    expect(voiceSpanishFeed.status).toBe(200);
    expect(voiceSpanishFeed.json.action.type).toBe('care_feed');

    const hybridSearch = await req('/api/memories/brain/search', {
      method: 'POST',
      token: tokA,
      body: { query: 'forest mushroom adventure', scope: 'hybrid', topK: 5 },
    });
    expect(hybridSearch.status).toBe(200);
    expect(Array.isArray(hybridSearch.json.hits)).toBe(true);
    expect(Array.isArray(hybridSearch.json.collectiveHits)).toBe(true);
    expect(hybridSearch.json.collectiveNamespace).toBe('world_collective');

    // Have Bob log an activity in Mosslight Forest so Alice & Bob genuinely share forest hangout vibes
    await req('/api/world/activity', {
      method: 'POST',
      token: tokB,
      body: {
        destinationId: 'forest',
        activityTitle: 'Mosslight Trail Stroll',
        summary: 'Discovered glowing moss along the woodland stream!',
        coins: 10,
      },
    });

    const kindredRes = await req('/api/memories/brain/kindred', { token: tokA });
    expect(kindredRes.status).toBe(200);
    expect(Array.isArray(kindredRes.json.matches)).toBe(true);
    expect(kindredRes.json.matches.length).toBeGreaterThan(0);
    expect(kindredRes.json.matches.some((m: any) => m.companionId === compBId)).toBe(true);

    const readingDrop = await req('/api/vault/box/reading', {
      method: 'POST',
      token: tokA,
      body: { title: 'Beach Wish', note: 'Would love to find seashells at Tideglass Beach this weekend!' },
    });
    expect(readingDrop.status).toBe(201);
    expect(readingDrop.json.boxPath).toContain('/Reading/');
    expect(readingDrop.json.suggestedDestination.id).toBe('beach');

    const sharedChronicle = await req('/api/vault/box/chronicle', {
      method: 'POST',
      token: tokA,
      body: { friendCompanionId: compBId, friendName: 'Bramble' },
    });
    expect(sharedChronicle.status).toBe(201);
    expect(sharedChronicle.json.mode).toBe('shared_friendship_almanac');
    expect(sharedChronicle.json.boxPath).toContain('/Shared/');
    expect(sharedChronicle.json.filesReadCount).toBeGreaterThanOrEqual(1);
    expect(sharedChronicle.json.suggestedDestination.id).toBe('beach');
    expect(String(sharedChronicle.json.markdown)).toContain('Bramble');

    // 12. Partner Emblem Vault: partner-specific riddles/ciphers, no answer leak, progressive tier escalation & sellable spares
    const badVault = await req('/api/world/partner-vault/not_a_partner', { token: tokA });
    expect(badVault.status).toBe(400);

    const vault1 = await req('/api/world/partner-vault/box_post', { token: tokA });
    expect(vault1.status).toBe(200);
    expect(vault1.json.partnerName).toBe('Box');
    expect(vault1.json.logoItemId).toBe('partner_logo_box');
    expect(vault1.json.currentTier).toBe(1);
    expect(vault1.json.ownedQty).toBe(0);
    expect(vault1.json.challenge).toBeTruthy();
    expect(vault1.json.challenge.acceptedAnswers).toBeUndefined();
    expect(vault1.json.challenge.canonicalAnswer).toBeUndefined();

    // Wrong guess rejected cleanly
    const wrongGuess = await req('/api/world/partner-vault/box_post/solve', {
      method: 'POST',
      token: tokA,
      body: { answer: 'definitely_wrong_zzz_999' },
    });
    expect(wrongGuess.status).toBe(200);
    expect(wrongGuess.json.correct).toBe(false);

    // Solve Tier 1 puzzle -> unlocks first 3D Emblem + Did You Know partner fact + escalates to Tier 2
    const t1Row = await db.query<{ answer: string }>(
      `SELECT active_challenge_json->>'canonicalAnswer' AS answer FROM partner_vault_progress WHERE companion_id = $1 AND place_id = 'box_post'`,
      [compAId],
    );
    const t1Answer = t1Row.rows[0]?.answer ?? '';
    expect(t1Answer.length).toBeGreaterThan(0);

    const solve1 = await req('/api/world/partner-vault/box_post/solve', {
      method: 'POST',
      token: tokA,
      body: { answer: t1Answer },
    });
    expect(solve1.status).toBe(200);
    expect(solve1.json.correct).toBe(true);
    expect(solve1.json.awardedItemId).toBe('partner_logo_box');
    expect(solve1.json.ownedQty).toBe(1);
    expect(solve1.json.spareQty).toBe(0);
    expect(solve1.json.nextTier).toBe(2);
    expect(solve1.json.cooldownSeconds).toBe(0);
    expect(String(solve1.json.didYouKnow).length).toBeGreaterThan(20);

    // Reroll Tier 2 puzzle and solve it -> awards sellable spare (#2) and engages spare cooldown
    const reroll2 = await req('/api/world/partner-vault/box_post/reroll', {
      method: 'POST',
      token: tokA,
    });
    expect(reroll2.status).toBe(200);
    expect(reroll2.json.currentTier).toBe(2);
    expect(reroll2.json.challenge.tier).toBe(2);

    const t2Row = await db.query<{ answer: string }>(
      `SELECT active_challenge_json->>'canonicalAnswer' AS answer FROM partner_vault_progress WHERE companion_id = $1 AND place_id = 'box_post'`,
      [compAId],
    );
    const t2Answer = t2Row.rows[0]?.answer ?? '';
    expect(t2Answer.length).toBeGreaterThan(0);

    const solve2 = await req('/api/world/partner-vault/box_post/solve', {
      method: 'POST',
      token: tokA,
      body: { answer: t2Answer },
    });
    expect(solve2.status).toBe(200);
    expect(solve2.json.correct).toBe(true);
    expect(solve2.json.ownedQty).toBe(2);
    expect(solve2.json.spareQty).toBe(1);
    expect(solve2.json.nextTier).toBe(3);
    expect(solve2.json.cooldownSeconds).toBeGreaterThan(0);

    // Immediate 3rd attempt blocked by spare cooldown
    const blocked3 = await req('/api/world/partner-vault/box_post/solve', {
      method: 'POST',
      token: tokA,
      body: { answer: 'anything' },
    });
    expect(blocked3.status).toBe(200);
    expect(blocked3.json.correct).toBe(false);
    expect(String(blocked3.json.message).toLowerCase()).toContain('recharging');

    // 13. Live Holiday Festival Events (Cozy Christmas Finale 4d left + Starlight New Year 2027 8-day festival)
    const festStatus = await req('/api/festivals/status', { token: tokA });
    expect(festStatus.status).toBe(200);
    const xmasEv = festStatus.json.events.find((e: any) => e.id === 'christmas_2026');
    const nyEv = festStatus.json.events.find((e: any) => e.id === 'new_year_2027');
    expect(xmasEv).toBeTruthy();
    expect(xmasEv.totalDays).toBe(4);
    expect(nyEv).toBeTruthy();
    expect(nyEv.totalDays).toBe(8);

    // Ensure Alice has Star Coins for the limited holiday stall
    await db.query(
      `UPDATE inventory_items SET quantity = 150 WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
      [compAId],
    );

    if (xmasEv.status === 'active') {
      const xmasCheckin = await req('/api/festivals/christmas_2026/checkin', { method: 'POST', token: tokA });
      expect(xmasCheckin.status).toBe(201);
      expect(xmasCheckin.json.day).toBe(1);
      expect(xmasCheckin.json.awardedItemId).toBe('fest_gingerbread_cookie');

      // Second check-in same day rejected cleanly
      const xmasDup = await req('/api/festivals/christmas_2026/checkin', { method: 'POST', token: tokA });
      expect(xmasDup.status).toBe(400);
      expect(xmasDup.json.error).toBe('ALREADY_CLAIMED_TODAY');

      // Buy limited holiday cocoa from Christmas stall
      const buyCocoa = await req('/api/festivals/christmas_2026/shop/buy', {
        method: 'POST',
        token: tokA,
        body: { itemId: 'fest_peppermint_cocoa' },
      });
      expect(buyCocoa.status).toBe(201);
      expect(buyCocoa.json.itemId).toBe('fest_peppermint_cocoa');
    }

    if (nyEv.status === 'upcoming') {
      // New Year 2027 check-in & wish MUST be gated with 409 EVENT_NOT_ACTIVE before Jan 1, 2027
      const earlyNy = await req('/api/festivals/new_year_2027/checkin', { method: 'POST', token: tokA });
      expect(earlyNy.status).toBe(409);
      expect(earlyNy.json.error).toBe('EVENT_NOT_ACTIVE');
    }

    // Time-verified New Year 2027 8-day window (Jan 2, 2027): check-in, Wishing Capsule in Diary, and Friend Toast
    const nyDate = new Date('2027-01-02T12:00:00.000Z');
    const nyLive = await getLiveFestivalsStatus(db, compAId, userAId, nyDate);
    const nyLiveEv = nyLive.events.find((e) => e.id === 'new_year_2027')!;
    expect(nyLiveEv.status).toBe('active');
    expect(nyLiveEv.remainingDays).toBeGreaterThanOrEqual(7);

    const nyCheckin = await claimFestivalDailyCheckIn(db, compAId, 'new_year_2027', nyDate);
    expect(nyCheckin.day).toBe(1);
    expect(nyCheckin.awardedItemId).toBe('fest_golden_mochi');

    const nyWish = await sealNewYearWishCapsule(
      db,
      compAId,
      'Explore every floating island and make ten new friends in 2027!',
      nyDate,
    );
    expect(nyWish.ok).toBe(true);
    const wishDiary = await db.query(
      `SELECT title FROM diary_entries WHERE companion_id = $1 AND title = '2027 New Year Wishing Capsule'`,
      [compAId],
    );
    expect(wishDiary.rows.length).toBe(1);

    const nyToast = await sendNewYearFriendToast(db, compAId, compBId, 'Happy 2027 Bramble!', nyDate);
    expect(nyToast.ok).toBe(true);
    expect(nyToast.earnedCoins).toBe(12);
  }, 25_000);

  it('enforces founder-only admin panel (opeyemimosesawt@gmail.com), wires unused DB tables, and requires "delete" confirmation on account deletion', async () => {
    // 1. Regular user CANNOT access /api/admin/* (strict 403)
    const regUser = await req('/api/auth/register', {
      method: 'POST',
      body: { email: 'regular_player@piku.test', password: 'password123', displayName: 'Regular Player', acceptedPrivacyTerms: true },
    });
    expect(regUser.status).toBe(201);
    const regToken = regUser.json.token as string;
    const regUserId = regUser.json.user.id as string;

    const regAcct = await req('/api/account', { token: regToken });
    expect(regAcct.status).toBe(200);
    expect(regAcct.json.isAdmin).toBe(false);
    expect(regAcct.json.user.username).toBeNull();
    expect(regAcct.json.needsUsername).toBe(true);

    // Reserved brand/system handles (like @piku, case-insensitive) are strictly blocked
    const reservedCheck = await req('/api/account/username/check?username=PIKU', { token: regToken });
    expect(reservedCheck.status).toBe(200);
    expect(reservedCheck.json.valid).toBe(false);
    expect(reservedCheck.json.available).toBe(false);

    const reservedClaim = await req('/api/account/username', {
      method: 'PATCH',
      token: regToken,
      body: { username: '@piku' },
    });
    expect(reservedClaim.status).toBe(400);
    expect(reservedClaim.json.error).toBe('USERNAME_RESERVED');

    // Live uniqueness check & mandatory unique username claiming (case-insensitive)
    const availCheck = await req('/api/account/username/check?username=Unique_Sky_26', { token: regToken });
    expect(availCheck.status).toBe(200);
    expect(availCheck.json.available).toBe(true);
    expect(availCheck.json.normalized).toBe('unique_sky_26');

    const claimUser = await req('/api/account/username', {
      method: 'PATCH',
      token: regToken,
      body: { username: 'Unique_Sky_26' },
    });
    expect(claimUser.status).toBe(200);
    expect(claimUser.json.username).toBe('unique_sky_26');

    const afterClaim = await req('/api/account', { token: regToken });
    expect(afterClaim.json.needsUsername).toBe(false);
    expect(afterClaim.json.user.username).toBe('unique_sky_26');

    const forbiddenAdmin = await req('/api/admin/overview', { token: regToken });
    expect(forbiddenAdmin.status).toBe(403);
    expect(forbiddenAdmin.json.error).toBe('ADMIN_FORBIDDEN');

    // 2. Founder account (opeyemimosesawt@gmail.com) gets isAdmin: true and full Admin & Ops telemetry
    const founder = await req('/api/auth/register', {
      method: 'POST',
      body: { email: 'opeyemimosesawt@gmail.com', password: 'password123', displayName: 'Opeyemi', acceptedPrivacyTerms: true },
    });
    expect(founder.status).toBe(201);
    const founderToken = founder.json.token as string;

    const founderAcct = await req('/api/account', { token: founderToken });
    expect(founderAcct.status).toBe(200);
    expect(founderAcct.json.isAdmin).toBe(true);
    expect(founderAcct.json.needsUsername).toBe(true);

    // Duplicate username (even mixed-case) is strictly rejected across accounts
    const dupCheck = await req('/api/account/username/check?username=UNIQUE_SKY_26', { token: founderToken });
    expect(dupCheck.status).toBe(200);
    expect(dupCheck.json.available).toBe(false);

    const dupClaim = await req('/api/account/username', {
      method: 'PATCH',
      token: founderToken,
      body: { username: 'UNIQUE_SKY_26' },
    });
    expect(dupClaim.status).toBe(409);
    expect(dupClaim.json.error).toBe('USERNAME_TAKEN');

    // Seed a player safety report so admin can resolve it into moderation_actions + audit_logs
    const reportId = 'rep_admin_test_1';
    await db.query(
      `INSERT INTO user_reports (id, reporter_user_id, reported_user_id, reason, status)
       VALUES ($1, $2, $3, 'Testing moderation queue', 'open')`,
      [reportId, founder.json.user.id, regUserId],
    );

    const overviewRes = await req('/api/admin/overview', { token: founderToken });
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.json.overview.kpis.totalUsers).toBeGreaterThanOrEqual(2);
    expect(overviewRes.json.overview.featureFlags.length).toBeGreaterThanOrEqual(6);
    expect(overviewRes.json.overview.reports.some((r: any) => r.id === reportId)).toBe(true);

    // Toggle feature_flags & verify audit_logs
    const flagRes = await req('/api/admin/feature-flags/player_bazaar', {
      method: 'PATCH',
      token: founderToken,
      body: { enabled: false },
    });
    expect(flagRes.status).toBe(200);
    expect(flagRes.json.flag.enabled).toBe(false);

    // Resolve user_report -> writes to moderation_actions + audit_logs
    const resolveRes = await req(`/api/admin/reports/${reportId}/resolve`, {
      method: 'POST',
      token: founderToken,
      body: { status: 'actioned', notes: 'Reviewed and handled' },
    });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.json.status).toBe('actioned');

    // Sweep expired simulation leases
    const sweepRes = await req('/api/admin/leases/sweep', {
      method: 'POST',
      token: founderToken,
    });
    expect(sweepRes.status).toBe(200);

    // 3. Delete Account requires explicit { confirm: 'delete' }
    const badDel = await req('/api/account', {
      method: 'DELETE',
      token: regToken,
      body: { confirm: 'nope' },
    });
    expect(badDel.status).toBe(400);
    expect(badDel.json.error).toBe('CONFIRMATION_REQUIRED');

    const okDel = await req('/api/account', {
      method: 'DELETE',
      token: regToken,
      body: { confirm: 'delete' },
    });
    expect(okDel.status).toBe(200);
    expect(okDel.json.deleted).toBe(true);

    // Verify user is permanently gone from DB and audit_logs recorded it
    const checkGone = await db.query('SELECT id FROM users WHERE id = $1', [regUserId]);
    expect(checkGone.rows.length).toBe(0);
    const auditCheck = await db.query("SELECT action FROM audit_logs WHERE action = 'account.deleted' AND resource_id = $1", [
      regUserId,
    ]);
    expect(auditCheck.rows.length).toBe(1);
  }, 15_000);

  it('unifies email/password and WorkOS accounts by email and guides WorkOS-only users cleanly', async () => {
    // 1. Register with email/password, simulate linking WorkOS (local+workos), and verify email/password still loads same user
    const reg = await req('/api/auth/register', {
      method: 'POST',
      body: { email: 'SharedEmail@Example.com', password: 'password123', displayName: 'Shared User', acceptedPrivacyTerms: true },
    });
    expect(reg.status).toBe(201);
    const uid = reg.json.user.id;
    await db.query("UPDATE users SET workos_user_id = 'wk_usr_123', auth_provider = 'local+workos' WHERE id = $1", [uid]);

    const loginMixedCase = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'SHAREDEMAIL@example.com', password: 'password123' },
    });
    expect(loginMixedCase.status).toBe(200);
    expect(loginMixedCase.json.user.id).toBe(uid);

    // 2. Simulate WorkOS-only user and verify login/register both guide cleanly instead of creating duplicates
    await db.query(
      `INSERT INTO users (id, email, password_hash, display_name, workos_user_id, auth_provider, accepted_privacy_terms)
       VALUES ('usr_workos_only', 'workosonly@example.com', 'not_a_local_pw', 'WorkOS Caretaker', 'wk_usr_999', 'workos_authkit', TRUE)`,
    );

    const dupReg = await req('/api/auth/register', {
      method: 'POST',
      body: { email: 'WorkOSOnly@Example.com', password: 'password123', displayName: 'Dup Attempt', acceptedPrivacyTerms: true },
    });
    expect(dupReg.status).toBe(409);
    expect(dupReg.json.error).toBe('EMAIL_TAKEN');
    expect(String(dupReg.json.message)).toContain('WorkOS');

    const pwLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'workosonly@example.com', password: 'password123' },
    });
    expect(pwLogin.status).toBe(401);
    expect(pwLogin.json.error).toBe('USE_WORKOS_LOGIN');
  }, 15_000);

  it('assigns uniform random starter eggs, snaps autonomous outing photos pinned to wall, and toggles Picture Book wall pins', async () => {
    // 1. Register multiple fresh users and confirm eggs draw from all 12 playable species (not stuck on one species)
    const seenSpecies = new Set<string>();
    let sampleToken = '';
    for (let i = 0; i < 6; i++) {
      const r = await req('/api/auth/register', {
        method: 'POST',
        body: {
          email: `rand_egg_${i}_${Date.now()}@example.com`,
          password: 'password123',
          displayName: `Egg Tester ${i}`,
          acceptedPrivacyTerms: true,
        },
      });
      expect(r.status).toBe(201);
      expect(typeof r.json.egg?.speciesId).toBe('string');
      seenSpecies.add(String(r.json.egg.speciesId));
      if (i === 0) sampleToken = r.json.token as string;
    }
    expect(seenSpecies.size).toBeGreaterThanOrEqual(2);

    // 2. Hatch sample companion, send on autonomous cycle, and verify autonomous outing photo is pinned on wall
    for (const action of ['warm', 'talk', 'music'] as const) {
      await req('/api/egg/interact', { method: 'POST', token: sampleToken, body: { action } });
    }
    const hatch = await req('/api/egg/hatch', {
      method: 'POST',
      token: sampleToken,
      body: { companionName: 'Pippin' },
    });
    expect(hatch.status).toBe(201);

    const sim = await req('/api/ops/simulate', {
      method: 'POST',
      token: sampleToken,
      body: { simulatedElapsedMinutes: 90, forceDiary: true },
    });
    expect(sim.status).toBe(200);

    const photosRes = await req('/api/photos', { token: sampleToken });
    expect(photosRes.status).toBe(200);
    const autoPhoto = (photosRes.json.photos as any[]).find(
      (p) => p.source === 'autonomous_solo' || p.source === 'autonomous_friend',
    );
    expect(autoPhoto).toBeTruthy();
    expect(autoPhoto.hung_on_wall).toBe(true);

    // 3. Toggle wall pin off & back on via PATCH /api/photos/:id (Picture Book wall pin control)
    const unpinRes = await req(`/api/photos/${encodeURIComponent(autoPhoto.id)}`, {
      method: 'PATCH',
      token: sampleToken,
      body: { hungOnWall: false },
    });
    expect(unpinRes.status).toBe(200);
    expect(unpinRes.json.photo.hung_on_wall).toBe(false);

    const repinRes = await req(`/api/photos/${encodeURIComponent(autoPhoto.id)}`, {
      method: 'PATCH',
      token: sampleToken,
      body: { hungOnWall: true },
    });
    expect(repinRes.status).toBe(200);
    expect(repinRes.json.photo.hung_on_wall).toBe(true);
  }, 20_000);
});
