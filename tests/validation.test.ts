import { describe, it, expect } from "vitest";
import { parseUploadPayload, detectSynthetic } from "../lib/validation";

describe("parseUploadPayload", () => {
  it("accepts a non-empty array", () => {
    const r = parseUploadPayload(JSON.stringify([{ a: 1 }]));
    expect(r.ok).toBe(true);
  });

  it("rejects invalid JSON", () => {
    const r = parseUploadPayload("{not json");
    expect(r.ok).toBe(false);
  });

  it("rejects a non-array root", () => {
    const r = parseUploadPayload(JSON.stringify({ a: 1 }));
    expect(r.ok).toBe(false);
  });

  it("rejects an empty array", () => {
    const r = parseUploadPayload("[]");
    expect(r.ok).toBe(false);
  });
});

describe("detectSynthetic", () => {
  it("detects the synthetic marker in metadata", () => {
    const r = detectSynthetic([{ metadata: { synthetic: true, derived_from: "Profile 1" } }]);
    expect(r.isSynthetic).toBe(true);
    expect(r.derivedFrom).toBe("Profile 1");
  });

  it("returns false for ordinary records", () => {
    const r = detectSynthetic([{ metadata: { source: "app" } }]);
    expect(r.isSynthetic).toBe(false);
  });
});
