# Anime Moon Night

**Anime Moon Night is a bilingual (Persian/English) anime discovery and community platform.** It brings anime discovery, personal watchlists, discussion spaces, creator content, video feeds and social interaction together in one connected environment.

The project is built around a simple idea: anime fans should be able to discover something new, keep track of what they watch, share opinions and creations, and build a community around the series and characters they love — without splitting those activities across unrelated services.

Anime Moon Night combines information from established anime data providers with member-created content. Its React-based interface communicates with a backend API that handles accounts, permissions, community data and media workflows. The application is designed to run on Cloudflare or on infrastructure controlled by the project operator.

## What you can do with Anime Moon Night

### Discover anime

Explore anime through search and discovery tools, and browse information such as genres, characters and related news. Anime catalogue information is retrieved directly by the visitor's browser from the **AniList GraphQL API** for Discovery and homepage showcases. News, accounts and community features continue to use the Anime Moon Night backend.

### Build a personal anime space

Members can create accounts and maintain a personal profile with a display name, biography and avatar. Personal features include a watchlist and account-linked activity, so a member's information and participation are associated with their account rather than being limited to temporary browser-only data.

### Take part in the community

Anime Moon Night includes shared discussion topics, replies, likes, groups and anime-specific comments. Members can discuss a series, exchange recommendations, take part in group conversations and respond to other fans.

The social area adds user discovery, following, direct one-to-one messaging, in-app notifications and `@username` mentions. These features connect discussions and people across the platform instead of leaving every interaction isolated on a separate page.

### Watch anime-related videos

The Video Feed brings together videos from public YouTube channels configured by the site's administrators. It separates the experience into a **YouTube Shorts** section and an **Online Feed** for regular videos. Videos are embedded using YouTube's privacy-enhanced player; Anime Moon Night does not download or rehost YouTube videos.

The feed is based on public uploads available through configured channel RSS feeds. Shorts classification is best-effort because public RSS does not provide a definitive Shorts indicator, so some videos may be categorized imperfectly.

### Share your own creations

Members can submit fan art, drawings, edits and videos to the community gallery. Submissions enter a private review process first: they are not published in the public gallery until a Super Admin approves them. Creators can check the status of their own submissions, while approved work becomes available to the wider community.

This approval process helps protect the public gallery from unreviewed uploads while giving creators a clear path for contributing original work.

## How the platform works

The frontend is responsible for the user experience: pages, navigation, forms and interactive community features. It communicates with the backend API for operations that need shared or persistent data. The backend verifies account identity and permissions before allowing protected actions, then reads or writes the relevant database and media storage.

```mermaid
flowchart TD
    U[Anime Moon Night members] --> FE[React frontend]
    FE --> API[Backend API]
    API --> AUTH[Authentication and permissions]
    API --> DB[(Persistent database)]
    API --> MEDIA[Media storage]
    API --> EXT[AniList and Anime News Network RSS]
    EXT --> API
    AUTH --> DB
```

### Account and permission model

A signed-in account provides a consistent identity for profiles, watchlists, discussions and social activity. Roles determine which administrative operations an account can perform. Sensitive permissions are enforced by the backend API; hiding an administrative control in the interface is not treated as an authorization mechanism.

### Community and social interactions

Topics, replies, anime comments, groups, likes, follows, direct messages and notifications are linked to member accounts. This makes the community a connected system: members can discover each other, follow activity and continue conversations across different areas of the site.

```mermaid
flowchart LR
    A[Member account] --> P[Profile and watchlist]
    A --> C[Topics, replies and anime comments]
    A --> G[Groups and group discussions]
    A --> S[Following and user discovery]
    A --> D[Direct messages]
    C --> N[Notifications and mentions]
    S --> N
    D --> N
```

### Creator submission and moderation flow

Uploads are not immediately public. A member submits an image or video, the backend validates the request and stores the submission as pending. The Super Admin reviews it and either approves or rejects it. Only approved creations are served in the public gallery; pending submissions remain restricted to their owner and authorized administrators.

```mermaid
flowchart TD
    M[Member submits a creation] --> V[Backend validates upload]
    V --> Q[Private pending submission]
    Q --> R[Super Admin review]
    R -->|Approve| PUB[Visible in public gallery]
    R -->|Reject| REJ[Rejected and removed from storage]
```

## Community safety and administration

The platform includes account roles and server-side permission checks. Super Admin tools support community moderation, review of creator submissions, management of groups and video sources, user administration and oversight of platform activity.

The intent is to keep privileged operations under operator control and to make moderation part of the application workflow rather than relying only on frontend behavior.

## Architecture and deployment options

Anime Moon Night has two deployment paths:

- **Cloudflare deployment:** the Worker API uses Cloudflare D1 for persistent relational data. Media uploads require an enabled R2 bucket and a Worker binding named `MEDIA`.
- **Self-hosted deployment:** Docker Compose runs the application as a native Node.js service on a Linux server, with persistent SQLite storage, MinIO-compatible object storage, SMTP mail delivery with a background queue and retries, and Caddy for HTTPS. The production container does not use Wrangler or the Cloudflare Workers runtime; Cloudflare services are not required on the destination server.

```mermaid
flowchart TB
    subgraph CF[Cloudflare deployment]
      CFW[Worker API]
      D1[(Cloudflare D1)]
      R2[(Cloudflare R2 for uploads)]
      CFW --> D1
      CFW --> R2
    end
    subgraph SH[Self-hosted deployment]
      CADDY[Caddy HTTPS reverse proxy]
      APP[Anime Moon Night app and API]
      DB[(Persistent local database)]
      MINIO[(MinIO object storage)]
      MAIL[SMTP mailer and retry queue]
      CADDY --> APP
      APP --> DB
      APP --> MINIO
      APP --> MAIL
    end
```

### Self-hosting and migration

The self-hosted runtime and deployment guidance are documented in [SELF_HOSTING.md](./SELF_HOSTING.md). The launcher also provides a dedicated menu item to show the homepage banner upload path; see [HOMEPAGE_BANNER.md](./HOMEPAGE_BANNER.md). It uses Docker Compose, a persistent local database and MinIO for uploaded files, with Caddy handling HTTPS. Once the target server and its environment configuration are ready, the stack can be started and maintained without a Cloudflare account.

The migration scripts support exporting Cloudflare data and importing it into the self-hosted environment:

- `bash scripts/export-cloudflare.sh` exports the Cloudflare database and configured R2 media.
- `bash scripts/import-selfhost.sh` imports the exported data into the self-hosted environment.

Migration exports contain private application data. Keep the migration directory and backups protected, and never commit credentials, session data or user uploads to the public repository.

### Cloudflare media storage

On Cloudflare, creator uploads require R2 to be enabled for the account and a bucket bound to the Worker as `MEDIA`. Without that binding, the upload feature cannot store new media, although other parts of the site can continue to operate.

### YouTube feed sources

The Video Feed is populated from public YouTube channel RSS feeds. A Super Admin can manage channel sources from the Admin Panel. Use a channel ID beginning with `UC` or a channel URL in the `/channel/UC…` format. Handle URLs such as `/@channelname` are not accepted by the current source form unless the corresponding channel ID is provided.

Anime Moon Night embeds videos; it does not download or rehost them. The channel RSS feed may include both Shorts and regular uploads.

### Creator upload moderation

Signed-in users can submit supported images and videos. Uploads are stored privately and marked as pending until reviewed by a Super Admin. Approved files become visible in the public gallery; rejected files are removed from object storage. The moderation decision is enforced by the backend API, not just by the frontend.

### Local development

The project uses Node.js 22. Install dependencies and start the frontend development server:

```bash
npm install
npm run dev
```

To build the frontend:

```bash
npm run build
```

For the local Worker API and persistent self-hosted runtime, see [SELF_HOSTING.md](./SELF_HOSTING.md). The self-hosted edition runs with `node scripts/selfhost-server.mjs`; it does not use a Cloudflare Workers runtime. Wrangler remains an optional tool only for deploying the separate Cloudflare test environment.

## Project principles

- **Community first:** discovery, discussion, social interaction and creative contributions belong in one connected space.
- **Member identity:** accounts connect profiles and activity across sessions and devices.
- **Moderation by design:** user submissions remain private until approved, and privileged actions are enforced by the backend.
- **Bilingual access:** Persian and English are supported.
- **Operator control:** the self-hosted deployment gives the operator control over application data, uploaded files and service configuration.
- **Portability:** the application can be operated through Cloudflare or moved to infrastructure managed by its operator.
- **Extensibility:** integrations and supporting services are structured so the platform can grow without tying the self-hosted edition to a single cloud provider.

Anime Moon Night is an evolving community project. Its goal is to become a welcoming home for anime discovery, fan discussion and creativity — shaped by the people who use it and contribute to it.


## Self-hosted security

See [SECURITY.md](SECURITY.md) for the self-hosted security controls, operator checklist and documented limitations.

## Trademark and brand

The MIT License covers the source code, not the project's name, logo, icons, or other branding. See [TRADEMARKS.md](TRADEMARKS.md) for the rules on attribution, forks, and brand use.

## Related project

**Native Android app:** [MoonNight.anime](https://github.com/Cid-Kageno-Otaku/MoonNight.anime)

The Android companion app is maintained in a separate repository. Visit it to explore the native Kotlin/Jetpack Compose client and its development.
