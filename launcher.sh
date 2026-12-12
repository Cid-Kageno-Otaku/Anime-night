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
release_catalog(){
  python3 - "$ROOT/release-catalog.json" <<'PY'
import json,sys
items=json.load(open(sys.argv[1],encoding="utf-8")).get("releases",[])
if not items: raise SystemExit("No releases configured in release-catalog.json")
for i,r in enumerate(items,1): print(f"{i}) {r.get('version','?')} — {r.get('name','')} [{r.get('channel','stable')}]\n   {r.get('url','')}")
PY
}
update_release(){
  [[ -f "$ROOT/release-catalog.json" ]] || fail "release-catalog.json is missing."
  release_catalog
  read -rp "Select release number (or M for manual URL): " selection
  local version url checksum tmp ziproot entry
  if [[ "$selection" =~ ^[Mm]$ ]]; then
    read -rp "HTTPS ZIP release URL: " url
    read -rp "Version label: " version
    read -rp "Expected SHA-256 (optional but recommended): " checksum
  else
    [[ "$selection" =~ ^[0-9]+$ ]] || fail "Invalid release selection."
    entry="$(python3 - "$ROOT/release-catalog.json" "$selection" <<'PY'
import json,sys
items=json.load(open(sys.argv[1],encoding="utf-8")).get("releases",[])
i=int(sys.argv[2])-1
if i<0 or i>=len(items): raise SystemExit(2)
r=items[i]; print(r.get("version","")+"\t"+r.get("url","")+"\t"+r.get("sha256",""))
PY
)" || fail "Selected release does not exist."
    IFS=$'\t' read -r version url checksum <<< "$entry"
  fi
  [[ "$url" == https://* ]] || fail "Only HTTPS release URLs are accepted."
  [[ -n "$version" ]] || fail "Release version is required."
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' RETURN
  curl --fail --location --proto '=https' --tlsv1.2 "$url" -o "$tmp/release.zip"
  if [[ -n "$checksum" ]]; then
    [[ "$checksum" =~ ^[A-Fa-f0-9]{64}$ ]] || fail "Invalid SHA-256 in release catalog."
    echo "$checksum  $tmp/release.zip" | sha256sum --check --status || fail "Release SHA-256 mismatch; refusing installation."
  fi
  unzip -q "$tmp/release.zip" -d "$tmp/unpacked"
  ziproot="$(find "$tmp/unpacked" -name compose.yaml -type f -print -quit)"
  [[ -n "$ziproot" ]] || fail "ZIP is missing compose.yaml."
  ziproot="$(dirname "$ziproot")"
  [[ -f "$ziproot/Dockerfile" && -f "$ziproot/launcher.sh" ]] || fail "Release package is incomplete."
  echo "Selected release: $version"
  read -rp "Type INSTALL to continue: " confirm
  [[ "$confirm" == "INSTALL" ]] || { echo "Cancelled."; return 0; }
  if docker compose ps -q anime-night | grep -q .; then backup; fi
  mkdir -p "$tmp/rollback"
  cp -a "$ROOT/." "$tmp/rollback/"
  cp "$ENV_FILE" "$tmp/env.keep"; cp "$AUTH_FILE" "$tmp/auth.keep"
  cp -a "$BACKUP_DIR" "$tmp/backups.keep"
  find "$ROOT" -mindepth 1 -maxdepth 1 ! -name '.env' ! -name '.launcher-auth' ! -name 'backups' ! -name 'release-catalog.json' -exec rm -rf {} +
  cp -a "$ziproot/." "$ROOT/"
  cp "$tmp/env.keep" "$ENV_FILE"; cp "$tmp/auth.keep" "$AUTH_FILE"
  cp -a "$tmp/backups.keep/." "$BACKUP_DIR/"
  printf '%s\n' "$version" > "$ROOT/INSTALLED_VERSION"
  chmod 600 "$ENV_FILE" "$AUTH_FILE"
  if ! docker compose up -d --build; then
    echo "Update failed. Rolling back application files..."
    docker compose down || true
    find "$ROOT" -mindepth 1 -maxdepth 1 ! -name '.env' ! -name '.launcher-auth' ! -name 'backups' ! -name 'release-catalog.json' -exec rm -rf {} +
    cp -a "$tmp/rollback/." "$ROOT/"
    cp "$tmp/env.keep" "$ENV_FILE"; cp "$tmp/auth.keep" "$AUTH_FILE"
    docker compose up -d --build || true
    fail "Update failed; previous application files were restored."
  fi
  echo "Installed Anime Moon Night $version."
  trap - RETURN; rm -rf "$tmp"
}
logs(){ docker compose logs --tail=150 -f anime-night mailer email-dispatcher caddy; }
menu(){
  while true; do
    echo
    echo "=== $APP_NAME launcher ==="
    echo "1) Start services"
    echo "2) Stop services"
    echo "3) Restart services"
    echo "4) Install/update a release from the version catalog"
    echo "5) Create backup"
    echo "6) Restore backup"
    echo "7) View live logs"
    echo "8) Status and resource usage"
    echo "9) Show homepage banner upload location"
    echo "10) Edit private configuration (.env)"
    echo "11) Edit release links and versions (release-catalog.json)"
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
      9) echo; echo "HOMEPAGE BANNER FILE LOCATION"; echo "  $ROOT/public/assets/anime-moon-night-hero.webp"; echo; echo "Upload/copy the image to that exact path. The file is served by the site at:"; echo "  /assets/anime-moon-night-hero.webp"; echo "Then restart/rebuild the app: docker compose up -d --build"; read -rp "Press Enter to continue..." _ ;; 
      10) ${EDITOR:-vi} "$ENV_FILE"; chmod 600 "$ENV_FILE"; docker compose up -d ;;
      11) ${EDITOR:-vi} "$ROOT/release-catalog.json"; python3 -m json.tool "$ROOT/release-catalog.json" >/dev/null || echo "Invalid JSON; fix catalog before updating." ;;
      0) exit 0 ;;
      *) echo "Invalid option." ;;
    esac
  done
}
setup
authenticate
menu
