# ADR-0002: Deterministic Simulation Engine with Grounded AI Diary & Chat Safety

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Virtual pet apps powered purely by LLMs tend to hallucinate activities, contradict inventory or location state, flip personality wildly from one prompt, or generate emotionally manipulative guilt messages ("you abandoned me").

## Problem

We need companions that feel genuinely expressive in diary entries and chat while guaranteeing factual consistency with the database, gradual believable personality growth, and strict non-punitive emotional safety.

## Decision

1. Isolate all authoritative state transitions (need decay capped at `SAFE_OFFLINE_FLOOR`, bounded diminishing-returns personality updates, evidence-based trait acquisition, activity scoring, decision traces, and social encounter outcomes) inside pure deterministic TypeScript modules in `packages/engine`.
2. Use the OpenRouter Connector strictly as an **expression layer** conditioned on verified events, memories, personality, and mood.
3. Enforce output validators on both surfaces:
   - `validateDiaryAgainstEvents` (`packages/engine/src/diaryValidator.ts`): requires real `sourceEventIds`, blocks guilt/suffering language, and rejects fabricated destinations.
   - `validateConversationReply` (`apps/sprite-runtime/src/adapters/openrouter.adapter.ts`): blocks guilt/suffering, self-harm, prompt-injection leaks, and secret prefixes, falling back to safe memory-grounded templates when triggered.

## Alternatives Considered

- **LLM-driven state mutation:** Unpredictable, expensive to test, and prone to corrupting game state or violating non-punitive rules.
- **Pure template-only dialogue with no LLM:** Safe and deterministic, but less expressive when OpenRouter Connector is active.

## Consequences

- All simulation and safety invariants are 100% unit-testable without network calls.
- Even if OpenRouter is unavailable or returns an unsafe completion, PIKU degrades gracefully without breaking gameplay or trust.
