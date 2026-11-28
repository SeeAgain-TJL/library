#!/bin/sh
set -eu
cd "$(dirname "$0")"
export NODE_ENV=production
export NEXT_TELEMETRY_DISABLED=1
export HOSTNAME=127.0.0.1
export PORT="${PORT:-10001}"
if [ "$#" -eq 1 ] && [ "$1" = --migrate ]; then
  exec ./bin/node scripts/migrate.mjs
fi
if [ "$#" -ne 0 ]; then
  printf 'Usage: %s [--migrate]\n' "$0" >&2
  exit 2
fi
exec ./bin/node server.js
