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
  local mode="${1:-create}" app_id minio_id tmp
  mkdir -p "$BACKUP_DIR"
  if [[ "$mode" == "create" && -e "$BACKUP_DIR/moon-night-db-latest.tar.gz" ]]; then
    fail "A current backup already exists. Choose Update backup (12) to replace it."
  fi
  [[ "$mode" == "create" || "$mode" == "--overwrite" ]] || fail "Unknown backup mode."
  [[ -f "$ENV_FILE" ]] || fail "Private .env file is missing."
  app_id="$(docker compose ps -q anime-night)"
  minio_id="$(docker compose ps -q minio)"
  [[ -n "$app_id" && -n "$minio_id" ]] || fail "Start the stack before creating a backup."
  tmp="$(mktemp -d "$BACKUP_DIR/.backup.XXXXXX")"
  if ! docker run --rm --volumes-from "$app_id" -v "$tmp:/backup" alpine:3.20 sh -c "tar czf /backup/moon-night-db-latest.tar.gz -C /data ." ||
     ! docker run --rm --volumes-from "$minio_id" -v "$tmp:/backup" alpine:3.20 sh -c "tar czf /backup/moon-night-media-latest.tar.gz -C /data ." ||
     ! cp "$ENV_FILE" "$tmp/env-latest.private"; then
    rm -rf "$tmp"
    fail "Backup failed. The previous backup, if any, was kept."
  fi
  chmod 600 "$tmp"/*
  mv -f "$tmp/moon-night-db-latest.tar.gz" "$BACKUP_DIR/moon-night-db-latest.tar.gz"
  mv -f "$tmp/moon-night-media-latest.tar.gz" "$BACKUP_DIR/moon-night-media-latest.tar.gz"
  mv -f "$tmp/env-latest.private" "$BACKUP_DIR/env-latest.private"
  rmdir "$tmp"
  ok "Backup saved/updated in one fixed set of files: $BACKUP_DIR"
}
update_backup(){
  [[ -f "$BACKUP_DIR/moon-night-db-latest.tar.gz" && -f "$BACKUP_DIR/moon-night-media-latest.tar.gz" && -f "$BACKUP_DIR/env-latest.private" ]] ||
    fail "No complete current backup exists. Use Create backup (5) first."
  if confirm_action "Replace the existing backup with the current database and media?" UPDATE; then
    backup --overwrite
  else
    warn "Backup update cancelled."
  fi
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
  if docker compose ps -q anime-night | grep -q .; then backup --overwrite; fi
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
# Lightweight terminal UI: ANSI colors when supported; plain text fallback for logs/non-TTY use.
if [[ -t 1 && -z "${NO_COLOR:-}" ]]; then
  C_RESET=$'\033[0m'; C_BOLD=$'\033[1m'; C_DIM=$'\033[2m'
  C_PURPLE=$'\033[38;5;141m'; C_CYAN=$'\033[38;5;81m'
  C_GREEN=$'\033[38;5;114m'; C_YELLOW=$'\033[38;5;221m'
  C_RED=$'\033[38;5;203m'; C_WHITE=$'\033[97m'
else
  C_RESET=""; C_BOLD=""; C_DIM=""; C_PURPLE=""; C_CYAN=""
  C_GREEN=""; C_YELLOW=""; C_RED=""; C_WHITE=""
fi
line(){ printf '%s\n' "${C_DIM}----------------------------------------------------------------------------${C_RESET}"; }
title(){ printf '\n%s%s  %s%s\n' "$C_BOLD$C_PURPLE" "$APP_NAME" "$1" "$C_RESET"; }
ok(){ printf '  %s[OK]%s %s\n' "$C_GREEN" "$C_RESET" "$*"; }
warn(){ printf '  %s[! ]%s %s\n' "$C_YELLOW" "$C_RESET" "$*"; }
err(){ printf '  %s[ERR]%s %s\n' "$C_RED" "$C_RESET" "$*"; }
pause(){ read -rp "  Press Enter to return to menu..." _; }
confirm_action(){
  local prompt="$1" expected="$2" answer
  read -rp "  $prompt (type $expected): " answer
  [[ "$answer" == "$expected" ]]
}
show_banner_path(){
  title "Homepage banner"
  printf '  Upload the banner to this exact file:\n\n'
  printf '  %s%s%s\n' "$C_CYAN" "$ROOT/public/assets/anime-moon-night-hero.webp" "$C_RESET"
  printf '\n  Public URL: /assets/anime-moon-night-hero.webp\n'
  printf '  Then rebuild: docker compose up -d --build\n'
}
show_status(){
  title "Service status"
  docker compose ps
  printf '\n'
  if docker compose ps -q anime-night | grep -q .; then
    docker stats --no-stream --format '  {{.Name}}  CPU {{.CPUPerc}}  RAM {{.MemUsage}}' 2>/dev/null || true
  else
    warn "Application containers are not running yet."
  fi
}
menu(){
  while true; do
    if [[ -t 1 ]]; then clear 2>/dev/null || true; fi
    printf '%s\n' "$C_PURPLE"
    printf '   █████╗ ███╗   ██╗██╗███╗   ███╗███████╗\n'
    printf '  ██╔══██╗████╗  ██║██║████╗ ████║██╔════╝\n'
    printf '  ███████║██╔██╗ ██║██║██╔████╔██║█████╗  \n'
    printf '  ██╔══██║██║╚██╗██║██║██║╚██╔╝██║██╔══╝  \n'
    printf '  ██║  ██║██║ ╚████║██║██║ ╚═╝ ██║███████╗\n'
    printf '  ╚═╝  ╚═╝╚═╝  ╚═══╝╚═╝╚═╝     ╚═╝╚══════╝\n'
    printf '%s%s  %s%s\n' "$C_BOLD$C_WHITE" "$APP_NAME" "$C_DIM" "NIGHTFALL • SELF-HOSTED CONTROL CENTER"
    printf '%s\n' "$C_RESET"
    line
    printf '  %sSERVICES%s\n' "$C_BOLD$C_CYAN" "$C_RESET"
    printf '   %s1%s  Start services       %s2%s  Stop services\n' "$C_GREEN" "$C_RESET" "$C_GREEN" "$C_RESET"
    printf '   %s3%s  Restart services     %s8%s  Status & resources\n' "$C_GREEN" "$C_RESET" "$C_GREEN" "$C_RESET"
    printf '\n  %sMAINTENANCE%s\n' "$C_BOLD$C_CYAN" "$C_RESET"
    printf '   %s4%s  Install / update     %s5%s  Create backup\n' "$C_GREEN" "$C_RESET" "$C_GREEN" "$C_RESET"
    printf '   %s6%s  Restore backup       %s7%s  Live logs\n' "$C_GREEN" "$C_RESET" "$C_GREEN" "$C_RESET"
    printf '  %s12%s  Update existing backup (overwrite)\n' "$C_GREEN" "$C_RESET"
    printf '\n  %sCONFIGURATION%s\n' "$C_BOLD$C_CYAN" "$C_RESET"
    printf '   %s9%s  Homepage banner path\n' "$C_GREEN" "$C_RESET"
    printf '  %s10%s  Edit private .env    %s11%s  Release catalog\n' "$C_GREEN" "$C_RESET" "$C_GREEN" "$C_RESET"
    line
    printf '   %s0%s  Exit\n\n' "$C_YELLOW" "$C_RESET"
    read -rp "  Select an action [0-12]: " choice
    case "$choice" in
      1) title "Starting services"; docker compose up -d --build; pause ;;
      2) if confirm_action "Stop all Anime Moon Night services?" STOP; then docker compose stop; else warn "Cancelled."; fi; pause ;;
      3) if confirm_action "Restart all services?" RESTART; then docker compose restart; else warn "Cancelled."; fi; pause ;;
      4) update_release; pause ;;
      5) backup; pause ;;
      6) restore; pause ;;
      7) logs ;;
      8) show_status; pause ;;
      9) show_banner_path; pause ;;
      10) ${EDITOR:-vi} "$ENV_FILE"; chmod 600 "$ENV_FILE"; docker compose up -d; pause ;;
      11) ${EDITOR:-vi} "$ROOT/release-catalog.json"; python3 -m json.tool "$ROOT/release-catalog.json" >/dev/null && ok "Release catalog JSON is valid." || err "Invalid JSON; fix catalog before updating."; pause ;;
      12) update_backup; pause ;;
      0) printf '\n  Goodbye.\n'; exit 0 ;;
      *) err "Invalid option."; sleep 1 ;;
    esac
  done
}
setup
authenticate
menu
