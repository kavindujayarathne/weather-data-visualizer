import type { Metric, PublicProfile } from './types';

export interface MetricMeta {
  key: Metric;
  tab: string;
  name: string;
  unit: string;
  dec: number;
  color: string;
  band: boolean;
  avgField: keyof PublicProfile | null;
  toDisplay: (v: number) => number;
  // Hard axis bounds where the metric has them, e.g. a percentage.
  axisMin?: number;
  axisMax?: number;
}

const identity = (v: number) => v;
const paToHpa = (v: number) => v / 100;

export const METRIC_META: Record<Metric, MetricMeta> = {
  temperature: { key: 'temperature', tab: 'Temp', name: 'Temperature', unit: '°C', dec: 1, color: 'var(--series-te)', band: true, avgField: 'avg_temperature', toDisplay: identity },
  humidity: { key: 'humidity', tab: 'Humidity', name: 'Humidity', unit: '%', dec: 0, color: 'var(--series-h)', band: true, avgField: 'avg_humidity', toDisplay: identity, axisMin: 0, axisMax: 100 },
  pressure: { key: 'pressure', tab: 'Pressure', name: 'Pressure', unit: 'hPa', dec: 0, color: 'var(--series-p)', band: true, avgField: 'avg_pressure', toDisplay: paToHpa },
  light_intensity: { key: 'light_intensity', tab: 'Light', name: 'Light', unit: '%', dec: 0, color: 'var(--series-l)', band: true, avgField: 'avg_light', toDisplay: identity, axisMin: 0, axisMax: 100 },
  precipitation: { key: 'precipitation', tab: 'Rain', name: 'Precipitation', unit: 'mm', dec: 0, color: 'var(--series-h)', band: false, avgField: null, toDisplay: identity },
  solar_irradiance: { key: 'solar_irradiance', tab: 'Solar', name: 'Solar', unit: 'W/m²', dec: 0, color: 'var(--series-l)', band: false, avgField: null, toDisplay: identity },
};

export const PRIMARY_METRICS: Metric[] = ['temperature', 'humidity', 'pressure', 'light_intensity'];
