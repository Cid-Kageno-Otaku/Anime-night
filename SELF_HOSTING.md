# Anime Night — Standalone self-hosted deployment

This is the production deployment path for a normal Linux server. **The destination server does not need a Cloudflare account, Cloudflare API token, Workers runtime, Wrangler, D1, R2, Pages, or any Cloudflare connection.**

The application API runs as a native Node.js process. Persistent application data is stored in SQLite; user uploads are stored in private MinIO object storage; email is delivered through a separate SMTP mailer and background retry queue. Caddy provides HTTPS.

## Included services

- **Anime Night:** React frontend and native Node.js API process.
- **SQLite:** persistent local database in the `anime-night-data` volume.
- **MinIO:** private S3-compatible object storage in `minio-data`.
- **Mailer:** isolated SMTP delivery service using Nodemailer.
- **Email dispatcher:** polls the outbox and retries temporary failures with exponential backoff; after eight failed attempts messages are marked failed.
- **Caddy:** reverse proxy and automatic HTTPS.

The application container uses Node.js built-ins for its HTTP server and SQLite driver. The Docker runtime image does not contain Wrangler or the Cloudflare Workers runtime. Only Caddy publishes public ports. MinIO console is bound to server loopback at port 9001; use an SSH tunnel to access it remotely.

## Requirements

- Linux VPS or dedicated server with Docker Engine and Docker Compose v2.
- Domain pointed to the server public IP; inbound TCP ports 80 and 443 open.
- SMTP credentials from a transactional email provider. Configure SPF, DKIM and DMARC for reliable delivery.
- Outbound HTTPS access from the server to the upstream anime catalogue, news feed, translation providers (if enabled), and SMTP provider.

## Install

1. Download and extract the self-hosted ZIP from GitHub Releases.
2. Copy `.env.example` to `.env`.
3. Set `DOMAIN`, `ACME_EMAIL`, and replace `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `MAILER_TOKEN`, and `INTERNAL_API_TOKEN` with long unique random secrets.
4. Configure SMTP host, port, TLS mode, username, password and verified `MAIL_FROM`. Port 587 normally uses `SMTP_SECURE=false` (STARTTLS); port 465 normally uses `true`.
5. Start: `docker compose up -d --build`; inspect with `docker compose ps` and `docker compose logs -f anime-night mailer email-dispatcher`.
6. Open `https://YOUR_DOMAIN`.

The first start creates the MinIO bucket. Local database state lives in `anime-night-data`; uploaded files live in `minio-data`. Keep both volumes. The app container serves the frontend and API on the same origin, so browsers do not call the upstream anime APIs directly.

## Anime catalogue and region-restricted APIs

Discovery requests are sent to the Anime Night server first. The server queries the AniList GraphQL API, stores successful responses in the local SQLite cache, and serves cached data to visitors. Search results use a shorter cache lifetime; catalogue pages and anime details use longer lifetimes. If the upstream temporarily fails, a previously cached response can still be served.

Poster, banner and character images from AniList are also routed through the Anime Night server. When MinIO is configured, fetched images are cached there, so subsequent visitors do not need to fetch those images from AniList's image CDN directly.

The public Jikan API is no longer used: its public service was discontinued in October 2026. The external news tab now reads Anime News Network's public RSS feed through the server and caches the result locally.

**Important network boundary:** server-side proxying removes the need for each visitor to reach AniList directly. It cannot magically reach an upstream provider that is also blocked from the VPS or that blocks the VPS IP. Choose a VPS region with reliable outbound access to the required upstreams, and check its provider terms and local law. If an upstream becomes unavailable, already cached catalogue data remains available until cache expiry; new uncached searches/details require an upstream connection.

## Multilingual API content

The interface includes English, Persian, Japanese, Spanish, French, German, Portuguese, Korean and Simplified Chinese. Descriptions and supported external article text can be translated server-side and cached. Anime titles, character names, studio names and other identity fields are kept in canonical form.

Configure one or both translation providers in `.env`:

- `DEEPL_API_KEY` for Japanese, Spanish, French, German, Portuguese, Korean and Chinese.
- `GOOGLE_TRANSLATE_API_KEY` for Persian.

Translation keys are optional for startup, but dynamic API text translation requires the corresponding provider key. Keys stay on the server and are never exposed in frontend code. Translation is machine-assisted and may need editorial review for nuance.

## Uploads and MinIO

Community creations are uploaded to the private MinIO bucket. Pending media is visible only to its owner or Super Admin; approved media is served publicly through the application; rejected files are deleted. The upload cap is 50 MB. MinIO console: `http://127.0.0.1:9001`; remote access example: `ssh -L 9001:127.0.0.1:9001 user@server`. Never expose the MinIO API or console publicly.

## Email

The dispatcher checks the outbox every 15 seconds by default. Failed deliveries retry with exponential backoff; after eight attempts they remain marked failed and visible to Super Admin. Configure SMTP before expecting delivery. Email verification and password-reset flows are separate account features and are not activated merely by configuring SMTP.

## Backups

Back up **both** persistent volumes and the private `.env` file. Restore database and media together.

```bash
docker run --rm -v anime-night_anime-night-data:/data -v "$PWD":/backup alpine tar czf /backup/anime-night-db.tgz -C /data .
docker run --rm -v anime-night_minio-data:/data -v "$PWD":/backup alpine tar czf /backup/anime-night-media.tgz -C /data .
```

Compose may prefix volume names; confirm with `docker volume ls`. Store backups off-server and encrypt them.

## Optional one-time migration from the Cloudflare test environment

This is an optional import path only. It is not part of normal installation or operation. Cloudflare credentials and Wrangler are needed only on a trusted workstation that exports data from the old test environment; the destination VPS does not need them.

1. On the trusted workstation, export the source database and media using the optional `scripts/export-cloudflare.sh` helper and its documented source credentials.
2. Copy the project and private `migration/` directory to the destination server.
3. Run `bash scripts/import-selfhost.sh`; it imports the SQL with native SQLite and mirrors media into MinIO.
4. Verify account login, roles, community records, creations and media previews before DNS cutover.

Never place Cloudflare credentials, R2 tokens, SQL exports or media backups in the public release or Git repository.

## Updates

Download the newest versioned GitHub Release ZIP, extract it over a backup copy of the app directory, then run `docker compose up -d --build`. Keep existing volumes and `.env`; never run `docker compose down -v` for routine upgrades.

## Security

The release includes a security baseline: Caddy/Node security headers, login and registration throttling, a declared request-size ceiling, unprivileged Node runtime, hashed passwords and hashed session-token storage. Caddy is the only public ingress; internal app, mailer and MinIO ports must remain private. The built-in authentication limiter is process-local and is not a replacement for a WAF or distributed rate limiting. Follow the full operator checklist in [SECURITY.md](SECURITY.md). Keep `.env`, backups and `migration/` private; use unique secrets and a verified SMTP sender domain; keep MinIO private; update the OS and Docker images; test restores regularly. Never expose internal service ports directly.


## Homepage banner asset

The optional homepage banner is a static frontend asset, separate from member uploads. After the launcher is installed, choose **9) Show homepage banner upload location** to print the exact absolute path. Upload the file as `public/assets/anime-moon-night-hero.webp` inside the extracted application directory. Its browser path is `/assets/anime-moon-night-hero.webp`. Rebuild with `docker compose up -d --build` after adding it. Do not upload it to D1, SQLite, MinIO or R2.
