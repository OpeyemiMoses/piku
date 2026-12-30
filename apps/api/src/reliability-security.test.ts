import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDbClient, generateId, runMigrations, signSpriteToken, type DbClient } from '@piku/db';
import { createApp } from './app.js';
import { recoverExpiredLeasesAndProcessRetries } from './services/simulation.service.js';

const TEST_AUTH_SECRET = 'test-secret-key-32-bytes-minimum!';
const TEST_ADMIN_KEY = 'test-admin-key-super-secret';

describe('@piku/api security, visibility, diary, notifications & reliability tests', () => {
  let db: DbClient;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    process.env.SPRITES_TOKEN = '';
    process.env.SPRITES_CONNECTOR_CONNECTION_ID = '';
    process.env.SPRITES_PINECONE_CONNECTION_ID = '';
    process.env.SPRITES_DEEPGRAM_CONNECTION_ID = '';
    process.env.SPRITES_BOX_CONNECTION_ID = '';
    process.env.WORKOS_CLIENT_ID = '';
    process.env.WORKOS_API_KEY = '';
    process.env.WORKOS_ORGANIZATION_ID = '';
    process.env.PIKU_LIVE_SPRITE_NAME = '';
    process.env.PIKU_DISABLE_RATE_LIMIT = '1';
    db = await createDbClient({ inMemory: true });
    await runMigrations(db);
    app = createApp(db, {
      authSecret: TEST_AUTH_SECRET,
      apiBaseUrl: 'http://localhost:4000',
      webOrigin: 'http://localhost:5173',
      adminApiKey: TEST_ADMIN_KEY,
    });
  }, 30_000);

  afterAll(async () => {
    delete process.env.PIKU_DISABLE_RATE_LIMIT;
    await db.close();
  });

  async function req(
    path: string,
    options: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {},
  ) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(options.headers ?? {}) };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    const res = await app.request(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = (await res.json().catch(() => ({}))) as any;
    return { status: res.status, headers: res.headers, json };
  }

  async function registerAndHatch(email: string, displayName: string, companionName: string) {
    const reg = await req('/api/auth/register', {
      method: 'POST',
      body: { email, password: 'password123', displayName, acceptedPrivacyTerms: true },
    });
    expect(reg.status).toBe(201);
    const token = reg.json.token as string;
    for (const action of ['warm', 'talk', 'music'] as const) {
      await req('/api/egg/interact', { method: 'POST', token, body: { action } });
    }
    const hatch = await req('/api/egg/hatch', {
      method: 'POST',
      token,
      body: { companionName },
    });
    expect(hatch.status).toBe(201);
    return {
      userId: reg.json.user.id as string,
      token,
      companionId: hatch.json.companion.profile.id as string,
      spriteId: hatch.json.companion.runtime.spriteId as string,
    };
  }

  it('enforces auth boundaries, request correlation headers, and tenant isolation', async () => {
    const health = await req('/health');
    expect(health.status).toBe(200);
    expect(health.headers.get('x-request-id')).toMatch(/^req_/);

    const customHealth = await req('/health', { headers: { 'X-Request-Id': 'trace_abc123' } });
    expect(customHealth.headers.get('x-request-id')).toBe('trace_abc123');

    // Unauthenticated calls rejected with 401
    expect((await req('/api/companion')).status).toBe(401);
    expect((await req('/api/diary')).status).toBe(401);
    expect((await req('/api/notifications')).status).toBe(401);

    // Invalid admin key rejected with 403; valid admin key succeeds
    expect((await req('/api/admin/overview', { headers: { 'X-Admin-Key': 'wrong' } })).status).toBe(403);
    expect((await req('/api/admin/overview', { headers: { 'X-Admin-Key': TEST_ADMIN_KEY } })).status).toBe(200);

    const userA = await registerAndHatch('iso-a@piku.test', 'IsoA', 'Luma');
    const userB = await registerAndHatch('iso-b@piku.test', 'IsoB', 'Kiko');

    // Simulate a diary entry for user A
    const sim = await req('/api/ops/simulate', {
      method: 'POST',
      token: userA.token,
      body: { simulatedElapsedMinutes: 90, forceDiary: true, idempotencyKey: 'iso_diary_1' },
    });
    expect(sim.status).toBe(200);
    const diaryA = await req('/api/diary', { token: userA.token });
    const entryIdA = diaryA.json.entries[0].id as string;

    // User B must not be able to read User A's diary entry
    const crossRead = await req(`/api/diary/${entryIdA}`, { token: userB.token });
    expect(crossRead.status).toBe(404);

    // Wrong-tenant Sprite token cannot claim another companion's simulation job
    const jobId = generateId('job');
    await db.query(
      `INSERT INTO simulation_jobs (id, companion_id, sprite_id, window_start, window_end, idempotency_key, status, created_at)
       VALUES ($1, $2, $3, NOW() - INTERVAL '1 hour', NOW(), $4, 'QUEUED', NOW())`,
      [jobId, userA.companionId, userA.spriteId, `idem_${jobId}`],
    );
    const wrongSpriteToken = signSpriteToken(
      { spriteId: userB.spriteId, companionId: userB.companionId },
      TEST_AUTH_SECRET,
      300,
    );
    const claimRes = await req(`/internal/sprite/jobs/${jobId}/claim`, {
      method: 'POST',
      token: wrongSpriteToken,
    });
    expect(claimRes.status).toBe(403);
    expect(claimRes.json.error).toBe('TENANT_SCOPE_MISMATCH');
  });

  it('tracks diary newest-first ordering, single read, read-all, persisted decor theme & notifications', async () => {
    const user = await registerAndHatch('diary-notif@piku.test', 'Nora', 'Pebble');

    // Persist home decor theme in Postgres
    const patchRes = await req('/api/account/settings', {
      method: 'PATCH',
      token: user.token,
      body: { homeDecorTheme: 'starlight_study', notificationsEnabled: true, diaryNotifications: true },
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.json.settings.home_decor_theme).toBe('starlight_study');

    const acctRes = await req('/api/account', { token: user.token });
    expect(acctRes.json.settings.home_decor_theme).toBe('starlight_study');

    // Generate two diary entries with distinct timestamps
    await req('/api/ops/simulate', {
      method: 'POST',
      token: user.token,
      body: { simulatedElapsedMinutes: 60, forceDiary: true, idempotencyKey: 'diary_seq_1' },
    });
    await req('/api/ops/simulate', {
      method: 'POST',
      token: user.token,
      body: { simulatedElapsedMinutes: 60, forceDiary: true, idempotencyKey: 'diary_seq_2' },
    });

    const diary1 = await req('/api/diary', { token: user.token });
    expect(diary1.json.entries.length).toBeGreaterThanOrEqual(2);
    expect(diary1.json.unreadCount).toBeGreaterThanOrEqual(2);
    // Verify newest-first ordering
    const t0 = new Date(diary1.json.entries[0].created_at).getTime();
    const t1 = new Date(diary1.json.entries[1].created_at).getTime();
    expect(t0).toBeGreaterThanOrEqual(t1);

    // Mark newest single entry read
    await req(`/api/diary/${diary1.json.entries[0].id}/read`, { method: 'POST', token: user.token });
    const diary2 = await req('/api/diary', { token: user.token });
    expect(diary2.json.unreadCount).toBe(diary1.json.unreadCount - 1);

    // Mark all diary entries read
    const readAllRes = await req('/api/diary/read-all', { method: 'POST', token: user.token });
    expect(readAllRes.status).toBe(200);
    expect(readAllRes.json.unreadCount).toBe(0);
    const diary3 = await req('/api/diary', { token: user.token });
    expect(diary3.json.unreadCount).toBe(0);

    // Notifications created for diary entries, and read-all clears unreadCount
    const notif1 = await req('/api/notifications', { token: user.token });
    expect(notif1.status).toBe(200);
    expect(notif1.json.notifications.length).toBeGreaterThanOrEqual(1);
    expect(notif1.json.unreadCount).toBeGreaterThanOrEqual(1);

    await req('/api/notifications/read-all', { method: 'POST', token: user.token });
    const notif2 = await req('/api/notifications', { token: user.token });
    expect(notif2.json.unreadCount).toBe(0);

    // Disabling notifications prevents new notification_jobs from being created
    await req('/api/account/settings', {
      method: 'PATCH',
      token: user.token,
      body: { notificationsEnabled: false },
    });
    const beforeCount = notif2.json.notifications.length;
    await req('/api/ops/simulate', {
      method: 'POST',
      token: user.token,
      body: { simulatedElapsedMinutes: 60, forceDiary: true, idempotencyKey: 'diary_seq_muted' },
    });
    const notif3 = await req('/api/notifications', { token: user.token });
    expect(notif3.json.notifications.length).toBe(beforeCount);
  });

  it('enforces true friends-only presence visibility and recovers expired simulation leases', async () => {
    const owner = await registerAndHatch('vis-owner@piku.test', 'Owner', 'Clover');
    const stranger = await registerAndHatch('vis-stranger@piku.test', 'Stranger', 'Bramble');

    // Set Owner visibility to 'friends'
    await req('/api/account/settings', {
      method: 'PATCH',
      token: owner.token,
      body: { presenceVisibility: 'friends' },
    });

    // Stranger cannot see Owner in presence list and cannot force an encounter
    const presBefore = await req('/api/social/presence', { token: stranger.token });
    expect(presBefore.json.companions.some((c: { companionId: string }) => c.companionId === owner.companionId)).toBe(
      false,
    );
    const encForbidden = await req('/api/social/interact', {
      method: 'POST',
      token: stranger.token,
      body: { targetCompanionId: owner.companionId, destinationId: 'park' },
    });
    expect(encForbidden.status).toBe(403);

    // Once Owner temporarily opens to public and meets Stranger, they form a friendship;
    // when Owner switches back to 'friends', Stranger CAN now see Owner!
    await req('/api/account/settings', {
      method: 'PATCH',
      token: owner.token,
      body: { presenceVisibility: 'public' },
    });
    const encOk = await req('/api/social/interact', {
      method: 'POST',
      token: owner.token,
      body: { targetCompanionId: stranger.companionId, destinationId: 'park' },
    });
    expect(encOk.status).toBe(201);

    await req('/api/account/settings', {
      method: 'PATCH',
      token: owner.token,
      body: { presenceVisibility: 'friends' },
    });
    const presFriend = await req('/api/social/presence', { token: stranger.token });
    expect(presFriend.json.companions.some((c: { companionId: string }) => c.companionId === owner.companionId)).toBe(
      true,
    );

    // Insert an expired RUNNING lease and verify automated lease recovery requeues/completes it
    const stuckJobId = generateId('job');
    await db.query(
      `INSERT INTO simulation_jobs
        (id, companion_id, sprite_id, window_start, window_end, idempotency_key, status, attempt_count, max_attempts, created_at)
       VALUES ($1, $2, $3, NOW() - INTERVAL '1 hour', NOW(), $4, 'RUNNING', 1, 4, NOW() - INTERVAL '10 minutes')`,
      [stuckJobId, owner.companionId, owner.spriteId, `stuck_${stuckJobId}`],
    );
    await db.query(
      `INSERT INTO simulation_leases (companion_id, job_id, holder_sprite_id, acquired_at, expires_at)
       VALUES ($1, $2, $3, NOW() - INTERVAL '10 minutes', NOW() - INTERVAL '5 minutes')
       ON CONFLICT (companion_id) DO UPDATE SET job_id = EXCLUDED.job_id, expires_at = EXCLUDED.expires_at`,
      [owner.companionId, stuckJobId, owner.spriteId],
    );
    const recovery = await recoverExpiredLeasesAndProcessRetries(db, {
      authSecret: TEST_AUTH_SECRET,
      apiBaseUrl: 'http://localhost:4000',
    });
    expect(recovery.recoveredLeases).toBeGreaterThanOrEqual(1);

    // Account deletion cleans up user & cascades cleanly
    const delRes = await req('/api/account', {
      method: 'DELETE',
      token: stranger.token,
      body: { confirm: 'delete' },
    });
    expect(delRes.status).toBe(200);
    expect(delRes.json.deleted).toBe(true);
    expect((await req('/api/account', { token: stranger.token })).status).toBe(401);
  });

  it('enforces sliding-window rate limiting with 429 RATE_LIMITED and Retry-After', async () => {
    delete process.env.PIKU_DISABLE_RATE_LIMIT;
    try {
      let limitedStatus = 0;
      let retryAfter: string | null = null;
      for (let i = 0; i < 30; i++) {
        const res = await req('/api/auth/login', {
          method: 'POST',
          headers: { 'x-forwarded-for': '203.0.113.77' },
          body: { email: 'nobody@piku.test', password: 'wrongpassword' },
        });
        if (res.status === 429) {
          limitedStatus = res.status;
          retryAfter = res.headers.get('retry-after');
          expect(res.json.error).toBe('RATE_LIMITED');
          break;
        }
      }
      expect(limitedStatus).toBe(429);
      expect(Number(retryAfter)).toBeGreaterThan(0);
    } finally {
      process.env.PIKU_DISABLE_RATE_LIMIT = '1';
    }
  });

  it('supports friend home visiting and Star Coin / inventory gift exchange with visibility enforcement', async () => {
    const host = await registerAndHatch('visit-host@piku.test', 'Host', 'Willow');
    const guest = await registerAndHatch('visit-guest@piku.test', 'Guest', 'Acorn');

    // Host sets custom room theme and private visibility first -> guest blocked (403)
    await req('/api/account/settings', {
      method: 'PATCH',
      token: host.token,
      body: { homeDecorTheme: 'moonlit_cove', presenceVisibility: 'private' },
    });
    const privateVisit = await req(`/api/social/visit/${host.companionId}`, { token: guest.token });
    expect(privateVisit.status).toBe(403);

    // Host opens home to public -> guest performs a real mutual POST visit so BOTH companions know & remember it
    await req('/api/account/settings', {
      method: 'PATCH',
      token: host.token,
      body: { presenceVisibility: 'public' },
    });
    const okVisit = await req(`/api/social/visit/${host.companionId}`, { method: 'POST', token: guest.token });
    expect(okVisit.status).toBe(201);
    expect(okVisit.json.visit.companionName).toBe('Willow');
    expect(okVisit.json.visit.homeDecorTheme).toBe('moonlit_cove');
    expect(okVisit.json.visit.visitRecorded).toBe(true);

    // Verify BOTH host and guest recorded the visit memory, encounter, relationship & host notification!
    const [hostMems, guestMems, hostVisitNotifs] = await Promise.all([
      req('/api/companion/memories', { token: host.token }),
      req('/api/companion/memories', { token: guest.token }),
      req('/api/notifications', { token: host.token }),
    ]);
    expect(hostMems.json.memories.some((m: { summary: string }) => m.summary.includes('Acorn came over to visit Willow'))).toBe(true);
    expect(guestMems.json.memories.some((m: { summary: string }) => m.summary.includes('Acorn came over to visit Willow'))).toBe(true);
    expect(hostVisitNotifs.json.notifications.some((n: { title: string }) => n.title.includes("Acorn visited Willow's home"))).toBe(true);

    // Both companions hold a real back-and-forth conversation during the home visit
    const homeChat = await req(`/api/social/visit/${host.companionId}/chat`, {
      method: 'POST',
      token: guest.token,
      body: { round: 0 },
    });
    expect(homeChat.status).toBe(201);
    expect(homeChat.json.turns.length).toBe(4);
    expect(homeChat.json.turns.some((t: { role: string }) => t.role === 'visitor')).toBe(true);
    expect(homeChat.json.turns.some((t: { role: string }) => t.role === 'host')).toBe(true);

    // Guest collects an open-world treasure (earning 10 Star Coins + treasure) and sends a 10-coin gift + item gift
    await req('/api/world/collect', {
      method: 'POST',
      token: guest.token,
      body: { itemId: 'diamond', itemName: 'Sparkling Diamond', destinationId: 'forest' },
    });
    const coinGift = await req('/api/social/gift', {
      method: 'POST',
      token: guest.token,
      body: { targetCompanionId: host.companionId, giftKind: 'coins', coinsAmount: 10, note: 'For your cozy home!' },
    });
    expect(coinGift.status).toBe(201);
    expect(coinGift.json.giftLabel).toBe('10 Star Coins');
    expect(coinGift.json.relationship.familiarity).toBeGreaterThanOrEqual(8);

    const itemGift = await req('/api/social/gift', {
      method: 'POST',
      token: guest.token,
      body: { targetCompanionId: host.companionId, giftKind: 'item', itemDefinitionId: 'world_diamond' },
    });
    expect(itemGift.status).toBe(201);

    // Host received both the Star Coins, the diamond, and gift notifications
    const hostInv = await req('/api/inventory', { token: host.token });
    const hostDiamond = hostInv.json.items.find(
      (i: { item_definition_id: string }) => i.item_definition_id === 'world_diamond',
    );
    expect(Number(hostDiamond?.quantity ?? 0)).toBeGreaterThanOrEqual(1);

    const hostNotifs = await req('/api/notifications', { token: host.token });
    expect(hostNotifs.json.notifications.some((n: { title: string }) => n.title.includes('Gift from Acorn'))).toBe(
      true,
    );
  });

  it('persists companion outfits across presence/visits, records habits, enforces idempotency keys, and exports full account data', async () => {
    const owner = await registerAndHatch('export-outfit@piku.test', 'Ada', 'Pip');
    const friend = await registerAndHatch('export-friend@piku.test', 'Ben', 'Nori');

    // 1C & 5C: Persist outfit in Postgres and verify it surfaces on companion, presence & friend home visit
    const outfitPatch = await req('/api/companion/outfit', {
      method: 'PATCH',
      token: owner.token,
      body: { outfitState: 'full' },
    });
    expect(outfitPatch.status).toBe(200);
    expect(outfitPatch.json.activeOutfitState).toBe('full');

    const compAfter = await req('/api/companion', { token: owner.token });
    expect(compAfter.json.companion.profile.activeOutfitState).toBe('full');

    const presAfter = await req('/api/social/presence', { token: friend.token });
    const pipPresence = presAfter.json.companions.find(
      (c: { companionId: string }) => c.companionId === owner.companionId,
    );
    expect(pipPresence?.activeOutfitState).toBe('full');

    const visitSnap = await req(`/api/social/visit/${owner.companionId}`, { token: friend.token });
    expect(visitSnap.status).toBe(200);
    expect(visitSnap.json.visit.activeOutfitState).toBe('full');

    // 1B: Care interaction records idempotency_keys replay and upserts companion_habits
    const careKey = 'care_feed_idem_001';
    const firstFeed = await req('/api/companion/interact', {
      method: 'POST',
      token: owner.token,
      body: { type: 'feed', idempotencyKey: careKey },
    });
    expect(firstFeed.status).toBe(200);

    const replayFeed = await req('/api/companion/interact', {
      method: 'POST',
      token: owner.token,
      body: { type: 'feed', idempotencyKey: careKey },
    });
    expect(replayFeed.status).toBe(200);
    expect(replayFeed.json.event?.id).toBe(firstFeed.json.event?.id);

    const habitsRes = await req('/api/companion/habits', { token: owner.token });
    expect(habitsRes.status).toBe(200);
    expect(habitsRes.json.habits.some((h: { activity_id: string }) => h.activity_id === 'care_feed')).toBe(true);

    // 1A: Authoritative GET /api/account/export includes all user & companion data without password_hash
    const exp = await req('/api/account/export', { token: owner.token });
    expect(exp.status).toBe(200);
    expect(exp.json.account?.email).toBe('export-outfit@piku.test');
    expect(exp.json.account?.password_hash).toBeUndefined();
    expect(exp.json.companion?.profile?.active_outfit_state).toBe('full');
    expect(Array.isArray(exp.json.companion?.habits)).toBe(true);
    expect(exp.json.companion.habits.length).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(exp.json.companion?.events)).toBe(true);
    expect(Array.isArray(exp.json.companion?.inventory)).toBe(true);

    // Diary pins BOTH real taken photos AND discovered items cleanly
    await req('/api/world/collect', {
      method: 'POST',
      token: owner.token,
      body: { itemId: 'compass', itemName: 'Brass Explorer Compass', destinationId: 'forest' },
    });
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const snapRes = await req('/api/photos', {
      method: 'POST',
      token: owner.token,
      body: { source: 'player_photobooth', destinationId: 'forest', caption: 'Mosslight Snapshot!', imageDataUrl: tinyPng },
    });
    expect(snapRes.status).toBe(201);

    await req('/api/ops/simulate', {
      method: 'POST',
      token: owner.token,
      body: { simulatedElapsedMinutes: 60, forceDiary: true, idempotencyKey: 'diary_pin_photos_test' },
    });
    const pinnedDiary = await req('/api/diary', { token: owner.token });
    const latestEntry = pinnedDiary.json.entries[0];
    expect(Array.isArray(latestEntry.photos)).toBe(true);
    expect(latestEntry.photos.some((p: { image_data_url?: string }) => p.image_data_url === tinyPng)).toBe(true);
    expect(latestEntry.photos.some((p: { source?: string; image_data_url?: string }) => p.source === 'discovery' && p.image_data_url?.startsWith('/item-icons/'))).toBe(true);
  }, 15_000);

  it('supports Section 4 expansions: daily wishes, growth XP, crafting, 5 new worlds, seasonal overlay, yard & pedestal, and consented friend trading', async () => {
    const crafter = await registerAndHatch('sec4-crafter@piku.test', 'Clara', 'Bramble');
    const trader = await registerAndHatch('sec4-trader@piku.test', 'Devon', 'Pebble');

    // 4A: Daily wishes auto-generate on first fetch
    const wishesBefore = await req('/api/companion/wishes', { token: crafter.token });
    expect(wishesBefore.status).toBe(200);
    expect(wishesBefore.json.wishes.length).toBe(3);
    expect(wishesBefore.json.growth.stage).toBe('baby');

    // Perform care actions (2nd care action hits anti-spam XP cooldown so XP cannot be farmed by spamming!)
    await req('/api/companion/interact', { method: 'POST', token: crafter.token, body: { type: 'feed' } });
    const xpAfterFirstCare = (await req('/api/companion/wishes', { token: crafter.token })).json.growth.xp;
    expect(xpAfterFirstCare).toBeGreaterThan(0);

    await req('/api/companion/interact', { method: 'POST', token: crafter.token, body: { type: 'play' } });
    const xpAfterSpamCare = (await req('/api/companion/wishes', { token: crafter.token })).json.growth.xp;
    // Anti-spam cooldown enforced: rapid back-to-back care does NOT award duplicate care XP!
    expect(xpAfterSpamCare).toBe(xpAfterFirstCare);

    await req('/api/world/collect', {
      method: 'POST',
      token: crafter.token,
      body: { itemId: 'apple', itemName: 'Crisp Red Apple', destinationId: 'hotsprings' },
    });
    await req('/api/world/collect', {
      method: 'POST',
      token: crafter.token,
      body: { itemId: 'croissant', itemName: 'Golden Croissant', destinationId: 'bakery_interior' },
    });

    // Claim completed care wish
    const wishesMid = await req('/api/companion/wishes', { token: crafter.token });
    const completedWish = wishesMid.json.wishes.find(
      (w: { progress: number; targetCount: number; claimedAt: string | null }) =>
        w.progress >= w.targetCount && !w.claimedAt,
    );
    expect(completedWish).toBeTruthy();
    const claimRes = await req(`/api/companion/wishes/${completedWish.id}/claim`, {
      method: 'POST',
      token: crafter.token,
    });
    expect(claimRes.status).toBe(200);
    expect(claimRes.json.growth.growthXp).toBeGreaterThan(0);

    // 4A: Cozy Kitchen crafting consumes ingredients and produces crafted item + Growth XP
    const recipesRes = await req('/api/craft/recipes', { token: crafter.token });
    expect(recipesRes.status).toBe(200);
    expect(recipesRes.json.recipes.length).toBeGreaterThanOrEqual(4);

    const craftRes = await req('/api/craft', {
      method: 'POST',
      token: crafter.token,
      body: { recipeId: 'recipe_apple_tart' },
    });
    expect(craftRes.status).toBe(201);
    expect(craftRes.json.recipe.outputItemDefinitionId).toBe('food_crafted_apple_tart');
    expect(craftRes.json.outputItemName).toBe('Spiced Apple Tart');
    expect(
      craftRes.json.items.some(
        (i: { item_definition_id: string; quantity: number }) =>
          i.item_definition_id === 'food_crafted_apple_tart' && Number(i.quantity) >= 1,
      ),
    ).toBe(true);

    // 4B: All 12 destinations are exposed and new worlds accept adventures
    const destRes = await req('/api/world/destinations', { token: crafter.token });
    expect(destRes.status).toBe(200);
    const destIds = destRes.json.destinations.map((d: { id: string }) => d.id);
    expect(destIds).toContain('hotsprings');
    expect(destIds).toContain('crystal_cave');
    expect(destIds).toContain('floating_ruins');
    expect(destIds).toContain('bakery_interior');
    expect(destIds).toContain('observatory');

    const advRes = await req('/api/adventures', {
      method: 'POST',
      token: crafter.token,
      body: { destinationId: 'observatory', kitId: 'kit_sketch_studio' },
    });
    expect(advRes.status).toBe(201);

    // 4C: Seasonal festival overlay persists in user_settings
    const seasonPatch = await req('/api/account/settings', {
      method: 'PATCH',
      token: crafter.token,
      body: { activeSeason: 'autumn' },
    });
    expect(seasonPatch.status).toBe(200);
    const acctAfter = await req('/api/account', { token: crafter.token });
    expect(acctAfter.json.settings.active_season).toBe('autumn');

    // 4D: Garden Yard toggle & Display Pedestal persistence
    const zoneRes = await req('/api/home/zone', {
      method: 'PATCH',
      token: crafter.token,
      body: { homeZone: 'yard' },
    });
    expect(zoneRes.status).toBe(200);
    expect(zoneRes.json.homeZone).toBe('yard');

    await req('/api/world/collect', {
      method: 'POST',
      token: crafter.token,
      body: { itemId: 'diamond', itemName: 'Brilliant Diamond', destinationId: 'crystal_cave' },
    });
    const pedRes = await req('/api/home/pedestal', {
      method: 'PATCH',
      token: crafter.token,
      body: { itemDefinitionId: 'world_diamond' },
    });
    expect(pedRes.status).toBe(200);
    expect(pedRes.json.displayPedestalItemId).toBe('world_diamond');

    const compSnap = await req('/api/companion', { token: crafter.token });
    expect(compSnap.json.companion.profile.homeZone).toBe('yard');
    expect(compSnap.json.companion.profile.displayPedestalItemId).toBe('world_diamond');

    // 4A: Consented Friend-to-Friend Item Trading
    await req('/api/world/collect', {
      method: 'POST',
      token: trader.token,
      body: { itemId: 'seashell', itemName: 'Pearl Seashell', destinationId: 'beach' },
    });
    const createTrade = await req('/api/social/trades', {
      method: 'POST',
      token: crafter.token,
      body: {
        targetCompanionId: trader.companionId,
        offerItemDefId: 'world_diamond',
        offerCoins: 5,
        requestItemDefId: 'world_seashell',
        note: 'Swap diamond + 5 coins for your seashell?',
      },
    });
    expect(createTrade.status).toBe(201);
    const tradeId = createTrade.json.trade.id as string;

    const acceptTrade = await req(`/api/social/trades/${tradeId}/respond`, {
      method: 'POST',
      token: trader.token,
      body: { action: 'accept' },
    });
    expect(acceptTrade.status).toBe(200);
    expect(acceptTrade.json.trade.status).toBe('ACCEPTED');

    const [crafterInv, traderInv] = await Promise.all([
      req('/api/inventory', { token: crafter.token }),
      req('/api/inventory', { token: trader.token }),
    ]);
    expect(
      crafterInv.json.items.some(
        (i: { item_definition_id: string; quantity: number }) =>
          i.item_definition_id === 'world_seashell' && Number(i.quantity) >= 1,
      ),
    ).toBe(true);
    expect(
      traderInv.json.items.some(
        (i: { item_definition_id: string; quantity: number }) =>
          i.item_definition_id === 'world_diamond' && Number(i.quantity) >= 1,
      ),
    ).toBe(true);
  });

  it('powers Pinecone Semantic Memory Brain endpoints, chat recall, chat memory saving, and connector audit logs', async () => {
    const u = await registerAndHatch('pinecone@piku.test', 'PineUser', 'Kiko');

    // Tell Kiko something memorable in chat (length >= 18 triggers long-term memory save + Pinecone indexing)
    const chat1 = await req('/api/conversation', {
      method: 'POST',
      token: u.token,
      body: { message: 'My favorite rainy day snack is warm cinnamon apple pie by the fireplace!' },
    });
    expect(chat1.status).toBe(200);
    expect(Array.isArray(chat1.json.semanticHits)).toBe(true);
    expect(['pinecone', 'local_semantic']).toContain(chat1.json.memoryRecallSource);
    expect(String(chat1.json.memoryNamespace)).toContain('comp_');

    // Semantic Memory Search should recall that exact caretaker memory right at the top
    const searchRes = await req('/api/memories/brain/search', {
      method: 'POST',
      token: u.token,
      body: { query: 'cinnamon apple pie rainy fireplace', topK: 5 },
    });
    expect(searchRes.status).toBe(200);
    expect(searchRes.json.hits.length).toBeGreaterThanOrEqual(1);
    expect(String(searchRes.json.hits[0].summary).toLowerCase()).toContain('cinnamon apple pie');

    // Status & Sync endpoints return clean metadata and log Pinecone connector audit calls
    const syncRes = await req('/api/memories/brain/sync', {
      method: 'POST',
      token: u.token,
    });
    expect(syncRes.status).toBe(200);
    expect(syncRes.json.totalAttempted).toBeGreaterThanOrEqual(1);

    const statusRes = await req('/api/memories/brain/status', { token: u.token });
    expect(statusRes.status).toBe(200);
    expect(statusRes.json.status.provider).toBe('pinecone');
    expect(statusRes.json.status.totalMemories).toBeGreaterThanOrEqual(1);

    const connRes = await req('/api/ops/connectors', { token: u.token });
    expect(connRes.status).toBe(200);
    expect(
      (connRes.json.calls as Array<{ provider: string }>).some((c) => c.provider === 'pinecone'),
    ).toBe(true);
  });

  it('powers Deepgram Cute Companion Voice Studio status, species TTS, Nova-3 STT, and audit logging', async () => {
    const u = await registerAndHatch('deepgram@piku.test', 'VoiceUser', 'Pip');

    const statusRes = await req('/api/voice/status?speciesSlug=yeti_snow', { token: u.token });
    expect(statusRes.status).toBe(200);
    expect(statusRes.json.status.provider).toBe('deepgram');
    expect(statusRes.json.status.sttModel).toBe('nova-3');
    expect(statusRes.json.status.activeVoice.speciesSlug).toBe('yeti_snow');
    expect(statusRes.json.status.allVoices.length).toBe(12);

    const speakRes = await req('/api/voice/speak', {
      method: 'POST',
      token: u.token,
      body: { text: 'Hi friend! Want a big snowy hug?', speciesSlug: 'yeti_snow', emotion: 'excited' },
    });
    expect(speakRes.status).toBe(200);
    expect(speakRes.json.voiceProfile.personaName).toBe('Theodore Snow Chipmunk');
    expect(speakRes.json.voiceProfile.deepgramModel).toBe('aura-2-helena-en');
    expect(speakRes.json.emotionPitchDelta).toBeGreaterThan(0);

    const sampleAudioB64 = Buffer.from('fake-webm-audio-bytes-for-test').toString('base64');
    const sttRes = await req('/api/voice/transcribe', {
      method: 'POST',
      token: u.token,
      body: { audioBase64: sampleAudioB64, mimeType: 'audio/webm' },
    });
    expect(sttRes.status).toBe(200);
    expect(sttRes.json.connectorRecord.provider).toBe('deepgram');
    expect(sttRes.json.connectorRecord.taskType).toBe('voice_stt');

    const connRes = await req('/api/ops/connectors', { token: u.token });
    expect(connRes.status).toBe(200);
    const dgCalls = (connRes.json.calls as Array<{ provider: string; task_type: string }>).filter(
      (c) => c.provider === 'deepgram',
    );
    expect(dgCalls.some((c) => c.task_type === 'voice_tts')).toBe(true);
    expect(dgCalls.some((c) => c.task_type === 'voice_stt')).toBe(true);
  });

  it('powers Box Keepsake Vault archiving, two-way Mailbox letters, and WorkOS Delegated Sprite Security & Audit Trail', async () => {
    const u = await registerAndHatch('boxworkos@piku.test', 'VaultOwner', 'Biscuit');

    // 1. Archive scrapbook into Box Vault
    const syncRes = await req('/api/vault/box/sync', { method: 'POST', token: u.token });
    expect(syncRes.status).toBe(200);
    expect(syncRes.json.ok).toBe(true);
    expect(String(syncRes.json.vaultPath)).toContain('/PIKU/Biscuit/');

    // 2. Drop a personal caretaker letter into /Mailbox/ and have Biscuit read & reply!
    const dropRes = await req('/api/vault/box/letter', {
      method: 'POST',
      token: u.token,
      body: {
        title: 'Miss you buddy',
        message: 'I am so proud of you! Saving warm apple pie for when I get back.',
      },
    });
    expect(dropRes.status).toBe(201);
    expect(dropRes.json.letter.folder).toBe('Mailbox');
    expect(dropRes.json.letter.readByCompanion).toBe(false);

    const checkRes = await req('/api/vault/box/check-mailbox', { method: 'POST', token: u.token });
    expect(checkRes.status).toBe(200);
    expect(checkRes.json.processedCount).toBe(1);
    expect(String(checkRes.json.reactions[0].reaction).length).toBeGreaterThan(20);

    const boxStatus = await req('/api/vault/box/status', { token: u.token });
    expect(boxStatus.status).toBe(200);
    expect(boxStatus.json.status.unreadLetters).toBe(0);
    expect(
      (boxStatus.json.status.files as Array<{ sourceType: string }>).some((f) => f.sourceType === 'companion_reply'),
    ).toBe(true);

    // 3. WorkOS AuthKit config, Delegated Agent Blueprint & Security Audit Trail
    const wkCfg = await req('/api/auth/workos/config');
    expect(wkCfg.status).toBe(200);
    expect(wkCfg.json.provider).toBe('workos');

    const verifyRes = await req('/api/security/workos/verify-delegation', {
      method: 'POST',
      token: u.token,
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.json.ok).toBe(true);
    expect(verifyRes.json.status.agentBlueprint.zeroRawKeysOnSprite).toBe(true);
    expect(verifyRes.json.status.agentBlueprint.allowedConnectors).toContain('box');
    expect(verifyRes.json.status.agentBlueprint.allowedConnectors).toContain('pinecone');
    expect(verifyRes.json.status.agentBlueprint.allowedConnectors).toContain('deepgram');
    expect(verifyRes.json.status.agentBlueprint.allowedConnectors).toContain('workos');

    const actions = (verifyRes.json.status.recentAuditEvents as Array<{ action: string }>).map((e) => e.action);
    expect(actions).toContain('caretaker.registered');
    expect(actions).toContain('box.scrapbook_archived');
    expect(actions).toContain('box.letter_dropped');
    expect(actions).toContain('sprite.delegation_verified');

    const connRes = await req('/api/ops/connectors', { token: u.token });
    expect(connRes.status).toBe(200);
    const providers = new Set((connRes.json.calls as Array<{ provider: string }>).map((c) => c.provider));
    expect(providers.has('box')).toBe(true);
    expect(providers.has('workos')).toBe(true);
  });
});
