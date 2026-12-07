# Anime Night

Anime Night is a bilingual (Persian/English), dark-themed anime discovery and community frontend deployed on Cloudflare Workers.

## Current features

- Anime discovery, search, characters, genres, and anime news (AniList and Jikan public APIs)
- Shared favorites/watchlist stored in Cloudflare D1
- Shared free-discussion topics, replies, and likes
- Public and owner-only private group shells with group topics
- Shared anime detail comments
- Responsive dark interface and Persian RTL support
- Anime Night branding with a moon symbol between the two words

## Data storage and identity

Community topics, replies, likes, groups, anime comments, and favorites are stored in the Cloudflare D1 database through the Worker API. The frontend imports existing browser-local community data and favorites once after the API becomes available. The old localStorage values are left in place as a recovery copy.

The current identity is a browser-generated client ID plus a display name. It persists in the same browser profile, but it is **not an authenticated account** and can be copied or spoofed. Consequently, owner-only actions and private group visibility are best-effort, not a security boundary. Do not store sensitive information in private groups. Add real authentication and server-verified authorization before treating private groups as secure.

## Cloudflare configuration

The project uses the Worker in `worker.js` and the D1 binding in `wrangler.toml`.

Verify in Cloudflare that:

1. The Worker is named `anime-night`.
2. Its D1 binding is named `DB`.
3. The binding points to the database named `anime-night-db` and the database ID configured in `wrangler.toml`.
4. The Worker is deployed with the current `worker.js` and static assets.

The Worker creates its tables on first API use and adds the `group_id` and `anime_data` columns to older databases when needed.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173). The frontend defaults to the current Anime Night Worker API origin. If you deploy the Worker under a different hostname, set `VITE_API_BASE_URL` to that Worker origin before building.

## Deploy to Cloudflare Workers

1. Push or merge the project files to the GitHub repository.
2. In Cloudflare Workers, connect the repository or deploy with Wrangler.
3. Build command: `npm run build`
4. Deploy command: `npx wrangler deploy`
5. Ensure the project root contains `wrangler.toml` and `worker.js`.

For local Worker preview:

```bash
npm run build
npx wrangler dev
```

Cloudflare will provide a `workers.dev` address. A custom domain is optional.

## Build

```bash
npm run build
```

The production files are generated in `dist/`. GitHub Actions runs this build on pushes to the integration branch and on pull requests targeting `main`.
