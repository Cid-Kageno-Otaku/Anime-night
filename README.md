# Anime Moon Night

Anime Moon Night is an anime discovery and community platform.

## Self-hosted installation

1. Download and extract the self-hosted Linux release ZIP.
2. Run `sudo bash launcher.sh` from the extracted directory.
3. On first run, the launcher generates a unique one-time password and prints it. Save it securely; only a salted hash is retained.
4. Enter your domain and ACME email. The launcher creates private random service credentials and a mode-600 `.env`.
5. Start the stack from the launcher menu.

## Release catalog and updates

The launcher reads `release-catalog.json` beside `launcher.sh`. Choose **Install/update a release** to see configured versions and their direct ZIP links. Choose **Edit release links and versions** to add or change entries. Each entry contains a version, display name, channel, HTTPS ZIP URL and optional SHA-256 checksum. Checksums are verified whenever supplied. A one-off HTTPS URL can also be entered from the update menu.

Example entry:

```json
{
  "version": "v2.4.0",
  "name": "Next release",
  "channel": "stable",
  "url": "https://example.com/anime-moon-night-v2.4.0-self-hosted.zip",
  "sha256": "OPTIONAL_64_CHARACTER_SHA256"
}
```

The updater validates the ZIP structure, creates a backup when an existing stack is running, preserves private configuration and attempts a file rollback if Compose cannot start the new version.

See [SELF_HOSTING.md](SELF_HOSTING.md) for requirements, SMTP setup, backup/restore and security notes.

The production deployment is standalone Node.js + SQLite + MinIO + SMTP + Caddy. The destination VPS does not require Cloudflare, Wrangler, Workers, D1, R2 or Pages.
