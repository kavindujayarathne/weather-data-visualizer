-- Kalagunaya Weather Observatory - initial schema, RLS, and aggregated read functions.
-- Paste this whole file into the Supabase SQL editor and run it once.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.weather_profiles (
  id                       uuid primary key default gen_random_uuid(),
  name                     text not null,
  slug                     text not null unique,
  location_label           text,
  location_label_si        text,
  representative_latitude  double precision,
  representative_longitude double precision,
  source_filename          text,
  source_checksum          text,
  is_synthetic             boolean not null default false,
  derived_from_profile_id  uuid references public.weather_profiles (id) on delete set null,
  status                   text not null default 'processing'
                             check (status in ('processing', 'public', 'failed')),
  uploaded_by              uuid references auth.users (id) on delete set null,
  observed_from            timestamptz,
  observed_to              timestamptz,
  reading_count            integer not null default 0,
  created_at               timestamptz not null default now()
);

-- Added after the initial cut; keeps this file re-runnable on an existing database.
alter table public.weather_profiles add column if not exists location_label_si text;

create unique index if not exists weather_profiles_checksum_key
  on public.weather_profiles (source_checksum)
  where source_checksum is not null;

create index if not exists weather_profiles_status_idx on public.weather_profiles (status);

create table if not exists public.weather_readings (
  id                bigint generated always as identity primary key,
  profile_id        uuid not null references public.weather_profiles (id) on delete cascade,
  source_record_id  text,
  observed_at       timestamptz not null,
  latitude          double precision,
  longitude         double precision,
  temperature       double precision,
  humidity          double precision,
  pressure          double precision,
  light_intensity   double precision,
  precipitation     double precision,
  solar_irradiance  double precision,
  source_created_at timestamptz,
  source            text,
  metadata          jsonb,
  quality_flags     text[] not null default '{}',
  raw_record        jsonb,
  created_at        timestamptz not null default now()
);

create index if not exists weather_readings_profile_time_idx
  on public.weather_readings (profile_id, observed_at);

create index if not exists weather_readings_profile_source_idx
  on public.weather_readings (profile_id, source_record_id);

create table if not exists public.data_imports (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid references public.weather_profiles (id) on delete set null,
  uploaded_by    uuid references auth.users (id) on delete set null,
  filename       text,
  checksum       text,
  status         text not null default 'processing',
  accepted_count integer not null default 0,
  rejected_count integer not null default 0,
  warning_count  integer not null default 0,
  error_summary  text,
  created_at     timestamptz not null default now(),
  completed_at   timestamptz
);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Raw readings are never directly readable by anon/authenticated clients.
-- Public reads go exclusively through the SECURITY DEFINER functions below,
-- which only ever return aggregated / shaped data (no bulk raw export).
-- ---------------------------------------------------------------------------

alter table public.weather_profiles enable row level security;
alter table public.weather_readings enable row level security;
alter table public.data_imports    enable row level security;

-- Public, non-sensitive profile metadata is readable when a profile is public.
drop policy if exists "public profiles are viewable" on public.weather_profiles;
create policy "public profiles are viewable"
  on public.weather_profiles for select
  using (status = 'public');

-- An uploader can see their own profiles regardless of status.
drop policy if exists "owners can view own profiles" on public.weather_profiles;
create policy "owners can view own profiles"
  on public.weather_profiles for select
  to authenticated
  using (uploaded_by = auth.uid());

-- An uploader can create profiles they own.
drop policy if exists "authenticated can insert own profiles" on public.weather_profiles;
create policy "authenticated can insert own profiles"
  on public.weather_profiles for insert
  to authenticated
  with check (uploaded_by = auth.uid());

-- No anon/authenticated policies on weather_readings => no direct row access at all.

-- An uploader can see their own import receipts.
drop policy if exists "owners can view own imports" on public.data_imports;
create policy "owners can view own imports"
  on public.data_imports for select
  to authenticated
  using (uploaded_by = auth.uid());

-- ---------------------------------------------------------------------------
-- Aggregated read functions (the only public window into readings)
-- ---------------------------------------------------------------------------

-- Dataset-wide overview.
create or replace function public.get_public_overview()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'profile_count',   count(*),
    'real_count',      count(*) filter (where not is_synthetic),
    'synthetic_count', count(*) filter (where is_synthetic),
    'reading_count',   coalesce(sum(reading_count), 0),
    'observed_from',   min(observed_from),
    'observed_to',     max(observed_to)
  )
  from public.weather_profiles
  where status = 'public';
$$;

-- List of public profiles for the map and cards, with per-profile metric averages.
create or replace function public.get_public_profiles()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(json_agg(row_to_json(p) order by p.name), '[]'::json)
  from (
    select
      wp.slug, wp.name, wp.location_label, wp.location_label_si,
      wp.representative_latitude  as latitude,
      wp.representative_longitude as longitude,
      wp.is_synthetic, wp.reading_count,
      wp.observed_from, wp.observed_to,
      r.avg_temperature, r.avg_humidity, r.avg_pressure, r.avg_light
    from public.weather_profiles wp
    left join lateral (
      select avg(temperature)     filter (where temperature between -40 and 60)      as avg_temperature,
             avg(humidity)        filter (where humidity between 0 and 100)          as avg_humidity,
             avg(pressure)        filter (where pressure between 30000 and 120000)   as avg_pressure,
             avg(light_intensity) filter (where light_intensity between 0 and 100)   as avg_light
      from public.weather_readings wr where wr.profile_id = wp.id
    ) r on true
    where wp.status = 'public'
  ) p;
$$;

-- Single profile metadata + per-metric summary stats.
create or replace function public.get_profile_detail(p_slug text)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_profile public.weather_profiles;
  v_summary json;
begin
  select * into v_profile
  from public.weather_profiles
  where slug = p_slug and status = 'public';

  if not found then
    return null;
  end if;

  select json_build_object(
    'temperature',      json_build_object('min', min(temperature),      'avg', avg(temperature),      'max', max(temperature),      'count', count(temperature)),
    'humidity',         json_build_object('min', min(humidity),         'avg', avg(humidity),         'max', max(humidity),         'count', count(humidity)),
    'pressure',         json_build_object('min', min(pressure),         'avg', avg(pressure),         'max', max(pressure),         'count', count(pressure)),
    'light_intensity',  json_build_object('min', min(light_intensity),  'avg', avg(light_intensity),  'max', max(light_intensity),  'count', count(light_intensity)),
    'precipitation',    json_build_object('min', min(precipitation),    'avg', avg(precipitation),    'max', max(precipitation),    'count', count(precipitation)),
    'solar_irradiance', json_build_object('min', min(solar_irradiance), 'avg', avg(solar_irradiance), 'max', max(solar_irradiance), 'count', count(solar_irradiance))
  ) into v_summary
  from public.weather_readings
  where profile_id = v_profile.id;

  return json_build_object(
    'slug',          v_profile.slug,
    'name',          v_profile.name,
    'location_label', v_profile.location_label,
    'location_label_si', v_profile.location_label_si,
    'latitude',      v_profile.representative_latitude,
    'longitude',     v_profile.representative_longitude,
    'is_synthetic',  v_profile.is_synthetic,
    'reading_count', v_profile.reading_count,
    'observed_from', v_profile.observed_from,
    'observed_to',   v_profile.observed_to,
    'summary',       v_summary
  );
end;
$$;

-- Downsampled time-series for one metric. Always time-bucketed => never a raw dump.
create or replace function public.get_profile_series(
  p_slug   text,
  p_metric text,
  p_from   timestamptz default null,
  p_to     timestamptz default null
)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_profile_id uuid;
  v_from       timestamptz;
  v_to         timestamptz;
  v_span       interval;
  v_bucket     interval;
  v_lo         double precision;
  v_hi         double precision;
  v_result     json;
begin
  if p_metric not in ('temperature','humidity','pressure','light_intensity','precipitation','solar_irradiance') then
    raise exception 'invalid metric %', p_metric using errcode = '22023';
  end if;

  -- plausible range per metric; out-of-range readings are excluded from the chart
  case p_metric
    when 'temperature'     then v_lo := -40;   v_hi := 60;
    when 'humidity'        then v_lo := 0;     v_hi := 100;
    when 'pressure'        then v_lo := 30000; v_hi := 120000;
    when 'light_intensity' then v_lo := 0;     v_hi := 100;
    else v_lo := 0; v_hi := 2000;
  end case;

  select id, coalesce(p_from, observed_from), coalesce(p_to, observed_to)
    into v_profile_id, v_from, v_to
  from public.weather_profiles
  where slug = p_slug and status = 'public';

  if v_profile_id is null then
    return null;
  end if;

  v_span := v_to - v_from;
  v_bucket := case
    when v_span <= interval '3 days'  then interval '1 hour'
    when v_span <= interval '90 days' then interval '1 day'
    else interval '1 week'
  end;

  execute format($q$
    select coalesce(json_agg(row_to_json(b) order by b.bucket), '[]'::json)
    from (
      select
        date_bin(%L, observed_at, %L) as bucket,
        avg(%I) as avg,
        min(%I) as min,
        max(%I) as max
      from public.weather_readings
      where profile_id = %L
        and observed_at between %L and %L
        and %I between %L and %L
      group by 1
    ) b
  $q$, v_bucket, v_from, p_metric, p_metric, p_metric, v_profile_id, v_from, v_to, p_metric, v_lo, v_hi)
  into v_result;

  return json_build_object('metric', p_metric, 'bucket', v_bucket::text, 'points', coalesce(v_result, '[]'::json));
end;
$$;

-- Expose only the aggregated functions to public clients.
grant execute on function public.get_public_overview()                         to anon, authenticated;
grant execute on function public.get_public_profiles()                         to anon, authenticated;
grant execute on function public.get_profile_detail(text)                      to anon, authenticated;
grant execute on function public.get_profile_series(text, text, timestamptz, timestamptz) to anon, authenticated;

-- The trusted server role (service_role, used by the import + upload API) needs
-- full table access. anon/authenticated are deliberately NOT granted table access;
-- their only public window is the aggregated functions above.
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
