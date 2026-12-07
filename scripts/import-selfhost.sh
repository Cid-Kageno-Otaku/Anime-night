#!/usr/bin/env bash
set -euo pipefail

if [ ! -f migration/anime-night-d1.sql ]; then
  echo "Missing migration/anime-night-d1.sql. Run scripts/export-cloudflare.sh first." >&2
  exit 1
fi

docker compose stop anime-night || true

docker compose run --rm --no-deps --entrypoint npx anime-night \
  wrangler d1 execute anime-night-db --local \
  --config wrangler.selfhost.toml \
  --persist-to /data/.wrangler/state \
  --file=/migration/anime-night-d1.sql

if [ -d migration/media ]; then
  while IFS= read -r -d '' file; do
    key="${file#migration/media/}"
    docker compose run --rm --no-deps --entrypoint npx anime-night \
      wrangler r2 object put "anime-night-media/$key" --file="/migration/media/$key" \
      --local --config wrangler.selfhost.toml --persist-to /data/.wrangler/state
  done < <(find migration/media -type f -print0)
fi

docker compose up -d anime-night
echo "Import complete. Check: docker compose logs -f anime-night"
