#!/usr/bin/env bash
set -euo pipefail
if [ ! -f migration/anime-night-d1.sql ]; then echo "Missing migration/anime-night-d1.sql. Run the optional source export on a trusted workstation first." >&2; exit 1; fi
docker compose stop anime-night || true
docker compose run --rm --no-deps --entrypoint node anime-night scripts/import-selfhost.mjs
docker compose up -d minio
docker compose run --rm minio-init
docker compose up -d
echo "Import complete. Verify users, community records and media before switching DNS."
