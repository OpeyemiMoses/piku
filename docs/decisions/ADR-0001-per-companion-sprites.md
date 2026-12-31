# ADR-0001: Per-Companion Fly.io Sprites with Single-File Runtime Bundle

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

PIKU companions live autonomously while users are away, running periodic decision cycles, generating memories, and invoking LLM-backed diary and chat capabilities via Fly.io Sprites Connectors.

## Problem

Running all companions inside one shared worker process weakens tenant isolation and fails to showcase Fly.io Sprites' per-entity microVM model. Conversely, installing `node_modules` inside every freshly provisioned Sprite adds latency, network fragility, and maintenance overhead.

## Decision

1. Provision one dedicated Fly.io Sprite per hatched companion, tracked 1:1 in `companion_runtime_assignments`.
2. Bundle `apps/sprite-runtime/src/cli.ts` with `esbuild` into a single standalone ESM file (`apps/sprite-runtime/dist/bundle.mjs`) during build.
3. Auto-bootstrap `bundle.mjs` into `/home/sprite/piku-runtime/bundle.mjs` upon Sprite provisioning (and self-heal on exec if missing) via `apps/api/src/infrastructure/sprites.client.ts`.
4. Authenticate Sprite-to-API job claim/commit calls with short-lived HMAC-SHA256 tokens strictly scoped to `{ spriteId, companionId }`, and route LLM calls through Fly.io's OpenRouter Connector with zero raw API keys inside the Sprite.
5. Destroy provisioned Sprites on `DELETE /api/account` (`cleanupUserSprites`).

## Alternatives Considered

- **Shared single-process worker:** Simpler initially, but lacks per-companion VM isolation and does not use Fly.io Sprites as intended.
- **Custom Docker image per Sprite with full `node_modules`:** Slower cold updates and heavier deployment coupling compared to pushing a `418.9 KB` self-contained ESM bundle.

## Consequences

- Each companion gets true runtime isolation with fast, reproducible updates.
- Local development and CI tests remain zero-dependency by automatically falling back to local execution when `SPRITES_TOKEN` is unset.
- The API image must include the built `apps/sprite-runtime/dist/bundle.mjs` artifact (enforced in CI).
