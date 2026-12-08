#!/usr/bin/env bash
set -euo pipefail
if [ ! -f migration/anime-night-d1.sql ]; then echo "Missing migration/anime-night-d1.sql. Run scripts/export-cloudflare.sh first." >&2; exit 1; fi
docker compose stop anime-night || true
docker compose run --rm --no-deps --entrypoint npx anime-night wrangler d1 execute anime-night-db --local --config wrangler.selfhost.toml --persist-to /data/.wrangler/state --file=/migration/anime-night-d1.sql
docker compose up -d minio
docker compose run --rm --entrypoint /bin/sh minio-init -c 'until mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"; do sleep 2; done; mc mb --ignore-existing "local/$STORAGE_BUCKET"; if [ -d /migration/media ]; then mc mirror /migration/media "local/$STORAGE_BUCKET"; fi'
docker compose up -d
echo "Import complete. Verify users, community records and media."
