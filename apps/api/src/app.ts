import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { gzipSync } from 'node:zlib';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { DbClient } from '@piku/db';
import { rateLimit } from './middleware/rate-limit.middleware.js';
import { requestContext } from './middleware/request-context.middleware.js';
import { createRouteDeps, type AppConfig, type AppVars } from './routes/context.js';
import { registerAuthRoutes } from './routes/auth.routes.js';
import { registerCompanionRoutes } from './routes/companion.routes.js';
import { registerWorldRoutes } from './routes/world.routes.js';
import { registerDiaryChatRoutes } from './routes/diary-chat.routes.js';
import { registerInventoryShopRoutes } from './routes/inventory-shop.routes.js';
import { registerSocialAndOpsRoutes } from './routes/social-ops.routes.js';
import { registerExpansionRoutes } from './routes/expansion.routes.js';
import { registerMultiplayerRoutes } from './routes/multiplayer.routes.js';
import { registerFestivalRoutes } from './routes/festival.routes.js';
import { registerAdminRoutes } from './routes/admin.routes.js';

export type { AppConfig };

const STATIC_MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.webmanifest', '.txt']);
const gzipAssetCache = new Map<string, { mtimeMs: number; buf: Buffer }>();

function cacheControlForPath(reqPath: string, ext: string): string {
  if (ext === '.html') return 'no-cache';
  if (reqPath.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  if (
    reqPath.startsWith('/models/') ||
    reqPath.startsWith('/brand/') ||
    reqPath.startsWith('/item-icons/') ||
    reqPath.startsWith('/kit-icons/') ||
    reqPath.startsWith('/partner-logos/') ||
    reqPath.startsWith('/icons/')
  ) {
    return 'public, max-age=604800';
  }
  return 'public, max-age=3600';
}

export function createApp(db: DbClient, config: AppConfig) {
  const app = new Hono<{ Variables: AppVars }>();

  app.use('*', requestContext());

  const allowedOrigins = config.webOrigin
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    '*',
    cors({
      origin: (origin) => {
        if (!origin) return allowedOrigins[0] ?? '*';
        if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) return origin;
        return allowedOrigins[0] ?? '';
      },
      allowHeaders: ['Content-Type', 'Authorization', 'X-Admin-Key', 'X-Request-Id'],
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
  );

  // Centralized error boundary: never leak stack traces or internal DB details to clients
  app.onError((err, c) => {
    const requestId = c.get('requestId') ?? 'unknown';
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'unhandled_api_error',
        requestId,
        method: c.req.method,
        path: c.req.path,
        message: err instanceof Error ? err.message : String(err),
      }),
    );
    return c.json(
      {
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Something went wrong while processing your request.',
        requestId,
      },
      500,
    );
  });

  // Sliding-window API rate limits (exempt lightweight read/heartbeat polls so live multiplayer never 429s)
  app.use('/api/auth/*', rateLimit({ bucketName: 'auth', windowMs: 15 * 60_000, maxRequests: 25 }));
  app.use('/api/conversation', rateLimit({ bucketName: 'chat', windowMs: 60_000, maxRequests: 30 }));
  app.use('/api/ops/simulate', rateLimit({ bucketName: 'sim', windowMs: 60_000, maxRequests: 25 }));
  app.use('/api/social/report', rateLimit({ bucketName: 'reports', windowMs: 15 * 60_000, maxRequests: 20 }));
  app.use(
    '/api/social/*',
    rateLimit({
      bucketName: 'social',
      windowMs: 60_000,
      maxRequests: 120,
      skip: (c) => c.req.method === 'GET' || c.req.path.endsWith('/heartbeat'),
    }),
  );

  app.get('/health', (c) =>
    c.json({
      ok: true,
      service: 'piku-api',
      dbDriver: db.driver,
      timestamp: new Date().toISOString(),
    }),
  );

  const deps = createRouteDeps(db, config);
  registerAuthRoutes(app, deps);
  registerCompanionRoutes(app, deps);
  registerWorldRoutes(app, deps);
  registerDiaryChatRoutes(app, deps);
  registerInventoryShopRoutes(app, deps);
  registerSocialAndOpsRoutes(app, deps);
  registerExpansionRoutes(app, deps);
  registerMultiplayerRoutes(app, deps);
  registerFestivalRoutes(app, deps);
  registerAdminRoutes(app, deps);

  // Optional single-origin static SPA + streaming media server (used on Fly.io Sprite production hosting)
  if (config.staticDir) {
    const staticRoot = path.resolve(config.staticDir);
    const indexHtmlPath = path.join(staticRoot, 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
      app.get('*', async (c, next) => {
        const reqPath = c.req.path;
        if (reqPath === '/health' || reqPath.startsWith('/api/')) {
          return next();
        }

        let decodedPath: string;
        try {
          decodedPath = decodeURIComponent(reqPath);
        } catch {
          return c.text('Bad Request', 400);
        }

        const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
        let targetPath = path.resolve(staticRoot, relPath);
        if (targetPath !== staticRoot && !targetPath.startsWith(`${staticRoot}${path.sep}`)) {
          return c.text('Forbidden', 403);
        }

        let stat: fs.Stats | null = null;
        try {
          const candidate = fs.statSync(targetPath);
          if (candidate.isFile()) {
            stat = candidate;
          }
        } catch {
          stat = null;
        }

        // SPA fallback for client routes (keep 404 for missing asset extensions like .glb/.png/.js)
        if (!stat) {
          if (path.extname(relPath)) {
            return c.text('Not Found', 404);
          }
          targetPath = indexHtmlPath;
          stat = fs.statSync(indexHtmlPath);
        }

        const ext = path.extname(targetPath).toLowerCase();
        const contentType = STATIC_MIME_TYPES[ext] ?? 'application/octet-stream';
        const cacheControl = cacheControlForPath(reqPath, ext);
        const totalSize = stat.size;
        const rangeHeader = c.req.header('range');

        if (rangeHeader && rangeHeader.startsWith('bytes=')) {
          const [startRaw, endRaw] = rangeHeader.replace(/^bytes=/, '').split('-');
          const start = startRaw ? Number.parseInt(startRaw, 10) : 0;
          const end = endRaw ? Math.min(Number.parseInt(endRaw, 10), totalSize - 1) : totalSize - 1;
          if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= totalSize) {
            return new Response(null, {
              status: 416,
              headers: { 'Content-Range': `bytes */${totalSize}` },
            });
          }
          const chunkSize = end - start + 1;
          const stream = Readable.toWeb(fs.createReadStream(targetPath, { start, end })) as ReadableStream;
          return new Response(stream, {
            status: 206,
            headers: {
              'Content-Type': contentType,
              'Content-Length': String(chunkSize),
              'Content-Range': `bytes ${start}-${end}/${totalSize}`,
              'Accept-Ranges': 'bytes',
              'Cache-Control': cacheControl,
            },
          });
        }

        const acceptEncoding = c.req.header('accept-encoding') || '';
        if (COMPRESSIBLE_EXTS.has(ext) && acceptEncoding.includes('gzip') && totalSize > 512 && totalSize < 5_000_000) {
          let cached = gzipAssetCache.get(targetPath);
          if (!cached || cached.mtimeMs !== stat.mtimeMs) {
            const gz = gzipSync(fs.readFileSync(targetPath), { level: 6 });
            cached = { mtimeMs: stat.mtimeMs, buf: gz };
            if (gzipAssetCache.size > 200) gzipAssetCache.clear();
            gzipAssetCache.set(targetPath, cached);
          }
          return new Response(new Uint8Array(cached.buf), {
            status: 200,
            headers: {
              'Content-Type': contentType,
              'Content-Length': String(cached.buf.byteLength),
              'Content-Encoding': 'gzip',
              Vary: 'Accept-Encoding',
              'Cache-Control': cacheControl,
            },
          });
        }

        const stream = Readable.toWeb(fs.createReadStream(targetPath)) as ReadableStream;
        return new Response(stream, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Content-Length': String(totalSize),
            'Accept-Ranges': 'bytes',
            'Cache-Control': cacheControl,
          },
        });
      });
    }
  }

  return app;
}
