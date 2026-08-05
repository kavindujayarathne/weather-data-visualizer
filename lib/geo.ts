interface Point {
  latitude: number | null;
  longitude: number | null;
}

// Representative marker = centroid of the densest coordinate cluster.
// Ignores GPS jitter and stray distant anomalies that would skew a plain average.
export function dominantCoordinate(points: Point[], precision = 3): { latitude: number; longitude: number } | null {
  const buckets = new Map<string, { lat: number; lon: number; count: number }>();

  for (const p of points) {
    if (p.latitude == null || p.longitude == null) continue;
    const key = `${p.latitude.toFixed(precision)},${p.longitude.toFixed(precision)}`;
    const b = buckets.get(key);
    if (b) {
      b.lat += p.latitude;
      b.lon += p.longitude;
      b.count += 1;
    } else {
      buckets.set(key, { lat: p.latitude, lon: p.longitude, count: 1 });
    }
  }

  let best: { lat: number; lon: number; count: number } | null = null;
  for (const b of buckets.values()) {
    if (!best || b.count > best.count) best = b;
  }

  if (!best) return null;
  return { latitude: best.lat / best.count, longitude: best.lon / best.count };
}
