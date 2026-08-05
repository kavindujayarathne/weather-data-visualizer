import { describe, it, expect } from "vitest";
import { dominantCoordinate } from "../lib/geo";

describe("dominantCoordinate", () => {
  it("returns the centroid of the densest cluster and ignores outliers", () => {
    const points = [
      { latitude: 6.9012, longitude: 79.861 },
      { latitude: 6.9013, longitude: 79.8611 },
      { latitude: 6.9011, longitude: 79.8609 },
      { latitude: 0, longitude: 0 }, // stray anomaly
    ];
    const marker = dominantCoordinate(points);
    expect(marker).not.toBeNull();
    expect(marker!.latitude).toBeCloseTo(6.9012, 2);
    expect(marker!.longitude).toBeCloseTo(79.861, 2);
  });

  it("returns null when there are no valid coordinates", () => {
    expect(dominantCoordinate([{ latitude: null, longitude: null }])).toBeNull();
  });
});
