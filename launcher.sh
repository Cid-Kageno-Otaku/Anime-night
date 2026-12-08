#!/usr/bin/env bash
set -Eeuo pipefail
APP_NAME="Anime Moon Night"
REPO="Cid-Kageno-Otaku/Anime-night"
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
AUTH_FILE="$ROOT/.launcher-auth"
ENV_FILE="$ROOT/.env"
BACKUP_DIR="$ROOT/backups"
mkdir -p "$BACKUP_DIR"

fail(){ printf 'ERROR: %s\n' "$*" >&2; exit 1; }
need(){ command -v "$1" >/dev/null 2>&1 || fail "Required command missing: $1"; }
need openssl; need docker; need curl; need python3; need tar; need unzip
docker compose version >/dev/null 2>&1 || fail "Docker Compose v2 is required."
[[ $EUID -eq 0 ]] || { printf 'Run with sudo: sudo bash launcher.sh\n'; exit 1; }

random_secret(){ openssl rand -hex 32; }
setup(){
  if [[ ! -f "$AUTH_FILE" ]]; then
    echo "First-time launcher setup"
    local password salt hash
    password="$(openssl rand -hex 18)"
    salt="$(openssl rand -hex 16)"
    hash="$(openssl passwd -6 -salt "$salt" "$password")"
    umask 077
    printf '%s:%s\n' "$salt" "$hash" > "$AUTH_FILE"
    chmod 600 "$AUTH_FILE"
    printf '\nYOUR ONE-TIME GENERATED LAUNCHER PASSWORD\n%s\n' "$password"
    printf 'Save it now. It is not stored in plaintext and cannot be displayed again.\n\n'
  fi
  if [[ ! -f "$ENV_FILE" ]]; then
    local domain email
    read -rp "Domain (e.g. anime.example.com): " domain
    read -rp "ACME email for HTTPS certificates: " email
    [[ "$domain" =~ ^[A-Za-z0-9.-]+$ ]] || fail "Invalid domain."
    cat > "$ENV_FILE" <<EOF
DOMAIN=$domain
ACME_EMAIL=$email
DB_PATH=/data/anime-night.sqlite
STORAGE_ENDPOINT=http://minio:9000
MINIO_ROOT_USER=moonnightstorage
MINIO_ROOT_PASSWORD=$(random_secret)
STORAGE_BUCKET=anime-moon-night-media
STORAGE_REGION=us-east-1
MAILER_TOKEN=$(random_secret)
INTERNAL_API_TOKEN=$(random_secret)
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASSWORD=
MAIL_FROM=Anime Moon Night <no-reply@$domain>
EMAIL_POLL_INTERVAL_MS=15000
GOOGLE_TRANSLATE_API_KEY=
DEEPL_API_KEY=
DEEPL_API_URL=https://api-free.deepl.com/v2/translate
EOF
    chmod 600 "$ENV_FILE"
    echo "Created private .env. Edit SMTP values in it before enabling email."
  fi
  [[ -f "$ROOT/compose.yaml" ]] || fail "Run this launcher from the extracted release directory."
}
authenticate(){
  local stored salt expected supplied actual
  stored="$(cat "$AUTH_FILE")"
  salt="${stored%%:*}"; expected="${stored#*:}"
  for attempt in 1 2 3; do
    read -rsp "Launcher password: " supplied; echo
    actual="$(openssl passwd -6 -salt "$salt" "$supplied")"
    unset supplied
    if [[ "$actual" == "$expected" ]]; then return 0; fi
    echo "Incorrect password."
  done
  fail "Too many failed attempts."
}
backup(){
  mkdir -p "$BACKUP_DIR"
  local stamp app_id minio_id
  stamp="$(date -u +%Y%m%d-%H%M%S)"
  app_id="$(docker compose ps -q anime-night)"
  minio_id="$(docker compose ps -q minio)"
  [[ -n "$app_id" && -n "$minio_id" ]] || fail "Start the stack before creating a backup."
  docker run --rm --volumes-from "$app_id" -v "$BACKUP_DIR:/backup" alpine:3.20 sh -c "tar czf /backup/moon-night-db-$stamp.tar.gz -C /data ."
  docker run --rm --volumes-from "$minio_id" -v "$BACKUP_DIR:/backup" alpine:3.20 sh -c "tar czf /backup/moon-night-media-$stamp.tar.gz -C /data ."
  cp "$ENV_FILE" "$BACKUP_DIR/env-$stamp.private"
  chmod 600 "$BACKUP_DIR"/*
  echo "Backup completed: $BACKUP_DIR (database, media and private environment)"
}
restore(){
  echo "Available database backups:"
  ls -1 "$BACKUP_DIR"/moon-night-db-*.tar.gz 2>/dev/null || fail "No database backups found."
  read -rp "Full path to database backup: " db
  read -rp "Full path to media backup: " media
  [[ -f "$db" && -f "$media" ]] || fail "Both backup files must exist."
  read -rp "This replaces current database and media. Type RESTORE to continue: " confirm
  [[ "$confirm" == "RESTORE" ]] || return 0
  docker compose stop anime-night email-dispatcher
  local app_id minio_id
  app_id="$(docker compose ps -aq anime-night | head -n1)"
  minio_id="$(docker compose ps -aq minio | head -n1)"
  [[ -n "$app_id" && -n "$minio_id" ]] || fail "Containers must have been created at least once."
  docker run --rm --volumes-from "$app_id" -v "$db:/backup/db.tgz:ro" alpine:3.20 sh -c "find /data -mindepth 1 -delete; tar xzf /backup/db.tgz -C /data"
  docker run --rm --volumes-from "$minio_id" -v "$media:/backup/media.tgz:ro" alpine:3.20 sh -c "find /data -mindepth 1 -delete; tar xzf /backup/media.tgz -C /data"
  docker compose up -d
  echo "Restore completed."
}
update_release(){
  echo "Creating a safety backup before update..."
  backup
  local url tmp
  url="$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(next((a["browser_download_url"] for a in d.get("assets",[]) if a["name"].endswith("-self-hosted.zip")), ""))')"
  [[ -n "$url" ]] || fail "Could not locate the latest self-hosted release."
  tmp="$(mktemp -d)"
  curl -fL "$url" -o "$tmp/release.zip"
  unzip -q "$tmp/release.zip" -d "$tmp/unpacked"
  cp "$ENV_FILE" "$tmp/env.keep"
  cp "$tmp/env.keep" "$tmp/unpacked/.env"
  cp "$AUTH_FILE" "$tmp/unpacked/.launcher-auth"
  cp -a "$BACKUP_DIR" "$tmp/unpacked/backups"
  find "$ROOT" -mindepth 1 -maxdepth 1 ! -name '.env' ! -name '.launcher-auth' ! -name 'backups' -exec rm -rf {} +
  cp -a "$tmp/unpacked/." "$ROOT/"
  chmod 600 "$ENV_FILE" "$AUTH_FILE"
  docker compose up -d --build
  rm -rf "$tmp"
  echo "Update installed. Persistent Docker volumes were kept."
}
logs(){ docker compose logs --tail=150 -f anime-night mailer email-dispatcher caddy; }
menu(){
  while true; do
    echo
    echo "=== $APP_NAME launcher ==="
    echo "1) Start services"
    echo "2) Stop services"
    echo "3) Restart services"
    echo "4) Update to latest release (automatic backup first)"
    echo "5) Create backup"
    echo "6) Restore backup"
    echo "7) View live logs"
    echo "8) Status and resource usage"
    echo "9) Edit private configuration (.env)"
    echo "0) Exit"
    read -rp "Choose: " choice
    case "$choice" in
      1) docker compose up -d --build ;;
      2) docker compose stop ;;
      3) docker compose restart ;;
      4) update_release ;;
      5) backup ;;
      6) restore ;;
      7) logs ;;
      8) docker compose ps; docker stats --no-stream ;;
      9) ${EDITOR:-vi} "$ENV_FILE"; chmod 600 "$ENV_FILE"; docker compose up -d ;;
      0) exit 0 ;;
      *) echo "Invalid option." ;;
    esac
  done
}
setup
authenticate
menu
