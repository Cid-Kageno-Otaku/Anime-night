#!/usr/bin/env bash
set -euo pipefail

mkdir -p migration/media
npx wrangler d1 export anime-night-db --remote --output=./migration/anime-night-d1.sql

: "${CF_ACCOUNT_ID:?Set CF_ACCOUNT_ID}"
: "${R2_ACCESS_KEY_ID:?Set R2_ACCESS_KEY_ID}"
: "${R2_SECRET_ACCESS_KEY:?Set R2_SECRET_ACCESS_KEY}"

AWS_DEFAULT_REGION="auto" \
AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" \
AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" \
aws s3 sync "s3://anime-night-media" "./migration/media" \
  --endpoint-url "https://${CF_ACCOUNT_ID}.r2.cloudflarestorage.com"

echo "Export complete: migration/anime-night-d1.sql and migration/media/"
