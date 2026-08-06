export const METRICS = [
  'temperature',
  'humidity',
  'pressure',
  'light_intensity',
  'precipitation',
  'solar_irradiance',
] as const;

export type Metric = (typeof METRICS)[number];

export interface NormalizedReading {
  sourceRecordId: string | null;
  observedAt: string | null;
  sourceCreatedAt: string | null;
  latitude: number | null;
  longitude: number | null;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  lightIntensity: number | null;
  precipitation: number | null;
  solarIrradiance: number | null;
  source: string | null;
  metadata: unknown;
  qualityFlags: string[];
  rawRecord: unknown;
}

export interface NormalizedFile {
  accepted: NormalizedReading[];
  rejected: { index: number; reason: string; record: unknown }[];
  warnings: number;
  observedFrom: string | null;
  observedTo: string | null;
}

export interface ProfileSummaryStat {
  min: number | null;
  avg: number | null;
  max: number | null;
  count: number;
}

export interface PublicProfile {
  slug: string;
  name: string;
  location_label: string | null;
  location_label_si: string | null;
  latitude: number | null;
  longitude: number | null;
  is_synthetic: boolean;
  reading_count: number;
  observed_from: string | null;
  observed_to: string | null;
  avg_temperature: number | null;
  avg_humidity: number | null;
  avg_pressure: number | null;
  avg_light: number | null;
}

export interface DatasetOverview {
  profile_count: number;
  real_count: number;
  synthetic_count: number;
  reading_count: number;
  observed_from: string | null;
  observed_to: string | null;
}
