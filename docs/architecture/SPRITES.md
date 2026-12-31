# Fly.io Sprites Runtime Lifecycle

## Per-Companion Isolation Model

Every hatched companion receives a dedicated Fly.io Sprite recorded in `companion_runtime_assignments` (`sprite_id`, `sprite_name` formatted as `piku-<companionSuffix>`).

## Self-Contained Bundle (`dist/bundle.mjs`)

`apps/sprite-runtime/package.json` compiles TypeScript and bundles `src/cli.ts` with `esbuild` into a single standalone ESM file (`apps/sprite-runtime/dist/bundle.mjs`, `418.9 KB`) targeting Node 20+.

Why a single bundle:
- Zero runtime `npm install` inside a freshly provisioned Fly.io Sprite VM.
- Fast chunked base64 upload via `bootstrapFlySpriteRuntime()` in `apps/api/src/infrastructure/sprites.client.ts` directly to `/home/sprite/piku-runtime/bundle.mjs`.

## End-to-End Sprite Lifecycle

1. **Provision & Auto-Bootstrap (`provisionCompanionSprite`):**
   - Triggered when an egg hatches (`hatchEggForUser`).
   - When `SPRITES_TOKEN` is configured (and `SPRITES_RUNTIME_MODE !== 'local'`), calls the Fly.io Sprites Control Plane (`POST /v1/sprites`) to create the Sprite and automatically uploads `bundle.mjs`.
   - When `SPRITES_TOKEN` is empty (local development and CI tests), assigns a deterministic local runtime record (`local-sprite-...`) so all lifecycle flows remain testable offline.
2. **Wake & Execute (`wakeFlySpriteForJob`):**
   - API mints a short-lived HMAC-SHA256 Sprite token (`signSpriteToken`) scoped strictly to `{ spriteId, companionId }`.
   - Invokes the Sprite exec endpoint running `node /home/sprite/piku-runtime/bundle.mjs` with `PIKU_JOB_ID`, `PIKU_API_BASE`, and `PIKU_SPRITE_TOKEN`.
   - Self-healing execution path: tries `bundle.mjs`, falls back to legacy `cli.js`, and if missing automatically re-bootstraps `bundle.mjs` and retries.
3. **Scoped Claim & Commit:**
   - Inside the Sprite, `cli.ts` calls `POST /internal/sprite/jobs/:jobId/claim` using its scoped bearer token. The API verifies both token signature/expiry and `context.profile.id === payload.companionId` (`403 TENANT_SCOPE_MISMATCH` on mismatch).
   - Sprite runs `executeSimulationCycle()`, then posts results to `POST /internal/sprite/jobs/:jobId/commit`.
4. **Account Deletion Cleanup (`cleanupUserSprites`):**
   - `DELETE /api/account` queries `companion_runtime_assignments` for the user's companions and sends best-effort `DELETE /v1/sprites/:name` requests before cascading user deletion in PostgreSQL.
