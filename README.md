# Anime Night

**Anime Night is a bilingual anime discovery and community platform built for people who want more than a place to look up anime.** It brings anime discovery, personal watchlists, discussion spaces, creator content and social interaction together in one shared environment.

The project is built around a simple idea: anime fans should be able to discover something new, keep track of what they watch, share their opinions and creations, and build a community around the series and characters they love — all within one platform.

Anime Night supports **Persian and English** and combines information from established anime data sources with community-created content. Its interface and services are designed for both everyday viewers and the people who help run and moderate the community.

## What you can do with Anime Night

### Discover anime

Explore anime through search and discovery tools, and browse information such as genres, characters and related news. Anime information is retrieved through integrations with **AniList** and **Jikan**, giving users a convenient starting point for finding new series and learning more about titles they already know.

### Build your personal anime space

Create an account and maintain a personal presence in the community. User profiles support a display name, biography and avatar. Personal features include a watchlist and account-linked activity, so community participation is associated with the right user rather than being limited to temporary browser-only data.

### Take part in the community

Anime Night includes shared discussion topics, replies, likes, groups and anime-specific comments. Members can discuss a series, exchange recommendations, take part in group conversations and respond to other fans.

The social area adds user discovery, following, direct one-to-one messaging, in-app notifications and @username mentions. These features connect discussions and people across the platform instead of leaving every interaction isolated on a separate page.

### Watch anime-related videos

The Video Feed brings together videos from public YouTube channels configured by the site's administrators. It separates the experience into a Shorts-oriented feed and a regular online video feed. Videos are embedded using YouTube's privacy-enhanced player; Anime Night does not download or rehost YouTube videos.

The feed is based on the public uploads available from configured channel RSS feeds. Shorts classification is best-effort because the public RSS feed does not provide a definitive Shorts indicator, so some videos may be categorized imperfectly.

### Share your own creations

Anime Night gives members a place to submit fan art, drawings, edits and videos. Submissions enter a private review process first: they are not published in the public gallery until a Super Admin approves them. Creators can check the status of their own submissions, while approved work becomes available for the wider community.

This approval process helps keep the public gallery moderated and gives creators a clear path for contributing original work.

## Community safety and administration

The platform includes account roles and server-side permission checks. Administrative actions are not trusted merely because a button is hidden or shown in the interface: protected operations are checked by the backend.

Super Admin tools support community moderation, review of creator submissions, management of groups and video sources, and oversight of platform activity. Moderation and administrative operations are designed to keep control of sensitive actions on the server.

## Built to be portable

Anime Night uses a React-based frontend and a backend API with persistent data storage. It can be operated through Cloudflare services or deployed as a self-hosted application on infrastructure controlled by its operator.

The self-hosted edition brings the application's supporting services together, including a persistent database, MinIO-based object storage for member uploads, SMTP email delivery with a background queue and retry handling, and HTTPS through Caddy. This allows the platform to run without depending on Cloudflare on the destination server.

The project is intended to remain portable: the application, its data and its uploaded media should be manageable by the site operator, with documented backup and migration paths.

## Project principles

- **Community first:** discovery, discussion, social interaction and creative contributions belong in one connected space.
- **Member identity:** accounts connect profiles and activity across devices and sessions.
- **Moderation by design:** user submissions remain private until approved, and privileged actions are enforced by the backend.
- **Bilingual access:** Persian and English are supported.
- **Operator control:** the self-hosted deployment gives the operator control over application data, uploaded files and service configuration.
- **Extensible foundation:** integrations and supporting services are structured so the platform can grow without tying the self-hosted edition to a single cloud provider.

Anime Night is an evolving community project. Its goal is to become a welcoming home for anime discovery, fan discussion and creativity — shaped by the people who use it and contribute to it.
