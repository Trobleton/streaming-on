# Streaming On

A fast, privacy-first web app for finding where movies and TV shows are streaming, free to watch, or available to rent and buy across supported regions. No account required.

## Features

- **Instant Discovery**: Rotating featured spotlight, trending titles, popular movies, airing TV shows, critically acclaimed picks, and a live "Streaming on your services" row.
- **URL-Synced Search**: Dedicated `/search?q=...&type=...` route with debounced multi-search, shareable URLs, and All / Movies / TV filtering.
- **Unified Availability**: Regional watch options grouped by platform so services offering multiple tiers (Free, Subscription, Rent, Buy) appear once with clear cost badges and direct platform links.
- **Local-First Preferences**: Zero-auth `localStorage` persistence for your watchlist (Unwatched / Watched), selected streaming services, and region (`US`, `CA`, `GB`, `AU`, `DE`, `FR`, `JP`, `BR`, `MX`, `IN`).
- **Two-Layer Caching**: Server-side TTL cache behind a Redis-ready `CacheStore` interface plus client-side memory and `sessionStorage` caching.
- **SEO and AI Discovery**: Dynamic per-title metadata, Open Graph cards, readable slug URLs (`/movie/{id}-{slug}`), Schema.org JSON-LD (`WebSite`, `Movie`, `TVSeries`, `WatchAction`, `FAQPage`), `robots.txt`, `sitemap.xml`, and `llms.txt`.

## Tech Stack

- **Frontend**: Next.js 15 (App Router, React 19, TypeScript), Tailwind CSS 4, Lucide Icons
- **Backend API**: Hono `/v1` API mounted inside Next.js Route Handlers (`src/app/api/[[...route]]/route.ts`), structured so `src/server/` and `src/shared/` can be split into a standalone service when a mobile client is added
- **Validation**: Zod schemas shared across server and client
- **Data Provider**: TMDB API adapter (`src/server/providers/tmdb.ts`) with an automatic built-in demo catalog fallback (`src/server/providers/demo.ts`)

## Project Structure

```text
src/
├── app/                    # Next.js App Router pages, metadata, robots, sitemap, API mount
├── components/             # UI components, PreferencesProvider, ViewTransitionProvider
├── hooks/                  # Client hooks (useDebouncedValue)
├── lib/                    # Client-side cache helper
├── server/                 # Standalone Hono /v1 API, cache, rate limiter, provider adapters
└── shared/                 # Shared Zod schemas, types, region/service definitions, SEO helpers
```

## Getting Started

### Prerequisites

- Node.js 20+
- pnpm (`corepack enable`)

### Local Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Configure environment variables by copying `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Add your free non-commercial TMDB API key (v3 key or v4 Read Access Token):
   ```env
   TMDB_API_KEY=your_tmdb_key_here
   NEXT_PUBLIC_DEFAULT_REGION=US
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```
   If `TMDB_API_KEY` is left blank, the app runs on its built-in sample catalog so you can test the UI immediately.
3. Start the development server:
   ```bash
   pnpm dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `pnpm dev` : Start the local Next.js dev server
- `pnpm build` : Create a production build
- `pnpm start` : Run the production server
- `pnpm typecheck` : Run TypeScript type checking (`tsc --noEmit`)

## API Endpoints

All endpoints are versioned under `/api/v1`:

- `GET /api/v1/health` : Health check and active data source (`tmdb` or `demo`)
- `GET /api/v1/providers` : Supported regions and curated streaming services
- `GET /api/v1/home?type={all|movie|tv}&region={US}&providers={ids}` : Discovery feed sections
- `GET /api/v1/trending?type={all|movie|tv}&window={day|week}&region={US}` : Trending titles
- `GET /api/v1/search?q={query}&type={all|movie|tv}&region={US}` : Multi-search results
- `GET /api/v1/titles/{movie|tv}/{id}?region={US}` : Title details and regional watch availability

## Attribution & Licensing

- Metadata is provided by [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
- Regional streaming availability data is provided by [JustWatch](https://www.justwatch.com/) via TMDB.
- TMDB's free API is for non-commercial use only. Commercial deployment requires migrating the provider adapter to a commercial license or provider (such as Streaming Availability API or Watchmode).
