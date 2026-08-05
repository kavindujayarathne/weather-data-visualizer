# Kalagunaya Weather Observatory

A hosted platform that imports Sri Lankan weather time-series data, replicates it into additional
location profiles, visualises it on a mobile-first public site with **no raw-data downloads**, and
provides a protected portal for uploading new data.

Built with **Next.js + Supabase (Postgres) + Vercel**. See `LITERATURE_REVIEW_NOTES.md` for the
open-source platform research that informed the governance design.

## Tech stack

| Area | Technology |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Database | Supabase Postgres |
| Auth | Supabase Auth (email/password) |
| Authorization | Postgres Row Level Security |
| Validation | Zod |
| Charts / Map | Recharts / React-Leaflet (OpenStreetMap) |
| Hosting | Vercel |
| Tests | Vitest |

## Data model

- **`weather_profiles`** - one row per station (real or synthetic), with representative marker,
  checksum, status, ownership.
- **`weather_readings`** - one row per reading; keeps original coordinates, `quality_flags`, and the
  full `raw_record` (source data is never rewritten).
- **`data_imports`** - an audit receipt per import (accepted / rejected / warning counts).

Public reads go only through aggregated `SECURITY DEFINER` functions - the raw tables are never
exposed to anon/authenticated clients.

## Local setup

```bash
npm install
```

1. Create a free Supabase project (Region: Southeast Asia is closest to Sri Lanka).
   In the create dialog: keep **Data API** on, turn **auto-expose new tables** off.
2. In Supabase -> SQL Editor, paste and run `supabase/migrations/0001_init.sql`.
3. Copy `.env.local.example` to `.env.local` and fill the three values from
   Supabase -> Project Settings -> API.
4. Create at least one uploader account in Supabase -> Authentication -> Users.

```bash
npm run generate   # build the 3 synthetic demo files into test-data/
npm run import      # load the 5 source profiles into Supabase
npm run dev         # http://localhost:3000
```

Upload a `test-data/synthetic-*.json` file through `/portal/upload` to demonstrate the upload flow.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run import` | Import the 5 source JSON files as real profiles |
| `npm run generate` | Generate the 3 synthetic demo files |
| `npm test` | Run unit tests |

## Deployment

**Supabase:** apply the migration, configure env, create an uploader account, run `npm run import`.

**Vercel:** import the repo, add the three environment variables
(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`),
and deploy. In Supabase -> Authentication -> URL Configuration, add the Vercel URL.

## Download restriction (defence in depth)

1. **Database:** RLS blocks all direct reads of `weather_readings`; public data is served only by
   aggregated, downsampled functions.
2. **API:** endpoints return aggregated/paginated data - there is no bulk-export or raw endpoint.
3. **UI:** no export controls; charts render from aggregates only.

A browser necessarily receives the values it renders; the platform prevents bulk downloads rather than
claiming visible chart values are impossible to inspect.
