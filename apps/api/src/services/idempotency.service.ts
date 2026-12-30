import type { DbClient } from '@piku/db';

export async function runWithIdempotency<T>(
  db: DbClient,
  scope: string,
  key: string | undefined,
  producer: () => Promise<T>,
): Promise<{ replayed: boolean; value: T }> {
  const cleanKey = key?.trim();
  if (!cleanKey) {
    return { replayed: false, value: await producer() };
  }

  const existing = await db.query<{ response_json: T }>(
    'SELECT response_json FROM idempotency_keys WHERE scope = $1 AND key = $2',
    [scope, cleanKey],
  );
  if (existing.rows.length > 0) {
    return { replayed: true, value: existing.rows[0].response_json };
  }

  const value = await producer();
  await db.query(
    `INSERT INTO idempotency_keys (scope, key, response_json, created_at)
     VALUES ($1, $2, $3::jsonb, NOW())
     ON CONFLICT (scope, key) DO NOTHING`,
    [scope, cleanKey, JSON.stringify(value)],
  );
  return { replayed: false, value };
}
