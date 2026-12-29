# PIKU Testing Strategy & CI

## Testing Philosophy

Tests are deterministic, fast, and run completely offline using in-memory PGlite (`createDbClient({ inMemory: true })`) and verified local connector fallbacks. No external API keys or live Fly.io network calls are required to run the full suite.

## Test Suites

| Workspace | Test File | Coverage |
|---|---|---|
| `@piku/db` | `packages/db/src/db.test.ts` | Idempotent SQL migrations (`001` through `004`), DB-level one-primary-companion constraint, scrypt password hashing, HMAC Sprite token signing & verification. |
| `@piku/engine` | `packages/engine/src/engine.test.ts` | Seeded personality reproducibility, `SAFE_OFFLINE_FLOOR` need cap (zero guilt/suffering), evidence-based trait acquisition, bounded diminishing-returns personality updates, energy-aware rest preference, shy vs sociable encounter divergence, diary guilt/fabrication rejection. |
| `@piku/sprite-runtime` | `apps/sprite-runtime/src/runtime.test.ts` | Fly.io Sprites Connector gateway URL construction (zero embedded raw keys), bounded offline simulation cycle with decision traces & verified diary, `validateConversationReply` guilt/self-harm/prompt-leak/em-dash guards, grounded fallback chat. |
| `@piku/api` | `apps/api/src/api.test.ts` | Full end-to-end lifecycle: register -> egg care -> hatch (and duplicate-hatch idempotency) -> care -> equip & home placement -> kit validation & adventure -> idempotent offline Sprite cycle -> diary & chat memory retrieval -> shared-world encounter, relationships & block enforcement. |
| `@piku/api` | `apps/api/src/reliability-security.test.ts` | Auth boundaries (`401`/`403`), `X-Request-Id` propagation, cross-user diary isolation, wrong-tenant Sprite claim rejection (`403 TENANT_SCOPE_MISMATCH`), diary newest-first ordering + single read + read-all, persisted `home_decor_theme`, notification center + preference gating, true `'friends'` visibility enforcement, expired-lease recovery, account deletion cascade, and sliding-window `429 RATE_LIMITED` + `Retry-After`. |

## Running Tests Locally

```bash
# Run everything (topological build + Sprite bundle + typecheck + all 18 tests)
npm run check

# Run tests only across all workspaces
npm test

# Run a single workspace suite
npm run test --workspace=@piku/api
```

## Continuous Integration

GitHub Actions workflow [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) runs on every push and pull request targeting `main`:
1. Installs dependencies via `npm ci` on Node.js 24.
2. Runs `npm run build` in topological workspace order.
3. Verifies `apps/sprite-runtime/dist/bundle.mjs` is non-empty.
4. Runs `npm run typecheck` across all 6 workspaces.
5. Runs `npm test` across all test suites.
