import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeFile } from '../normalization';
import { dominantCoordinate } from '../geo';
import { reverseGeocodePlace } from '../geocode';
import type { NormalizedReading } from '../types';

export interface IngestOptions {
  name: string;
  slug: string;
  records: unknown[];
  checksum: string;
  filename: string;
  isSynthetic: boolean;
  derivedFromProfileId?: string | null;
  uploadedBy?: string | null;
  status?: 'processing' | 'public' | 'failed';
}

export interface IngestResult {
  duplicate: boolean;
  profileId: string | null;
  slug: string;
  accepted: number;
  rejected: number;
  warnings: number;
  observedFrom: string | null;
  observedTo: string | null;
}

const READING_CHUNK = 1000;

function toRow(profileId: string, r: NormalizedReading) {
  return {
    profile_id: profileId,
    source_record_id: r.sourceRecordId,
    observed_at: r.observedAt,
    latitude: r.latitude,
    longitude: r.longitude,
    temperature: r.temperature,
    humidity: r.humidity,
    pressure: r.pressure,
    light_intensity: r.lightIntensity,
    precipitation: r.precipitation,
    solar_irradiance: r.solarIrradiance,
    source_created_at: r.sourceCreatedAt,
    source: r.source,
    metadata: r.metadata,
    quality_flags: r.qualityFlags,
    raw_record: r.rawRecord,
  };
}

async function uniqueSlug(db: SupabaseClient, base: string): Promise<string> {
  let candidate = base;
  let n = 1;
  for (;;) {
    const { data } = await db.from('weather_profiles').select('id').eq('slug', candidate).maybeSingle();
    if (!data) return candidate;
    n += 1;
    candidate = `${base}-${n}`;
  }
}

// Shared ingestion used by both the seed script and the upload API.
export async function ingestProfile(db: SupabaseClient, opts: IngestOptions): Promise<IngestResult> {
  const status = opts.status ?? 'public';

  const { data: existing } = await db
    .from('weather_profiles')
    .select('id, slug')
    .eq('source_checksum', opts.checksum)
    .maybeSingle();

  if (existing) {
    return {
      duplicate: true,
      profileId: existing.id,
      slug: existing.slug,
      accepted: 0,
      rejected: 0,
      warnings: 0,
      observedFrom: null,
      observedTo: null,
    };
  }

  const normalized = normalizeFile(opts.records);
  const marker = dominantCoordinate(normalized.accepted);
  const slug = await uniqueSlug(db, opts.slug);

  // Location comes from the readings' own coordinates. Nulls on failure: a
  // geocoder outage must not fail an import.
  const place = await reverseGeocodePlace(marker?.latitude, marker?.longitude);

  const importReceipt = await db
    .from('data_imports')
    .insert({
      uploaded_by: opts.uploadedBy ?? null,
      filename: opts.filename,
      checksum: opts.checksum,
      status: 'processing',
    })
    .select('id')
    .single();

  const { data: profile, error: profileError } = await db
    .from('weather_profiles')
    .insert({
      name: opts.name,
      slug,
      location_label: place.label,
      location_label_si: place.labelSi,
      representative_latitude: marker?.latitude ?? null,
      representative_longitude: marker?.longitude ?? null,
      source_filename: opts.filename,
      source_checksum: opts.checksum,
      is_synthetic: opts.isSynthetic,
      derived_from_profile_id: opts.derivedFromProfileId ?? null,
      status: 'processing',
      uploaded_by: opts.uploadedBy ?? null,
      observed_from: normalized.observedFrom,
      observed_to: normalized.observedTo,
      reading_count: normalized.accepted.length,
    })
    .select('id')
    .single();

  if (profileError || !profile) {
    throw new Error(`Failed to create profile: ${profileError?.message ?? 'unknown error'}`);
  }

  for (let i = 0; i < normalized.accepted.length; i += READING_CHUNK) {
    const chunk = normalized.accepted.slice(i, i + READING_CHUNK).map((r) => toRow(profile.id, r));
    const { error } = await db.from('weather_readings').insert(chunk);
    if (error) {
      await db.from('weather_profiles').update({ status: 'failed' }).eq('id', profile.id);
      throw new Error(`Failed to insert readings: ${error.message}`);
    }
  }

  await db.from('weather_profiles').update({ status }).eq('id', profile.id);

  if (importReceipt.data) {
    await db
      .from('data_imports')
      .update({
        profile_id: profile.id,
        status: 'completed',
        accepted_count: normalized.accepted.length,
        rejected_count: normalized.rejected.length,
        warning_count: normalized.warnings,
        completed_at: new Date().toISOString(),
      })
      .eq('id', importReceipt.data.id);
  }

  return {
    duplicate: false,
    profileId: profile.id,
    slug,
    accepted: normalized.accepted.length,
    rejected: normalized.rejected.length,
    warnings: normalized.warnings,
    observedFrom: normalized.observedFrom,
    observedTo: normalized.observedTo,
  };
}
