import { createPublicClient } from './public';
import type { DatasetOverview, PublicProfile, Metric } from '../types';

export interface ProfileDetail {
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
  summary: Record<Metric, { min: number | null; avg: number | null; max: number | null; count: number }>;
}

export interface SeriesPoint {
  bucket: string;
  avg: number | null;
  min: number | null;
  max: number | null;
}

export interface ProfileSeries {
  metric: Metric;
  bucket: string;
  points: SeriesPoint[];
}

export async function getOverview(): Promise<DatasetOverview | null> {
  const db = createPublicClient();
  const { data, error } = await db.rpc('get_public_overview');
  if (error) throw new Error(error.message);
  return data as DatasetOverview | null;
}

export async function getProfiles(): Promise<PublicProfile[]> {
  const db = createPublicClient();
  const { data, error } = await db.rpc('get_public_profiles');
  if (error) throw new Error(error.message);
  return (data as PublicProfile[]) ?? [];
}

export async function getProfileDetail(slug: string): Promise<ProfileDetail | null> {
  const db = createPublicClient();
  const { data, error } = await db.rpc('get_profile_detail', { p_slug: slug });
  if (error) throw new Error(error.message);
  return data as ProfileDetail | null;
}

export async function getProfileSeries(
  slug: string,
  metric: Metric,
  from?: string,
  to?: string,
): Promise<ProfileSeries | null> {
  const db = createPublicClient();
  const { data, error } = await db.rpc('get_profile_series', {
    p_slug: slug,
    p_metric: metric,
    p_from: from ?? null,
    p_to: to ?? null,
  });
  if (error) throw new Error(error.message);
  return data as ProfileSeries | null;
}
