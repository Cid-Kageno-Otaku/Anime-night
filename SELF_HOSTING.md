# Anime Night — Self-hosted deployment

This release runs Anime Night on a standard Linux server. The destination server does **not** need Cloudflare, Workers, D1 or R2. The API runs in the local Wrangler Workers runtime with a persistent local database. MinIO provides private S3-compatible file storage; a separate SMTP mailer and background dispatcher deliver queued email.

## Included services
- **anime-night:** frontend and API.
- **MinIO:** private object storage for uploads, persisted in `minio-data`.
- **Mailer:** isolated SMTP delivery service using Nodemailer.
- **Email dispatcher:** background queue processor with exponential retries; after eight attempts messages are marked failed.
- **Caddy:** reverse proxy and automatic HTTPS.

Only Caddy publishes public ports. MinIO console is bound to server loopback at port 9001; use an SSH tunnel to access it remotely.

## Requirements
- Linux VPS/dedicated server with Docker Engine and Docker Compose v2.
- Domain pointed to server public IP; inbound TCP 80/443 open.
- SMTP credentials from a transactional email provider. Configure SPF, DKIM and DMARC for reliable delivery.

## Install
1. Download and extract the self-hosted ZIP from GitHub Releases.
2. Copy `.env.example` to `.env`.
3. Set `DOMAIN`, `ACME_EMAIL`, and replace `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `MAILER_TOKEN`, `INTERNAL_API_TOKEN` with long unique random secrets.
4. Configure SMTP host, port, TLS mode, username, password and verified `MAIL_FROM`. Port 587 normally uses `SMTP_SECURE=false` (STARTTLS); port 465 normally uses `true`.
5. Start: `docker compose up -d --build`; inspect with `docker compose ps` and `docker compose logs -f anime-night mailer email-dispatcher`.
6. Open `https://YOUR_DOMAIN`.

The first start creates the MinIO bucket. Local database state lives in `anime-night-data`; uploaded files live in `minio-data`. Keep both volumes.

## Email
New registrations queue a welcome email. The dispatcher checks the outbox every 15 seconds by default. Failed deliveries retry with exponential backoff; after eight attempts they remain marked failed and visible to Super Admin. Configure SMTP before expecting delivery. Email verification and password-reset flows are separate account features and are not activated by this infrastructure release.

## Multilingual API content

The interface includes English, Persian, Japanese, Spanish, French, German, Portuguese, Korean and Simplified Chinese. Text returned by AniList and Jikan (such as synopses and news headlines) is translated on demand through a server-side provider and cached in the local database. Anime titles, character names, studio names and other identity fields are intentionally kept in their canonical form rather than translated as ordinary words.

Configure one or both translation providers in `.env`:
- `DEEPL_API_KEY` for Japanese, Spanish, French, German, Portuguese, Korean and Chinese.
- `GOOGLE_TRANSLATE_API_KEY` for Persian. Persian is routed to Google Cloud Translation because it is not assumed to be available from DeepL.

Translation keys are optional for startup, but translated API content requires the corresponding provider key. Never expose these keys in frontend code or commit them to Git.

## Uploads and MinIO
Community creations are uploaded to the private MinIO bucket. Pending media is visible only to its owner or Super Admin; approved media is served publicly through the application; rejected files are deleted. The upload cap remains 50 MB. MinIO console: `http://127.0.0.1:9001`; remote access example: `ssh -L 9001:127.0.0.1:9001 user@server`. Never expose MinIO API/console publicly.

## Backups
Back up **both** persistent volumes and the private `.env` file. Restore database and media together.
```bash
docker run --rm -v anime-night_anime-night-data:/data -v "$PWD":/backup alpine tar czf /backup/anime-night-db.tgz -C /data .
docker run --rm -v anime-night_minio-data:/data -v "$PWD":/backup alpine tar czf /backup/anime-night-media.tgz -C /data .
```
Compose may prefix volume names; confirm with `docker volume ls`. Store backups off-server and encrypt them.

## Move data from Cloudflare
Cloudflare is required only on a trusted workstation for the one-time export; the destination does not need Cloudflare access.
1. Authenticate Wrangler to the source account and install AWS CLI.
2. Create an R2 S3 API token with read access; set `CF_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.
3. Run `bash scripts/export-cloudflare.sh` to export D1 SQL and R2 media into private `migration/`.
4. Copy project and migration folder to destination; configure `.env`.
5. Run `docker compose up -d minio`, then `bash scripts/import-selfhost.sh`.
6. Verify account login, roles, community records, creations and media previews before DNS cutover.

## Updates
Download the newest versioned GitHub Release ZIP, extract over a copy of the app directory, then run `docker compose up -d --build`. Keep existing volumes and `.env`; never run `docker compose down -v` for routine upgrades.

## Security
Keep `.env`, backups and `migration/` private; use unique secrets and verified SMTP sender domain; keep MinIO private; update OS and Docker images; test restores regularly.
