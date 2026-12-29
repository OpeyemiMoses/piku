# OpenRouter Connector & AI Safety

## Zero Raw API Keys Inside Sprites

PIKU routes all LLM requests (diary writing and companion chat) through the **Fly.io Sprites Connector Gateway** (`apps/sprite-runtime/src/connector.ts`):

```text
{gatewayBaseUrl}/{provider}/{connectionId}/v1/chat/completions
```

- Example: `http://sprite.internal/v1/gateway/openrouter/<connection_id>/v1/chat/completions`
- The OpenRouter API secret is managed entirely by Fly.io's Connector proxy; no raw `OPENROUTER_API_KEY` is ever injected into Sprite environment variables, client bundles, or logs.
- Every call (successful, failed, or local fallback) is recorded in `connector_call_records` with `provider`, `connection_id`, `task_type`, `model`, `status`, `latency_ms`, and token usage.

## Deterministic Verified Fallback

When `SPRITES_CONNECTOR_CONNECTION_ID` is unset or the external gateway times out, `connector.ts` seamlessly falls back to deterministic, memory-grounded local generation so the companion remains responsive and tests remain 100% deterministic offline.

## Conversation Emotional-Safety & Prompt-Injection Validator

Every companion chat reply (both OpenRouter responses and local fallbacks) passes through `validateConversationReply(rawReply)` in `apps/sprite-runtime/src/connector.ts`:

1. **Emotional Safety:** Blocks guilt-tripping, abandonment accusations, suffering claims, or self-harm language.
2. **Prompt-Injection & Secret Leak Protection:** Rejects outputs attempting to expose system prompts, internal instructions, bearer tokens, or `sk-` API key prefixes.
3. **Formatting Normalization:** Strips em-dashes and excessive length while keeping replies warm, grounded, and concise.
4. **Safe Fallback Substitution:** Any reply failing validation is replaced with a cozy, memory-safe response before being persisted to `conversations` or returned to the client.
