# PIKU Security & Threat Model

## Security Principles

PIKU enforces server-side authentication, strict per-user tenant ownership, scoped Sprite isolation, secret-free Sprite VMs, validated inputs, rate limits, and non-leaking error responses.

## Threat Model & Controls

| Threat | Mitigation |
|---|---|
| **Unauthorized API access or session hijacking** | `requireAuth` validates Bearer session tokens against `sessions` (`expires_at > NOW()`, `deleted_at IS NULL`). Passwords hashed with Node `crypto.scrypt` + per-user random salt and timing-safe verification (`packages/db/src/auth.ts`). |
| **Cross-tenant data access (IDOR)** | Every companion, diary, inventory, photo, placement, adventure, notification, and ops route resolves `getOwnedCompanionId(userId)` on the server and filters SQL queries by `companion_id` or `user_id`. |
| **Compromised Sprite impersonating another companion** | Sprite tokens are short-lived HMAC-SHA256 signed payloads (`spriteId`, `companionId`, `exp`) verified with `crypto.timingSafeEqual`. `POST /internal/sprite/jobs/:jobId/claim` enforces `context.profile.id === payload.companionId` (`403 TENANT_SCOPE_MISMATCH`). |
| **Provider API key leakage inside Sprite VMs** | No raw OpenRouter, Pinecone, Deepgram, or Box credentials are passed into Sprites. Requests route exclusively through Fly.io's Sprites Connector gateway (`SPRITES_CONNECTOR_GATEWAY_BASE`). |
| **Prompt injection or harmful/guilt-tripping AI output** | `validateConversationReply` (`apps/sprite-runtime/src/adapters/openrouter.adapter.ts`) and `validateDiaryAgainstEvents` (`packages/engine/src/diaryValidator.ts`) screen all generated replies and diaries against guilt/suffering phrases, self-harm, system-prompt leaks, and token prefixes (`sk-`), substituting safe verified fallbacks when violated. |
| **Brute-force login or spam abuse** | Sliding-window rate limiter (`apps/api/src/middleware/rate-limit.middleware.ts`) protects auth, chat, simulation, social, and report endpoints with `429 RATE_LIMITED` and `Retry-After`. |
| **Unwanted social visibility or harassment** | `user_settings.presence_visibility` (`public`, `friends`, `private`) is enforced server-side in SQL. Bidirectional `user_blocks` immediately hide presence and reject encounters with `403`. |
| **Weak production secrets** | `apps/api/src/config/env.ts` fails startup in `NODE_ENV=production` if `AUTH_SECRET` is default or under 24 characters, or if `ADMIN_API_KEY` is left at the dev default. |
| **Stack trace / DB error leakage** | Centralized `app.onError` in `apps/api/src/app.ts` logs structured error details server-side with `requestId` and returns only a generic `500 INTERNAL_SERVER_ERROR` payload to clients. |
| **Orphaned user data or Sprites on deletion** | `DELETE /api/account` issues best-effort Fly.io Sprite deletion via `cleanupUserSprites` and deletes the `users` row with full foreign-key cascades. |
