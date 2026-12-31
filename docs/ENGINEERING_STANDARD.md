# PIKU Engineering & Codebase Standard

This repository follows the Universal Codebase Structure Standard (saved globally at `../UNIVERSAL_CODEBASE_STANDARD.md` for reuse across projects) adapted specifically to PIKU's multi-package TypeScript monorepo.

## PIKU Monorepo Architecture Map

| Workspace | Layer Responsibility |
|---|---|
| `packages/shared` | Pure domain types, Zod API validation schemas, content catalogues, and versioned 3D asset manifest |
| `packages/engine` | Pure deterministic simulation domain logic (needs, personality, emotions, memory, decision scoring, diary safety validator, social outcomes, world clock) with zero DB or UI dependencies |
| `packages/db` | PostgreSQL / PGlite client adapter, versioned SQL migrations (`migrations/`), password hashing, and scoped Sprite token signing |
| `apps/sprite-runtime` | Standalone per-companion Fly.io Sprite worker CLI + bundled `dist/bundle.mjs` + OpenRouter Connector gateway adapter with reply safety guards |
| `apps/api` | Hono HTTP API: centralized typed env config (`src/config/env.ts`), request correlation & rate-limit middleware (`src/middleware/`), feature services (`src/services/`), and Fly.io Sprites control-plane adapter (`src/infrastructure/sprites.client.ts`) |
| `apps/web` | React + Three.js 2.5D companion client, reusable interactive UI components (`src/components/`), and domain client libraries (`src/lib/`) |
| `docs/` | Architecture, API, security, operations, and 3D asset pipeline documentation |
| `scripts/` | Offline Blender 3D asset rigging/modeling and real-world audio mastering scripts |

---

## Core Engineering Principles

1. **Modularity:** Organize code into independent, clearly defined modules.
2. **Separation of Concerns:** UI, business logic, data access, and infrastructure must have clear responsibilities.
3. **Scalability:** Structure the application to accommodate future functionality without unnecessary restructuring.
4. **Maintainability:** Code must be understandable and maintainable by developers other than its original author.
5. **Reusability:** Shared functionality should be reusable without creating unnecessary dependencies.
6. **Security:** Security must be considered throughout development, not added as an afterthought.
7. **Testability:** Important functionality must be independently testable.
8. **Consistency:** Maintain consistent naming conventions, architectural patterns, and coding standards.
9. **Documentation:** Important functionality, architectural decisions, and setup procedures must be documented.
10. **Simplicity:** Avoid unnecessary abstractions, dependencies, and architectural complexity.

## Dependency Direction

```text
apps/web (UI)  --->  apps/api (Routes + Middleware + Services)
                              |
                              +---> packages/engine (Pure Domain Rules)
                              +---> packages/shared (Contracts & Schemas)
                              +---> packages/db (Persistence Adapter)
                              +---> apps/sprite-runtime (Sprite Worker & AI Connector)
```

- `packages/engine` must never import from `apps/api`, `apps/web`, or `packages/db`.
- `apps/web` must never embed server secrets or access the database directly.
- All external integrations (Fly.io Sprites API, OpenRouter Connector, PostgreSQL) remain isolated behind dedicated adapters.
- All environment variables are loaded and validated through `apps/api/src/config/env.ts` and documented in `.env.example`.

## Definition of Done

Before considering any feature complete:

- [ ] Correct feature ownership and separation of responsibilities.
- [ ] Zod input validation, server-side authentication, and ownership authorization.
- [ ] Structured error responses (no stack traces or internal DB details leaked to clients).
- [ ] Safe logging with `X-Request-Id` correlation and zero logged secrets.
- [ ] Deterministic unit and/or integration tests executed and passing.
- [ ] Production build verified across all affected workspaces.
- [ ] Documentation and `.env.example` updated when configuration or contracts change.
