# Anime Night

Anime Night is a bilingual (Persian/English), dark-themed anime discovery and community frontend deployed on Cloudflare Workers.

## Current features

- Anime discovery, search, characters, genres, and anime news (AniList and Jikan public APIs)
- Local favorites/watchlist
- Free Discussion forum: create topics, reply, and like
- User-created public/private group shells, with topics inside groups
- Anime detail comments
- Responsive dark interface and Persian RTL support
- Anime Night branding with a moon symbol between the two words

## Important storage limitation in this version

Community posts, replies, anime comments, groups, display name, and favorites are stored in the visitor's browser using `localStorage`.

This means:
- They remain after refresh and normal site redeploys in the same browser profile.
- They are **not shared between different visitors or devices**.
- Clearing browser/site data can erase them.
- Display names are not authenticated identities. Private groups are only a local prototype and are not secure access-controlled groups.

For real shared, durable community data and real private groups, the next step is to connect Cloudflare D1 (Cloudflare-managed database) and add authenticated user accounts. This does not require a separate VPS, but it does require creating a D1 database and binding it to this Worker.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

## Deploy to Cloudflare Workers

This project is configured to deploy the Vite build as static assets through a Cloudflare Worker.

1. Push the project files to the GitHub repository.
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

## Build locally

```bash
npm run build
```

The production files are generated in `dist/`.
