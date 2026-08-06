# Kalagunaya Weather Observatory

A hosted platform that imports Sri Lankan weather time-series data, replicates it into additional
location profiles, visualises it on a mobile-first public site with **no raw-data downloads**, and
provides a protected portal for uploading new data.

Built with **Next.js + Supabase (Postgres) + Vercel**.

## Tech stack

| Area | Technology |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Styling | Tailwind CSS + CSS custom properties (light / dark themes) |
| Database | Supabase Postgres |
| Auth | Supabase Auth (email/password) |
| Authorization | Postgres Row Level Security |
| Validation | Zod |
| Charts | Hand-built SVG (`components/WeatherChart.tsx`) |
| Map | Hand-built SVG (`components/LkMap.tsx`, `lib/lk-geo.json`) |
| Geocoding | Nominatim / OpenStreetMap |
| Hosting | Vercel |
| Tests | Vitest |

The chart and map are rendered directly as SVG rather than through a charting or mapping library.
Both are driven by the same CSS custom properties as the rest of the UI, so they theme with the page,
and the chart renders at true pixel size on every viewport instead of scaling a fixed drawing down on
small screens.

## How profiles work

One uploaded file becomes one profile, matching the source data's own grouping.

- **Naming** is assigned by the platform: `Profile 1`, `Profile 2`, and so on. The uploaded filename
  is never used for the name, so an arbitrarily named file cannot produce an off-pattern profile.
  The original filename is kept in `weather_profiles.source_filename` for provenance.
- **Location** is resolved from the coordinates inside the file. The readings' dominant coordinate
  cluster is reverse-geocoded to its administrative district, in English and Sinhala, and shown as a
  subtitle (`Profile 1 · Nuwara Eliya`). Coordinates are the only location data the source files
  carry, so nothing is hand-assigned.

If the geocoder is unavailable the import still succeeds and the profile simply carries no location
label. Ingestion never depends on a third-party service being up.

## Data model

- **`weather_profiles`** - one row per profile (real or synthetic), with the representative marker,
  resolved `location_label` / `location_label_si`, checksum, status, and ownership.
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
   The file is idempotent and safe to re-run.
3. Copy `.env.local.example` to `.env.local` and fill the three values from your Supabase
   project's API settings.
4. Create at least one uploader account in Supabase -> Authentication -> Users.

```bash
npm run generate    # build the 3 synthetic demo files into test-data/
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

## Attribution

Location names are derived from [OpenStreetMap](https://www.openstreetmap.org/copyright) data via the
Nominatim reverse-geocoding API. OpenStreetMap data is available under the Open Database License
(ODbL). The Sri Lanka outline used by the map is stored locally in `lib/lk-geo.json`.
