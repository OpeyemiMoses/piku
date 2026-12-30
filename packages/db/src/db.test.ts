import { describe, expect, it } from 'vitest';
import {
  createDbClient,
  hashPassword,
  runMigrations,
  signSpriteToken,
  verifyPassword,
  verifySpriteToken,
} from './index.js';

describe('@piku/db schema & auth tests', () => {
  it('runs migrations idempotently and enforces one primary companion per user at DB level', async () => {
    const db = await createDbClient({ inMemory: true });
    try {
      const first = await runMigrations(db);
      expect(first.length).toBeGreaterThan(0);
      const second = await runMigrations(db);
      expect(second.length).toBe(0);

      await db.query(
        `INSERT INTO users (id, email, password_hash, display_name) VALUES ('u1', 'u1@test.dev', 'hash', 'U1')`,
      );
      await db.query(
        `INSERT INTO eggs (id, owner_user_id, status, incubation_progress, personality_seed) VALUES ('e1', 'u1', 'HATCHED', 100, 's1')`,
      );
      await db.query(
        `INSERT INTO companions (id, owner_user_id, egg_id, name, personality_seed) VALUES ('c1', 'u1', 'e1', 'Mochi', 's1')`,
      );

      // Second companion for same owner_user_id must fail unique constraint
      await expect(
        db.query(
          `INSERT INTO companions (id, owner_user_id, egg_id, name, personality_seed) VALUES ('c2', 'u1', 'e1', 'Mochi2', 's2')`,
        ),
      ).rejects.toThrow();
    } finally {
      await db.close();
    }
  }, 30_000);

  it('hashes passwords and signs/verifies scoped Sprite tokens', () => {
    const hash = hashPassword('super-secret-pass');
    expect(verifyPassword('super-secret-pass', hash)).toBe(true);
    expect(verifyPassword('wrong-pass', hash)).toBe(false);

    const token = signSpriteToken({ companionId: 'piku_123', spriteId: 'spr_456' }, 'secret-key', 300);
    const verified = verifySpriteToken(token, 'secret-key');
    expect(verified?.companionId).toBe('piku_123');
    expect(verified?.spriteId).toBe('spr_456');
    expect(verifySpriteToken(token, 'wrong-key')).toBeNull();
  });
});
