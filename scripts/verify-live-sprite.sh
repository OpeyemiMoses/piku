#!/usr/bin/env bash
set -euo pipefail

SPRITE_NAME="${1:-piku-dev}"
CONNECTION_ID="${SPRITES_CONNECTOR_CONNECTION_ID:-YoCAhuABdLD-hGLCLZnEMQ}"
MODEL="${OPENROUTER_MODEL:-openrouter/free}"

echo "=== 1. Building PIKU Sprite Runtime ==="
npm run build --workspace=@piku/shared
npm run build --workspace=@piku/engine
npm run build --workspace=@piku/sprite-runtime

echo "=== 2. Ensuring Fly.io Sprite '${SPRITE_NAME}' exists ==="
if ! sprite list | grep -q "${SPRITE_NAME}"; then
  sprite create --skip-console "${SPRITE_NAME}" || printf 'exit\n' | sprite create "${SPRITE_NAME}"
else
  echo "Sprite '${SPRITE_NAME}' already exists."
fi

echo "=== 3. Checking Node runtime inside '${SPRITE_NAME}' ==="
sprite exec -s "${SPRITE_NAME}" -- node -v

echo "=== 4. Packaging & pushing @piku/sprite-runtime to '${SPRITE_NAME}' ==="
tar -czf - \
  packages/shared/package.json packages/shared/dist \
  packages/engine/package.json packages/engine/dist \
  apps/sprite-runtime/package.json apps/sprite-runtime/dist \
  | sprite exec -s "${SPRITE_NAME}" -- bash -lc 'mkdir -p /home/sprite/piku-runtime && tar -xzf - -C /home/sprite/piku-runtime && ls -la /home/sprite/piku-runtime/apps/sprite-runtime/dist'

echo "=== 5. Testing live Fly.io Sprites Connector (OpenRouter, zero raw keys in Sprite) ==="
sprite exec -s "${SPRITE_NAME}" -- bash -lc "
  curl -fsS -X POST 'https://api.sprites.dev/v1/gateway/openrouter/${CONNECTION_ID}/v1/chat/completions' \
    -H 'Content-Type: application/json' \
    -d '{
      \"model\": \"${MODEL}\",
      \"max_tokens\": 120,
      \"messages\": [
        {\"role\": \"system\", \"content\": \"You are Mochi, a newly hatched PIKU companion writing a short 2-sentence first-person diary entry.\"},
        {\"role\": \"user\", \"content\": \"VERIFIED EVENT: I went to Mosslight Forest and discovered a Cedar Pinecone Charm.\"}
      ]
    }'
"
echo ""
echo "=== Live Sprite + OpenRouter Connector verification complete! ==="
