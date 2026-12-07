# Anime Night — Project Instructions

## 1. Project Overview

Anime Night is a community-driven anime encyclopedia and discussion platform.

The goal is to build a complete website where users can discover anime, share opinions, participate in discussions, create communities, and interact with other users.

GitHub Repository:
`Cid-Kageno-Otaku/Anime-night`

Cloudflare Worker:
`anime-night`

## 2. Technology Stack

Known project technologies and infrastructure:

- React
- Vite
- JavaScript / JSX
- Cloudflare Workers
- Cloudflare D1 (SQLite database)
- GitHub for source control and deployment

Build command:
`npm run build`

Build output directory:
`dist`

Inspect the repository before assuming additional libraries, frameworks, or dependencies.

## 3. Main Website Features

The project has been designed around the following features:

### Anime Encyclopedia
- Anime discovery and browsing.
- Anime search.
- Anime information pages.
- Anime-related news and feeds.
- User favorites.

### User Accounts
- User registration.
- Username and account-related functionality.

Important: Verify the actual authentication implementation before assuming secure, server-side authentication exists.

### Community System

The community section should include:

- Free Discussion as the default forum.
- User-created discussion topics.
- User-created groups.
- Public and Private group visibility.
- Group ownership and management.
- Group-specific topics.
- Discussion messages.
- Replies and comments.
- Likes and interactions.

Group creators should be able to select Public or Private visibility.

### Anime Comments

Users should be able to:
- Comment on anime.
- Read other users' comments.
- Reply to comments where supported.

## 4. Database and Persistence

A major project objective is moving away from browser-only storage toward shared server-side persistence.

Cloudflare D1 database:

`anime-night-db`

Expected Worker D1 binding:

`DB`

Important requirements:

- Comments must persist.
- Forum messages must persist.
- Replies must persist.
- Groups and topics must persist.
- Data must be accessible across different users and devices.
- User-specific information must be associated with the correct account.

Do not assume localStorage provides shared persistence.

Inspect the existing implementation and migrate functionality carefully without losing existing features or data.

## 5. Cloudflare Infrastructure

The project uses Cloudflare Workers.

Known configuration:

- Worker name: `anime-night`
- D1 database: `anime-night-db`
- D1 binding: `DB`
- Build command: `npm run build`
- Output directory: `dist`
- Main GitHub branch: `main`

The repository is connected to the Cloudflare deployment workflow.

Verify the current deployment configuration before modifying it.

## 6. Development Rules

All AI agents working on this project must follow these rules:

1. Inspect the existing code before making changes.
2. Never rewrite the entire project unnecessarily.
3. Preserve existing working features.
4. Avoid introducing duplicate components or API endpoints.
5. Keep frontend and backend responsibilities clearly separated.
6. Use Cloudflare D1 for shared persistent data.
7. Validate user input on the server.
8. Never expose database credentials, API secrets, or private environment variables.
9. Maintain compatibility with the existing React/Vite architecture.
10. Test the production build after significant modifications.
11. Explain important changes and identify modified files.
12. Never claim a feature is complete without verifying its implementation.

## 7. Collaboration Between AI Agents

This repository may be maintained by multiple AI coding agents, including ChatGPT and Claude.

Collaboration rules:

- Read this file before starting work.
- Inspect the latest repository state before editing.
- Do not overwrite another agent's unfinished changes.
- Work on separate Git branches whenever possible.
- Use clear commit messages.
- Review changes before merging.
- Report modified files and remaining tasks.
- Do not assume another agent's changes have been deployed.

When working on an existing feature, preserve its original intended behavior.

## 8. Current Development Priorities

Prioritize the following:

1. Verify the current frontend and backend architecture.
2. Verify Cloudflare Worker API routing.
3. Verify the D1 database connection and `DB` binding.
4. Migrate browser-only community data to D1.
5. Implement reliable shared comments and discussion persistence.
6. Verify account and authentication functionality.
7. Test group creation, visibility, ownership, and permissions.
8. Fix existing frontend and production build errors.
9. Test the website after deployment.

## 9. Important Instructions

This document describes the intended architecture and previously established project decisions. It does not guarantee that every listed feature is currently implemented.

Before modifying anything:

- Read the actual source code.
- Inspect the current database schema.
- Inspect Worker routes and API handlers.
- Check package.json and installed dependencies.
- Identify incomplete features.
- Report discrepancies between this document and the actual code.

Do not invent missing functionality or silently remove existing features.

The primary goal is a stable, maintainable, fully functional Anime Night platform.
