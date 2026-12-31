#!/usr/bin/env bash
set -euo pipefail
export GODEBUG="${GODEBUG:-netdns=go}"

# Deploy the full PIKU stack (real PostgreSQL 18 + Hono API + built 3D Web SPA)
# onto a single persistent Fly.io Sprite with public HTTPS.
#
# Usage:
#   ./scripts/deploy-sprite-prod.sh [sprite-name]
# Example:
#   ./scripts/deploy-sprite-prod.sh piku

SPRITE_NAME="${1:-piku}"
SKIP_BUILD="${2:-}"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

if ! command -v sprite >/dev/null 2>&1; then
  echo "[deploy] sprite CLI not found. Install from https://sprites.dev" >&2
  exit 1
fi

if [ "$SKIP_BUILD" != "--skip-build" ]; then
  echo "[deploy] 1/6 Building all monorepo workspaces..."
  npm run build --workspace=@piku/shared
  npm run build --workspace=@piku/db
  npm run build --workspace=@piku/engine
  npm run build --workspace=@piku/sprite-runtime
  npm run build --workspace=@piku/api
  npm run build --workspace=@piku/web
else
  echo "[deploy] 1/6 Skipping build (--skip-build)."
fi

echo "[deploy] 2/6 Ensuring public HTTPS URL on Sprite '$SPRITE_NAME'..."
INFO_OUT="$(sprite info -s "$SPRITE_NAME")"
AUTH_MODE="$(printf '%s\n' "$INFO_OUT" | awk '/^Auth:/ {print $2}' | tr -d '\r')"
if [ "$AUTH_MODE" != "public" ]; then
  sprite config update -s "$SPRITE_NAME" --url-auth public >/dev/null
  INFO_OUT="$(sprite info -s "$SPRITE_NAME")"
fi
LIVE_URL="$(printf '%s\n' "$INFO_OUT" | awk '/^URL:/ {print $2}' | tr -d '\r')"
if [ -z "$LIVE_URL" ]; then
  echo "[deploy] Could not resolve public URL for Sprite '$SPRITE_NAME'." >&2
  exit 1
fi
echo "[deploy] Target Live URL: $LIVE_URL"

echo "[deploy] 3/6 Uploading server packages and migrations..."
sprite exec -s "$SPRITE_NAME" -- bash -lc "mkdir -p /home/sprite/piku-app/apps/web"
COPYFILE_DISABLE=1 tar -czf - \
  package.json \
  package-lock.json \
  packages/shared/package.json \
  packages/shared/dist \
  packages/db/package.json \
  packages/db/dist \
  packages/db/src/migrations \
  packages/engine/package.json \
  packages/engine/dist \
  apps/sprite-runtime/package.json \
  apps/sprite-runtime/dist \
  apps/api/package.json \
  apps/api/dist \
  apps/web/package.json \
  | sprite exec -s "$SPRITE_NAME" -- tar -xzf - -C /home/sprite/piku-app

echo "[deploy] 4/6 Installing production Node dependencies on Sprite '$SPRITE_NAME'..."
sprite exec -s "$SPRITE_NAME" -- bash -lc '
set -euo pipefail
cd /home/sprite/piku-app
npm ci --omit=dev --ignore-scripts --workspace=@piku/shared --workspace=@piku/db --workspace=@piku/engine --workspace=@piku/sprite-runtime --workspace=@piku/api
'

if [ "$SKIP_BUILD" = "--fast" ]; then
  echo "[deploy] 5/6 Fast-syncing index.html, assets, and brand media to Sprite '$SPRITE_NAME'..."
  COPYFILE_DISABLE=1 tar -czf - -C apps/web dist/index.html dist/assets dist/brand \
    | sprite exec -s "$SPRITE_NAME" -- bash -lc "rm -rf /home/sprite/piku-app/apps/web/dist/assets && tar -xzf - -C /home/sprite/piku-app/apps/web"
else
  echo "[deploy] 5/6 Streaming built 3D web SPA (apps/web/dist) to Sprite '$SPRITE_NAME'..."
  COPYFILE_DISABLE=1 tar -cf - -C apps/web dist \
    | sprite exec -s "$SPRITE_NAME" -- bash -lc "rm -rf /home/sprite/piku-app/apps/web/dist && tar -xf - -C /home/sprite/piku-app/apps/web"
fi

echo "[deploy] 6/6 Configuring production .env and restarting piku-server service..."
# Build clean env override payload without echoing secrets
ENV_PAYLOAD_FILE="$(mktemp)"
trap 'rm -f "$ENV_PAYLOAD_FILE"' EXIT
if [ -f "$REPO_ROOT/.env" ]; then
  grep -E '^(SPRITES_|OPENROUTER_|PINECONE_|DEEPGRAM_|BOX_|WORKOS_|PIKU_LIVE_SPRITE_NAME|PIKU_AUTONOMOUS_|PIKU_DIARY_|PIKU_SCHEDULER_)' "$REPO_ROOT/.env" \
    | grep -v '^WORKOS_REDIRECT_URI=' > "$ENV_PAYLOAD_FILE" || true
fi

cat "$ENV_PAYLOAD_FILE" | sprite exec -s "$SPRITE_NAME" -- bash -lc "
set -euo pipefail
cd /home/sprite/piku-app
PG_PW=\$(cat /home/sprite/piku-app/.pg_password)
if [ ! -f /home/sprite/piku-app/.auth_secret ]; then
  openssl rand -hex 32 > /home/sprite/piku-app/.auth_secret
  chmod 600 /home/sprite/piku-app/.auth_secret
fi
if [ ! -f /home/sprite/piku-app/.admin_api_key ]; then
  openssl rand -hex 24 > /home/sprite/piku-app/.admin_api_key
  chmod 600 /home/sprite/piku-app/.admin_api_key
fi
AUTH_SEC=\$(cat /home/sprite/piku-app/.auth_secret)
ADMIN_KEY=\$(cat /home/sprite/piku-app/.admin_api_key)
PARTNER_LINES=\$(cat)
cat > /home/sprite/piku-app/.env <<ENVEOF
NODE_ENV=production
PORT=4000
API_BASE_URL=${LIVE_URL}
WEB_ORIGIN=${LIVE_URL}
PIKU_STATIC_DIR=/home/sprite/piku-app/apps/web/dist
DATABASE_URL=postgres://piku:\${PG_PW}@127.0.0.1:5432/piku
AUTH_SECRET=\${AUTH_SEC}
ADMIN_API_KEY=\${ADMIN_KEY}
WORKOS_REDIRECT_URI=${LIVE_URL}/api/auth/workos/callback
\${PARTNER_LINES}
ENVEOF
chmod 600 /home/sprite/piku-app/.env

NODE_BIN=\$(which node)
sprite-env services delete piku-server 2>/dev/null || true
sprite-env services create piku-server \
  --cmd \"\$NODE_BIN\" \
  --args \"/home/sprite/piku-app/apps/api/dist/index.js\" \
  --dir /home/sprite/piku-app \
  --needs postgres \
  --http-port 4000 \
  --duration 8s || true
sprite-env services list
"

echo "[deploy] Verifying live HTTPS health endpoint..."
for i in $(seq 1 15); do
  if curl -fsS "${LIVE_URL}/health" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
curl -sS "${LIVE_URL}/health"
echo ""
echo "[deploy] Done! Live at ${LIVE_URL}"
