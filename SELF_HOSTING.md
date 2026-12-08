# Anime Moon Night — standalone self-hosted deployment

Production Linux VPS hosting is independent of Cloudflare. The destination server does not need a Cloudflare account, API token, Workers runtime, Wrangler, D1, R2, Pages or any Cloudflare connection.

## Quick install

1. Download and extract the self-hosted ZIP release.
2. Run `sudo bash launcher.sh` from the extracted directory.
3. On first run, the launcher generates a unique random one-time password and prints it. Save it securely. Only its salted SHA-512 crypt hash is retained in `.launcher-auth`.
4. Enter your domain and ACME email. The launcher creates private random service credentials in `.env` and sets permissions to 600.
5. Configure SMTP in `.env` if outbound email is required.
6. Select **Start services**. Open the HTTPS domain after Caddy obtains its certificate.

## Release links and versions

The launcher reads the editable `release-catalog.json` beside the script. It lists release versions and direct ZIP URLs.

To add a release, edit the catalog from the launcher menu and add an object containing:
- `version`: version/tag, e.g. `v2.4.0`.
- `name`: human-readable release name.
- `channel`: e.g. `stable`, `beta` or `testing`.
- `url`: direct HTTPS URL to the self-hosted ZIP.
- `sha256`: optional 64-character SHA-256 checksum, verified before installation when provided.

The update flow displays the catalog entries and lets you choose one. It also supports a one-off HTTPS ZIP URL. The archive is checked for `compose.yaml`, `Dockerfile` and `launcher.sh`. A running stack is backed up before installation; configuration and data volumes are preserved. If Compose fails to start the new version, application files are rolled back and the previous stack is restarted.

## Included services

- **Anime Moon Night:** React frontend and native Node.js API.
- **SQLite:** persistent local database.
- **MinIO:** private S3-compatible media storage.
- **Mailer and dispatcher:** SMTP delivery with retry queue.
- **Caddy:** reverse proxy and automatic HTTPS.

Only Caddy publishes public ports. MinIO remains private. The application container runs native Node.js and SQLite; it does not run Wrangler or Cloudflare Workers.

## Requirements

- Linux VPS with Docker Engine, Docker Compose v2, curl, unzip, OpenSSL, Python 3 and sha256sum.
- A domain pointed to the server public IP; inbound TCP 80 and 443 open.
- SMTP credentials from a transactional email provider for outbound email.
- Outbound HTTPS access to AniList, Anime News Network and any enabled translation provider.

## Configuration

The launcher generates unique random MinIO and internal service credentials. Configure SMTP in the private `.env` file. Set SPF, DKIM and DMARC for your sender domain. Translation API keys are optional; dynamic text translation needs the corresponding provider key.

## Data and backups

The launcher archives the SQLite data volume, MinIO media volume and private `.env` file under `backups/`. Copy backups off-server and encrypt them. Restore replaces both database and media and requires explicit confirmation. Keep backups private.

## Security

- Keep `.env`, `.launcher-auth` and `backups/` private; never commit them.
- The launcher must run with sudo because it manages Docker. Its password is an additional local gate, not a replacement for SSH security.
- Use SSH keys, disable password-based root SSH where possible, keep the OS and Docker current, and restrict SSH to trusted IPs.
- MinIO API/console and internal application ports must not be exposed publicly.
- Test backup restoration before relying on backups.

## Upstream API limitation

Server-side proxying helps visitors who cannot reach AniList directly, but it cannot bypass an upstream restriction that also blocks the VPS IP. Validate outbound connectivity from the chosen VPS region before DNS cutover.
