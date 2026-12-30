import crypto from 'node:crypto';
import type { MiddlewareHandler } from 'hono';

interface Bucket {
  timestamps: number[];
}

export interface RateLimitOptions {
  bucketName: string;
  windowMs: number;
  maxRequests: number;
  keyFn?: (c: Parameters<MiddlewareHandler>[0]) => string;
  skip?: (c: Parameters<MiddlewareHandler>[0]) => boolean;
}

const stores = new Map<string, Map<string, Bucket>>();

function getStore(bucketName: string): Map<string, Bucket> {
  let s = stores.get(bucketName);
  if (!s) {
    s = new Map();
    stores.set(bucketName, s);
  }
  return s;
}

export function clearRateLimitBuckets(): void {
  stores.clear();
}

function getClientKey(c: Parameters<MiddlewareHandler>[0]): string {
  const userId = c.get('userId') as string | undefined;
  if (userId) return `u:${userId}`;
  const authHeader = c.req.header('authorization') || '';
  if (authHeader.startsWith('Bearer ') && authHeader.length > 16) {
    const tokenHash = crypto.createHash('sha256').update(authHeader.slice(7).trim()).digest('hex').slice(0, 16);
    return `tok:${tokenHash}`;
  }
  const fwd = c.req.header('x-forwarded-for') || c.req.header('fly-client-ip') || c.req.header('x-real-ip') || 'local';
  return `ip:${fwd.split(',')[0].trim()}`;
}

/**
 * Clean sliding-window rate limiter middleware (returns 429 + Retry-After header).
 * Automatically bypassed only when PIKU_DISABLE_RATE_LIMIT=1 (e.g., load testing).
 */
export function rateLimit(opts: RateLimitOptions): MiddlewareHandler {
  const store = getStore(opts.bucketName);
  let sweepCounter = 0;

  return async (c, next) => {
    if (process.env.PIKU_DISABLE_RATE_LIMIT === '1' || opts.skip?.(c)) {
      return next();
    }

    const now = Date.now();
    const cutoff = now - opts.windowMs;
    const key = opts.keyFn ? opts.keyFn(c) : getClientKey(c);

    let bucket = store.get(key);
    if (!bucket) {
      bucket = { timestamps: [] };
      store.set(key, bucket);
    }

    // Drop timestamps outside the sliding window
    while (bucket.timestamps.length > 0 && bucket.timestamps[0] <= cutoff) {
      bucket.timestamps.shift();
    }

    if (bucket.timestamps.length >= opts.maxRequests) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1000));
      c.header('Retry-After', String(retryAfterSec));
      c.header('X-RateLimit-Limit', String(opts.maxRequests));
      c.header('X-RateLimit-Remaining', '0');
      return c.json(
        {
          error: 'RATE_LIMITED',
          message: `Too many requests. Please wait ${retryAfterSec}s and try again.`,
          retryAfterSeconds: retryAfterSec,
        },
        429,
      );
    }

    bucket.timestamps.push(now);
    c.header('X-RateLimit-Limit', String(opts.maxRequests));
    c.header('X-RateLimit-Remaining', String(Math.max(0, opts.maxRequests - bucket.timestamps.length)));

    // Periodic lightweight memory sweep
    if (++sweepCounter % 250 === 0) {
      for (const [k, b] of store.entries()) {
        if (b.timestamps.length === 0 || b.timestamps[b.timestamps.length - 1] <= cutoff) {
          store.delete(k);
        }
      }
    }

    return next();
  };
}
