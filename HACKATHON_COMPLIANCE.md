# PIKU - Fly.io Hack-mas 2026 Compliance Evidence

**Hackathon:** Fly.io Hack-mas 2026 (Dec 26, 2026 – Jan 1, 2027, midnight PST)  
**Fly.io Organization:** `opeyemi-moses` (`https://api.sprites.dev`, backend `sprites_1`)

## 1. Core Hackathon Requirements Status

| Requirement | Status | Verified Evidence |
| --- | --- | --- |
| Companion agent runs on a **Fly.io Sprite** | **VERIFIED LIVE** | Sprite `piku-dev` provisioned in org `opeyemi-moses` (Node `v24.22.1`); `@piku/sprite-runtime` deployed to `/home/sprite/piku-runtime`. |
| Uses at least one **Sprites Connector** (no raw keys in Sprite) | **VERIFIED LIVE** | OpenRouter API-key connector registered at org level: Connection ID `YoCAhuABdLD-hGLCLZnEMQ`, scoped to `access_policy: { name_prefix: "piku-" }`. |
| Live Sprite → Connector call evidence | **VERIFIED LIVE** | Generation ID `gen-1798283004-RDZjpiVyYFcy5q4N6aS8`, routed via `openrouter/free` → `nvidia/nemotron-3.5-lightning:free`, 59 completion tokens, `cost: 0`, zero raw keys in Sprite. |

## 2. Verified Sprites Connector Configuration

- **Provider:** `openrouter`
- **Connection ID:** `YoCAhuABdLD-hGLCLZnEMQ`
- **Access Policy:** `{"name_prefix": "piku-"}` (deny-by-default; isolates PIKU Sprites from other Sprites in the org)
- **Gateway Endpoint (`sprites_1`):**
  `https://api.sprites.dev/v1/gateway/openrouter/YoCAhuABdLD-hGLCLZnEMQ/v1/chat/completions`
- **Default Model:** `openrouter/free` with `reasoning: { effort: "none" }`
- **Credential Isolation:** Raw OpenRouter API key is encrypted in Fly.io's control plane and is **never** stored in `.env`, source code, database, or Sprite filesystems.

## 3. Verified Live Sprite Execution Log (Dec 26, 2026)

Executed inside `piku-dev` via `sprite exec -s piku-dev`:

```json
{
  "id": "gen-1798283004-RDZjpiVyYFcy5q4N6aS8",
  "model": "nvidia/nemotron-3.5-lightning:free",
  "provider": "Nvidia",
  "choices": [
    {
      "finish_reason": "stop",
      "message": {
        "role": "assistant",
        "content": "I waddled through the whispering ferns of Mosslight Forest, my tiny paws stirring the morning mist. I paused when a flash of chestnut caught my eye - there, nestled in the moss, lay the most perfect Cedar Pinecone Charm I had ever seen."
      }
    }
  ],
  "usage": {
    "prompt_tokens": 66,
    "completion_tokens": 59,
    "total_tokens": 125,
    "cost": 0
  }
}
```

## 4. Source Files & Reproducible Verification

- **Sprite Runtime & Connector Client:** `apps/sprite-runtime/src/connector.ts`, `apps/sprite-runtime/src/cycle.ts`, `apps/sprite-runtime/src/cli.ts`
- **Sprites Control Plane Client:** `apps/api/src/spritesClient.ts`
- **Simulation Job & Lease Orchestration:** `apps/api/src/services/simulationService.ts`
- **Reproducible Verification Script:** `./scripts/verify-live-sprite.sh piku-dev`
