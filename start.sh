#!/usr/bin/env bash
# Content Forge launcher — used by the Forge Portal.
set -e
cd "$(dirname "$0")"

PORT="${PORT:-3024}"

if [ ! -d node_modules ]; then
  echo "📦 Installing dependencies…"
  npm install
fi

# Dev by default; pass `prod` to build + start the optimized server.
if [ "$1" = "prod" ]; then
  npm run build
  exec npm run start -- -p "$PORT"
else
  exec npm run dev -- -p "$PORT"
fi
