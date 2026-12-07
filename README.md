# Anime Night

Anime Night is a bilingual (Persian/English) anime discovery and community application. The same Worker API and React frontend can run on Cloudflare or on a self-managed Linux server.

## Features

- Anime discovery, search, characters, genres and anime news (AniList and Jikan).
- Authenticated accounts, roles, user dashboards and server-enforced administration.
- Shared watchlists, discussion topics, replies, likes, groups and anime comments.
- YouTube video feed populated from configurable public channel RSS feeds.
- Community creations: fan art, drawings, edits and videos. Every submission remains private until the Super Admin approves it.
- Super Admin moderation queue and audit logging.
- Docker-based self-hosted runtime with persistent local D1/R2-compatible storage.
- Automatic self-hosted ZIP release for every push to the main branch.


## Social profiles and communication

Accounts can maintain a public display name, HTTPS avatar URL and short biography. The Social hub supports user discovery, following, direct one-to-one messages, persistent in-app notifications, and `@username` mentions in topics, replies and anime comments. Social records are stored in D1 and are associated with the authenticated account.

Email notification preferences and a transactional `email_outbox` queue are implemented. The queue is intentionally not connected to a sending provider yet: no email domain, binding, API credential or Cloudflare Email Sending configuration is required for the current release. When email delivery is configured later, queued messages can be processed by a delivery worker.

## Cloudflare deployment

The production Worker is configured by `wrangler.toml`, with D1 binding `DB`. The current D1 database is `anime-night-db`.

### R2 requirement for uploads

Creator uploads require an R2 bucket binding named `MEDIA`. The Cloudflare account must first have R2 enabled. Then create the bucket `anime-night-media` and add this binding to `wrangler.toml`:

```toml
[[r2_buckets]]
binding = "MEDIA"
bucket_name = "anime-night-media"
```

Deploy the Worker after adding the binding. Until R2 is enabled and bound, the upload API returns a clear storage-not-configured response; the rest of the site and YouTube feed can still run.

## Configure the YouTube feed

A Super Admin can add public YouTube channel IDs from the Admin Panel. Use a channel ID beginning with `UC` (or paste a `/channel/UC…` URL). The feed reads the channel's public YouTube RSS feed and embeds videos with YouTube's privacy-enhanced player. It does not download or rehost YouTube videos. The RSS feed includes channel uploads, which may include both Shorts and regular videos.

## Creator upload moderation

Signed-in users can submit supported images and videos (maximum 50 MB). Submissions are stored privately and marked `pending`. Only the Super Admin can approve or reject them. Approved files become visible in the public gallery; rejected files are removed from object storage. Moderation is enforced in the Worker API, not just in the frontend.

## Self-hosting and migration

The self-hosted runtime and complete migration instructions are in [SELF_HOSTING.md](./SELF_HOSTING.md). It uses Docker Compose, Wrangler's local Workers runtime, persistent local D1/R2 emulation, and Caddy for HTTPS. It does not require Cloudflare services on the destination server.

Every update merged or pushed to `main` triggers [the self-hosted release workflow](./.github/workflows/self-hosted-release.yml), which builds a versioned ZIP and publishes it under GitHub Releases. The ZIP contains the current source and deployment files; user data and secrets are deliberately excluded.

To migrate existing Cloudflare data, export D1 and R2 first using `bash scripts/export-cloudflare.sh`, then import it on the target server with `bash scripts/import-selfhost.sh`. Keep the migration folder private: it contains account records, password hashes, sessions and user uploads.

## Local development

Requires Node.js 22.

```bash
npm install
npm run dev
```

For the full Worker API with local persistent D1/R2 bindings:

```bash
npm run build
npm run selfhost
```

The self-hosted Wrangler config is `wrangler.selfhost.toml`; do not use it to deploy to Cloudflare.
