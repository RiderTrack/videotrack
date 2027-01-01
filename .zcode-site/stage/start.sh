#!/usr/bin/env bash
# VideoTrack — arranque en ZCode Sites (runtime /app, puerto $PORT)
set -e
cd "$(dirname "$0")"
export PORT="${PORT:-3000}"
export DB_PATH="${DATA_DIR}/videotrack.db"
export UPLOADS_DIR="${DATA_DIR}/uploads"
export FRONTEND_DIR="dist"
export JWT_SECRET="$(head -c 32 /dev/urandom | base64 | tr -d '\n=+')"
mkdir -p "$DATA_DIR" "$UPLOADS_DIR"
exec node backend/src/index.js
