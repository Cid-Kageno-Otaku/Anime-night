# Anime Night — Self-hosted deployment

This package runs the same Worker API and React frontend on your own Linux server using Wrangler's local Workers runtime. D1 and R2 are emulated locally and persisted in a Docker volume; the application does not need a Cloudflare account on the destination server.

## Requirements

- A Linux VPS or dedicated server with Docker Engine and the Docker Compose plugin.
- A domain name pointed to the server's public IP (A/AAAA records).
- Inbound TCP ports 80 and 443 open. Caddy obtains and renews HTTPS certificates automatically when DOMAIN is a real public domain.
- For migration from Cloudflare: Node.js/npm, Wrangler authenticated to the source Cloudflare account, AWS CLI, and an R2 S3 API token with read access to the `anime-night-media` bucket.

## First install

1. Copy the package to the server and enter its directory.
2. Copy `.env.example` to `.env`; set `DOMAIN` to your real domain and `ACME_EMAIL` to an email address.
3. Build and start:
   ```bash
   docker compose up -d --build
   ```
4. Check status and logs:
   ```bash
   docker compose ps
   docker compose logs -f anime-night
   ```
5. Open `https://YOUR_DOMAIN`.

The application listens internally on port 8787. Caddy is the public reverse proxy and handles HTTPS. Do not expose port 8787 directly to the internet. The persistent database and media store live in the `anime-night-data` Docker volume. Never run `docker compose down -v` unless you intend to erase that volume.

## Move data from Cloudflare

Do this before switching DNS or disabling the Cloudflare deployment.

1. Install and authenticate Wrangler on a trusted computer that can access the current Cloudflare account.
2. Create an R2 S3 API token with read access to the `anime-night-media` bucket. Keep the key and secret private; do not put them in Git or the application package.
3. Install AWS CLI and set these environment variables in your shell:
   - `CF_ACCOUNT_ID`: your Cloudflare account ID.
   - `R2_ACCESS_KEY_ID`: the R2 S3 access key.
   - `R2_SECRET_ACCESS_KEY`: the R2 S3 secret.
4. Run:
   ```bash
   bash scripts/export-cloudflare.sh
   ```
   This exports the D1 database to `migration/anime-night-d1.sql` and copies R2 objects to `migration/media/`. Treat the migration folder as sensitive: it contains user records, password hashes, sessions and uploaded files. Do not publish it.
5. Copy the entire project folder, including the `migration/` directory, to the new server. Create `.env` and set the domain.
6. Run:
   ```bash
   docker compose build
   bash scripts/import-selfhost.sh
   docker compose up -d
   ```
   The import script stops the app, imports the SQL into the local D1-compatible database and restores media objects into the local R2-compatible store.
7. Verify login, community data, uploaded media, and admin permissions before changing DNS.

## Backups and updates

- Back up the persistent volume regularly. A simple offline backup can be made with:
  ```bash
  docker run --rm -v anime-night_anime-night-data:/data -v "$PWD":/backup alpine tar czf /backup/anime-night-data-backup.tgz -C /data .
  ```
  Your actual volume name may be prefixed by the Compose project directory; check `docker volume ls`.
- Update to a new package by replacing the application files, then run `docker compose up -d --build`. Keep the existing Docker volume. Never remove the volume during routine upgrades.
- Each push to the GitHub main branch builds a new self-hosted ZIP and publishes it as a GitHub Release asset. Download the latest release asset and follow this guide to update.
- Keep a copy of `.env` and the data-volume backup outside the application folder.

## Runtime notes

- The self-hosted Wrangler config is `wrangler.selfhost.toml`; it is intentionally separate from the Cloudflare production config.
- The API uses the same Worker code in both environments. D1 and R2 local state is stored under `/data/.wrangler/state` and survives container restarts.
- YouTube channel sources and uploaded-creation approvals remain in the database, so they move with the D1 export.
- YouTube videos remain embedded from YouTube; the package does not download or mirror third-party videos.
- The default upload cap is 50 MB. Increase it only after considering server storage, request-body limits and backup size.
