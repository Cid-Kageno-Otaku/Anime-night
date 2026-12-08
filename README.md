# Anime Moon Night

Anime Moon Night is an anime discovery and community platform.

## Self-hosted installation

For a guided Linux VPS setup, extract the self-hosted release and run:

```bash
sudo bash launcher.sh
```

The launcher creates private random service secrets, generates a one-time launcher password on first run, configures the domain, and provides start/stop/restart, release update, backup/restore, logs, status and resource usage controls. Save the generated password when shown; only its salted password hash is retained.

See [SELF_HOSTING.md](SELF_HOSTING.md) for requirements, SMTP setup, backups and security notes.

The production deployment is standalone Node.js + SQLite + MinIO + SMTP + Caddy. The destination VPS does not require Cloudflare, Wrangler, Workers, D1, R2 or Pages.
