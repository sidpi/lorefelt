<p align="center">
  <a href="https://lore.sidcandev.in">
    <img src="public/logo.png" alt="Lorefelt" width="240" />
  </a>
</p>

<p align="center">
  <strong>The video game lines that stayed with you.</strong><br />
  A dark-editorial community archive for memorable game dialogue, personal reflections, and mood-based discovery.
</p>

<p align="center">
  <a href="https://lore.sidcandev.in">Live Site</a> ·
  <a href="https://lore.sidcandev.in/games">Games</a> ·
  <a href="https://lore.sidcandev.in/tags">Tags</a> ·
  <a href="LICENSE">GNU AGPL-3.0</a>
</p>

---

## Overview

**Lorefelt** is a community archive built around a quiet, reading-first editorial aesthetic (`#151412` warm dark canvas, `Newsreader` serif quote typography, `1px` hairline rules, and a single `#3CFFD0` mint accent). Contributors share exact dialogue lines from video games, optionally explain why a moment resonated with them, tag scenes by mood or theme, and safeguard late-game twists behind unified spoiler veils.

### Key Features

- **Curated Dialogue Stream:** Browse by **Top**, **Trending**, **Recent**, or **Verified authors**, and filter by **Game**, **IGDB Genre**, **Mood/Theme Tag**, and persistent **Spoiler Visibility** (`Hide late-game spoilers` / `Show all`).
- **Spoiler Protection:** Posts marked `is_spoiler` mask the speaking character, scene note, and quote together behind an explicit reveal control until toggled.
- **Discord OAuth & Guest Passes:**
  - **Discord members** (`identify` scope only) receive verified attribution, higher feed/vote weighting, bookmarking, custom display name & 1-line bio, live IGDB catalog lookup on `/submit`, and automatic claiming of prior guest posts.
  - **Guests** can start a Turnstile-protected, rate-limited guest pass (`lorefelt_guest`) to submit lines, vote, and add reflections immediately—and connect Discord later to claim their history.
- **Author Ownership & Archives:** Edit metadata/spoilers/tags (or quote text before votes/reflections accrue), remove your own quotes or reflections, explore public contributor archives at `/u/[handle]`, and export (`.json`) or delete your account from `/profile?tab=settings`.

---

## Screenshots

### Home Feed & Featured Spotlight
![Lorefelt Home Feed](docs/screenshots/home-desktop.png)

### Quote Detail & Reflections
![Lorefelt Quote Detail](docs/screenshots/quote-detail.png)

### Game Archive (`/games/[slug]`)
![Lorefelt Game Archive](docs/screenshots/game-detail.png)

### Public Contributor Archive (`/u/[handle]`)
![Lorefelt Contributor Archive](docs/screenshots/contributor-archive.png)

---

## Architecture & Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js 16 (App Router, React 19, TypeScript) |
| **Styling & Typography** | Tailwind CSS v4, `Newsreader`, `Inter`, `JetBrains Mono` |
| **Edge Runtime** | Cloudflare Workers via `@opennextjs/cloudflare` |
| **Database & Search** | Cloudflare D1 (`drizzle-orm/d1`) + SQLite FTS5 (`dialogues_fts`) |
| **Rate Limiting & Cache** | Upstash Redis (`@upstash/redis`, `@upstash/ratelimit`) |
| **Auth & Bot Defense** | Auth.js v5 (Discord OAuth2) + HMAC Guest Sessions + Cloudflare Turnstile |
| **Game Metadata** | IGDB API v4 (`src/lib/igdb.ts`, Twitch token cached in Redis, `3 req/s` queue) |
| **CI/CD** | GitHub Actions ([deploy.yml](.github/workflows/deploy.yml)) on pushes to `main` |

---

## Local Development

### 1. Install dependencies & configure environment

```bash
npm install
cp .env.example .env
```

Fill in `.env` (and `.dev.vars` for local Wrangler/OpenNext previews):

- `AUTH_SECRET`, `AUTH_DISCORD_ID`, `AUTH_DISCORD_SECRET`
- `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` (for IGDB v4)
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
- `GUEST_SESSION_SECRET`

### 2. Apply local D1 migrations & start dev server

```bash
npx wrangler d1 migrations apply lorefelt-db --local
npm run dev
```

### 3. Checks & Deployment

```bash
npx tsc --noEmit       # Typecheck
npm test               # Vitest unit tests
npm run lint           # ESLint
npm run build          # Next.js production build
npm run cf:build       # OpenNext Cloudflare Worker bundle
npm run cf:deploy      # Deploy to Cloudflare Workers
```

---

## Legal & Attribution

- **Game Data & Artwork:** Game metadata and `3:4` cover art are provided by [IGDB](https://www.igdb.com/). All quoted dialogue belongs to its respective game, studio, and rights holders.
- **Policies:** [Terms of Service](https://lore.sidcandev.in/terms) · [Privacy Policy](https://lore.sidcandev.in/privacy)

---

## License

This project is licensed under the **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)** — see [LICENSE](LICENSE) for full terms.

Under AGPL-3.0:
- Anyone who modifies, forks, or deploys a modified version of Lorefelt over a network (including hosted/SaaS instances) **must** make the complete corresponding source code publicly available under the same AGPL-3.0 license and preserve copyright and license notices.
- Provided as-is with no warranty.
