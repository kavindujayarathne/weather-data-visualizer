import { unwrapDate, unwrapOid, toNumber } from './mongo';
import type { NormalizedReading, NormalizedFile } from './types';

// Plausibility ranges. Out-of-range values are flagged, never dropped.
const RANGES: Record<string, [number, number]> = {
  temperature: [-40, 60],
  humidity: [0, 100],
  pressure: [1000, 200000],
  light_intensity: [0, 100],
  precipitation: [0, 2000],
  solar_irradiance: [0, 2000],
};

function flagRange(flags: string[], key: string, value: number | null) {
  if (value == null) return;
  const range = RANGES[key];
  if (range && (value < range[0] || value > range[1])) {
    flags.push(`${key}_out_of_range`);
  }
}

export function normalizeReading(raw: unknown): NormalizedReading | { rejected: string } {
  if (raw == null || typeof raw !== 'object') {
    return { rejected: 'record is not an object' };
  }
  const r = raw as Record<string, unknown>;

  const observedAt = unwrapDate(r.timestamp);
  if (!observedAt) {
    return { rejected: 'missing or invalid timestamp' };
  }

  const flags: string[] = [];

  let latitude: number | null = null;
  let longitude: number | null = null;
  const coords = r.coordinates;
  if (Array.isArray(coords) && coords.length >= 2) {
    latitude = toNumber(coords[0]);
    longitude = toNumber(coords[1]);
  } else if (coords != null) {
    flags.push('unexpected_coordinates');
  }
  if (latitude == null || longitude == null) flags.push('missing_coordinates');

  const temperature = toNumber(r.temperature);
  const humidity = toNumber(r.humidity);
  const pressure = toNumber(r.pressure);
  const lightIntensity = toNumber(r.percentage_light_intensity ?? r.light_intensity);
  const precipitation = toNumber(r.precipitation);
  const solarIrradiance = toNumber(r.solar_irradiance);

  flagRange(flags, 'temperature', temperature);
  flagRange(flags, 'humidity', humidity);
  flagRange(flags, 'pressure', pressure);
  flagRange(flags, 'light_intensity', lightIntensity);
  flagRange(flags, 'precipitation', precipitation);
  flagRange(flags, 'solar_irradiance', solarIrradiance);

  if (
    temperature == null &&
    humidity == null &&
    pressure == null &&
    lightIntensity == null &&
    precipitation == null &&
    solarIrradiance == null
  ) {
    flags.push('no_measurements');
  }

  const meta = (r.metadata && typeof r.metadata === 'object') ? (r.metadata as Record<string, unknown>) : null;
  const source = meta ? ((meta.soruce ?? meta.source) as string | undefined) ?? null : null;

  return {
    sourceRecordId: unwrapOid(r._id),
    observedAt,
    sourceCreatedAt: unwrapDate(r.createAt ?? r.createdAt),
    latitude,
    longitude,
    temperature,
    humidity,
    pressure,
    lightIntensity,
    precipitation,
    solarIrradiance,
    source,
    metadata: meta,
    qualityFlags: flags,
    rawRecord: raw,
  };
}

export function normalizeFile(records: unknown[]): NormalizedFile {
  const accepted: NormalizedReading[] = [];
  const rejected: NormalizedFile['rejected'] = [];
  let warnings = 0;
  let from: string | null = null;
  let to: string | null = null;

  records.forEach((record, index) => {
    const result = normalizeReading(record);
    if ('rejected' in result) {
      rejected.push({ index, reason: result.rejected, record });
      return;
    }
    if (result.qualityFlags.length > 0) warnings += 1;
    if (result.observedAt) {
      if (!from || result.observedAt < from) from = result.observedAt;
      if (!to || result.observedAt > to) to = result.observedAt;
    }
    accepted.push(result);
  });

  return { accepted, rejected, warnings, observedFrom: from, observedTo: to };
}
