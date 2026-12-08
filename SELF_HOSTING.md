# Anime Moon Night — standalone self-hosted deployment

The production Linux VPS deployment is independent of Cloudflare. The destination server does not need a Cloudflare account, API token, Workers runtime, Wrangler, D1, R2, Pages or any Cloudflare connection.

## Quick install with launcher

1. Download and extract the self-hosted ZIP release.
2. Run `sudo bash launcher.sh` from the extracted directory.
3. On first run, the launcher creates a random one-time password and prints it. Save it securely. The password is stored only as a salted SHA-512 crypt hash in `.launcher-auth`; it is not recoverable from the server.
4. Enter the domain and ACME email. The launcher creates private random secrets in `.env` and sets permissions to 600.
5. Configure SMTP in `.env` if email delivery is required. The launcher menu can reopen the configuration editor.
6. Select **Start services**. Open the configured HTTPS domain when Caddy has issued its certificate.

The launcher menu supports Start, Stop, Restart, Update, Backup, Restore, live logs, service status/resource usage and private configuration editing. Updates create a backup first and preserve `.env`, launcher authentication and Docker volumes.

## Included services

- **Anime Moon Night:** React frontend and native Node.js API.
- **SQLite:** persistent local database.
- **MinIO:** private S3-compatible media storage.
- **Mailer and dispatcher:** SMTP delivery with retry queue.
- **Caddy:** reverse proxy and automatic HTTPS.

Only Caddy publishes public ports. MinIO remains private. The application container runs the Node.js server and SQLite adapter; it does not run Wrangler or the Cloudflare Workers runtime.

## Requirements

- Linux VPS with Docker Engine, Docker Compose v2, curl, unzip, OpenSSL and Python 3.
- A domain pointed to the server public IP; inbound TCP 80 and 443 open.
- SMTP credentials from a transactional email provider for outbound email.
- Outbound HTTPS access to AniList, Anime News Network and any enabled translation provider.

## Configuration

The launcher generates unique random Minio and internal service credentials. Configure SMTP in the private `.env` file. Set SPF, DKIM and DMARC for your sender domain. Translation API keys are optional; dynamic text translation needs the corresponding provider key.

## Data and backups

The launcher backup action archives the SQLite data volume, MinIO media volume and private `.env` file under `backups/`. Copy backups off-server and encrypt them. Restore replaces both database and media; it requires explicit confirmation. Keep backups private.

## Updates

Choose **Update to latest release** in the launcher. It creates a backup, downloads the newest self-hosted GitHub Release, preserves `.env`, launcher authentication and Docker volumes, then rebuilds the stack. Do not use `docker compose down -v` during routine updates.

## Security

- Keep `.env`, `.launcher-auth` and `backups/` private; never commit them.
- The launcher must be run with sudo because it manages Docker. Its password is an additional local gate, not a replacement for SSH security.
- Use SSH keys, disable password-based root SSH where possible, keep the OS and Docker current, and restrict SSH to trusted IPs.
- MinIO API/console and internal application ports must not be exposed publicly.
- Test backup restoration before relying on backups.

## Upstream API limitation

Server-side proxying helps visitors who cannot reach AniList directly, but it cannot bypass an upstream restriction that also blocks the VPS IP. Validate outbound connectivity from the chosen VPS region before DNS cutover.
