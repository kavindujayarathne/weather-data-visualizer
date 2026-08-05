import { describe, it, expect } from "vitest";
import { normalizeReading, normalizeFile } from "../lib/normalization";

const good = {
  timestamp: { $date: "2023-07-29T13:03:55.000Z" },
  metadata: { soruce: "app", topic: "weather" },
  percentage_light_intensity: 7,
  pressure: 81279.3,
  coordinates: [6.9493805, 80.7888061],
  createAt: { $date: "2023-08-12T09:16:28.103Z" },
  _id: { $oid: "64d74dec3c96e72069601a1a" },
  temperature: 23.6,
  humidity: 60.2,
};

describe("normalizeReading", () => {
  it("unwraps mongo values and maps the soruce typo", () => {
    const r = normalizeReading(good);
    expect("rejected" in r).toBe(false);
    if ("rejected" in r) return;
    expect(r.observedAt).toBe("2023-07-29T13:03:55.000Z");
    expect(r.sourceRecordId).toBe("64d74dec3c96e72069601a1a");
    expect(r.latitude).toBeCloseTo(6.9493805);
    expect(r.longitude).toBeCloseTo(80.7888061);
    expect(r.lightIntensity).toBe(7);
    expect(r.source).toBe("app");
    expect(r.qualityFlags).toEqual([]);
  });

  it("rejects a record with no valid timestamp", () => {
    const r = normalizeReading({ ...good, timestamp: undefined });
    expect("rejected" in r).toBe(true);
  });

  it("flags out-of-range values instead of dropping them", () => {
    const r = normalizeReading({ ...good, humidity: 250 });
    if ("rejected" in r) throw new Error("should not reject");
    expect(r.humidity).toBe(250);
    expect(r.qualityFlags).toContain("humidity_out_of_range");
  });

  it("flags missing coordinates", () => {
    const r = normalizeReading({ ...good, coordinates: undefined });
    if ("rejected" in r) throw new Error("should not reject");
    expect(r.qualityFlags).toContain("missing_coordinates");
  });
});

describe("normalizeFile", () => {
  it("computes observed range and counts", () => {
    const out = normalizeFile([
      good,
      { ...good, timestamp: { $date: "2023-07-30T00:00:00.000Z" } },
      { bad: true },
    ]);
    expect(out.accepted.length).toBe(2);
    expect(out.rejected.length).toBe(1);
    expect(out.observedFrom).toBe("2023-07-29T13:03:55.000Z");
    expect(out.observedTo).toBe("2023-07-30T00:00:00.000Z");
  });
});
