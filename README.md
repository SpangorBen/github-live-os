# GitHub Live OS

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/SpangorBen/github-live-os)

A self-hostable, animated GitHub Profile README OS powered by **Cloudflare Workers** + **SQLite Durable Objects** (runs on the free tier).

## Features

- **3D Real Contribution Terrain (`01 OVERVIEW`)**: Maps your real 365-day contribution calendar into a pure-SVG isometric mountain mesh with 3D contribution voxels and a holographic visitor globe.
- **Neural Tech Constellation (`02 TECH MATRIX`)**: Interactive 17-node full-stack graph with animated fiber-optic packets weighted by your real repository languages.
- **Global Visitor Radar (`03 RADAR`)**: Privacy-safe city/country/lat-lon pings read from Cloudflare edge headers (`request.cf`) — zero IP addresses stored.
- **Co-Evolving Hero vs. Boss RPG (`04 HERO vs BOSS`)**: 6 custom transparent PNG sprites that grow automatically from **Baby → Adult → Apex** strictly from your GitHub telemetry:
  - **Hero (`Spark Squire` → `Cyber Paladin` → `Overclock Archon`)**: Levels up from commits, push streaks, closed issues, merged PRs, and passing GitHub Actions (`CI AEGIS` shield).
  - **Boss (`Glitch Wyrmling` → `Legacy Monolith` → `Omega Leviathan`)**: Grows from open bugs (orbiting bug drones), failed GitHub Actions (`ENRAGED` lightning), and idle days (`ENTROPY SHIELD`).
- **Private Repo Safe**: Counts aggregate commits, language bytes, bug counts, and CI pass/fail totals across private repos when `GITHUB_TOKEN` is set — **never** exposes private repo names, descriptions, URLs, or issue titles.
- **Zero-Refresh Hybrid Experience**:
  - **On GitHub**: `01 OVERVIEW` stays visible while `02 TECH MATRIX`, `03 RADAR`, and `04 HERO vs BOSS` expand in native zero-refresh `<details>` drawers (with Boss buttons hidden strictly inside the Boss drawer).
  - **Companion Instant SPA**: Visiting your Worker root (`https://<your-worker>.workers.dev/`) launches a full zero-refresh `fetch()` app supporting `#overview`, `#tech`, `#radar`, and `#boss` deep-links.
- **Dark & Light Mode Morph**: Serves a holographic neon deck on GitHub Dark and a clean daylight tactical blueprint on GitHub Light via `<picture>`.

## Evolution Formulas

- **Hero XP**: `commits365 * 5 + streakDays * 35 + greenCI * 30 + closedIssues * 40 + mergedPRs * 50`
- **Hero Level**: `max(1, floor(sqrt(heroXp / 18)))` (`LV.1–9` Baby, `LV.10–24` Adult, `LV.25+` Apex)
- **Boss Threat**: `openBugs * 320 + failedCI * 480 + idleDays * 400 + bossesSlain * 450`
- **Boss Level**: `max(1, floor(sqrt(bossThreat / 16)))` (`LV.1–9` Baby, `LV.10–24` Adult, `LV.25+` Apex)

## Self-Hosting (5 Minutes)

1. **Fork & install**
   ```bash
   npm install
   ```
2. **Edit `wrangler.jsonc` `[vars]`** with your own `GITHUB_USERNAME`, `DISPLAY_NAME`, `TAGLINE`, `LOCATION`, and `LINKEDIN_URL`.
3. **Deploy to Cloudflare Workers (Free Plan)**
   ```bash
   npx wrangler deploy
   ```
4. **Optional — Enable Private Repo Aggregate Metrics**
   Create a fine-grained read-only GitHub PAT (Metadata, Contents, Issues, Pull requests, Actions: Read-only), then run:
   ```bash
   npx wrangler secret put GITHUB_TOKEN
   ```
5. **Drop the Markdown snippet** (visit `https://<your-worker>.workers.dev/` for a ready-to-copy snippet) into your `<username>/<username>/README.md`.

## Local Checks

```bash
npm run typecheck
npm test
npm run build
```
