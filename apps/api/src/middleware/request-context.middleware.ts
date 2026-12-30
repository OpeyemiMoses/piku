import crypto from 'node:crypto';
import type { MiddlewareHandler } from 'hono';

export function requestContext(): MiddlewareHandler {
  return async (c, next) => {
    const incomingId = c.req.header('x-request-id')?.trim();
    const requestId =
      incomingId && incomingId.length <= 64 && /^[a-zA-Z0-9._-]+$/.test(incomingId)
        ? incomingId
        : `req_${crypto.randomBytes(6).toString('hex')}`;

    c.set('requestId', requestId);
    c.header('X-Request-Id', requestId);

    const startedAt = Date.now();
    await next();

    const durationMs = Date.now() - startedAt;
    const status = c.res.status;
    if (process.env.NODE_ENV !== 'test' && (status >= 400 || durationMs >= 1000)) {
      console.log(
        JSON.stringify({
          level: status >= 500 ? 'error' : 'warn',
          event: 'http_request',
          requestId,
          method: c.req.method,
          path: c.req.path,
          status,
          durationMs,
        }),
      );
    }
  };
}
