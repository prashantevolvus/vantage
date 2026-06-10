# Vantage ▾ — News Event Tracker

Register a news event (e.g. *FIFA World Cup 2026*) or a topic (e.g. *Indian economy*, *latest AI updates*). Vantage pulls live coverage from trusted free news feeds and generates, on demand:

1. **Current briefing** — a synthesized, source-attributed summary of where the story stands
2. **Timeline** — dated events extracted from coverage, rendered as a wire log
3. **Graphical analysis** — coverage volume per day, coverage tone trend, top sources
4. **Conclusion** — what it all means right now
5. **Outlook** — clearly-labelled scenario projections with likelihoods and early signals to watch

All AI analysis runs through **OpenRouter**, and the **model is fully configurable** — set a server-wide default with `DEFAULT_MODEL` or pick any OpenRouter model per user in **Settings** (users can also bring their own API key).

## How it gets news (free, no news API keys)

- **Google News RSS search** per tracker — highly relevant, thousands of outlets
- **Trusted general feeds** (BBC, Al Jazeera, NPR, The Guardian, The Hindu, Economic Times, TechCrunch, Ars Technica, CNBC, ESPN, Sky Sports) matched against your tracker keywords — edit the list in `server/src/sources.ts`

Vantage stores headlines, snippets and links (with attribution and outbound links), never full article text.

## Stack

- **Server:** Node 20, Express, TypeScript, node-postgres (pg), PostgreSQL, JWT auth
- **Client:** React 18, Vite, Recharts
- **LLM:** OpenRouter chat completions (model configurable)

## Local development

Requires Node ≥ 20 and a PostgreSQL database.

```bash
git clone <this repo> && cd vantage
cp .env.example server/.env       # then edit DATABASE_URL, JWT_SECRET, OPENROUTER_API_KEY

npm run install:all

# Terminal 1 — API on :4000
npm run dev:server

# Terminal 2 — client on :5173 (proxies /api to :4000)
npm run dev:client
```

Production-style run: `npm run build && npm start` (serves the built client and API together on `PORT`).

## Free deployment (Render + Neon)

**1. Database — Neon (free):**
1. Create a project at [neon.tech](https://neon.tech) (free tier).
2. Copy the connection string (use the *pooled* one), e.g. `postgresql://...neon.tech/neondb?sslmode=require`.

**2. App — Render (free):**
1. Push this repo to GitHub.
2. On [render.com](https://render.com): **New → Blueprint**, pick the repo — Render reads `render.yaml`.
3. When prompted, fill in:
   - `DATABASE_URL` — the Neon connection string
   - `OPENROUTER_API_KEY` — optional shared key (or leave empty and have users set their own in Settings)
   - `APP_URL` — fill after the first deploy with your Render URL
4. Deploy. The database schema is created automatically on first start.

Notes on the free tier:
- The service sleeps after ~15 minutes idle; the first request after that takes ~30–60 s to wake. Feeds refresh on demand when you hit **Refresh feed**, so background cron isn't needed (leave `REFRESH_CRON` empty).
- Alternatives that work the same way: Railway, Fly.io, Koyeb. Vercel is not ideal here (long-lived Express server).

## Configuration

| Variable | Purpose | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | — (required) |
| `JWT_SECRET` | Token signing secret | dev value (change it) |
| `OPENROUTER_API_KEY` | Shared OpenRouter key (optional) | empty |
| `DEFAULT_MODEL` | Default OpenRouter model ID | `openrouter/auto` |
| `APP_URL` | Public URL, sent as referer to OpenRouter | `http://localhost:4000` |
| `REFRESH_CRON` | Optional background refresh, cron syntax | disabled |
| `MAX_ARTICLES_FOR_ANALYSIS` | Articles fed to the LLM per analysis | 60 |
| `FEED_CACHE_TTL_MS` | RSS cache lifetime | 600000 (10 min) |

## API overview

```
POST /api/auth/register | /api/auth/login        → { token }
GET  /api/trackers                               → list trackers
POST /api/trackers                               → create { name, keywords, description }
POST /api/trackers/:id/refresh                   → pull feeds & match articles
GET  /api/trackers/:id/articles                  → matched articles
GET  /api/trackers/:id/stats                     → chart data (volume, sources)
POST /api/trackers/:id/analyze                   → run LLM analysis via OpenRouter
GET  /api/trackers/:id/analysis/latest           → latest stored analysis
GET/PUT /api/settings                            → OpenRouter model & key per user
```

## A note on the "Outlook" section

Predictions are generated as **scenario analysis** — multiple labelled trajectories with likelihoods and observable signals — and are flagged in the UI as AI projections, not facts. This is deliberate: it's more honest and more useful than a single confident forecast.
