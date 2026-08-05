import { z } from 'zod';

export const UPLOAD_LIMITS = {
  maxRecords: 20000,
  maxBytes: 15 * 1024 * 1024,
} as const;

const mongoDate = z.union([z.string(), z.object({ $date: z.any() })]);

export const rawReadingSchema = z
  .object({
    timestamp: mongoDate,
    coordinates: z.array(z.number()).min(2).optional(),
    temperature: z.number().optional(),
    humidity: z.number().optional(),
    pressure: z.number().optional(),
    percentage_light_intensity: z.number().optional(),
    precipitation: z.number().optional(),
    solar_irradiance: z.number().optional(),
    metadata: z.record(z.string(), z.any()).optional(),
  })
  .passthrough();

export type ParseResult =
  | { ok: true; records: unknown[] }
  | { ok: false; error: string };

export function parseUploadPayload(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }
  if (!Array.isArray(data)) {
    return { ok: false, error: 'Root JSON value must be an array of readings.' };
  }
  if (data.length === 0) {
    return { ok: false, error: 'File contains no readings.' };
  }
  if (data.length > UPLOAD_LIMITS.maxRecords) {
    return { ok: false, error: `File exceeds the ${UPLOAD_LIMITS.maxRecords}-record limit.` };
  }
  return { ok: true, records: data };
}

export function detectSynthetic(records: unknown[]): { isSynthetic: boolean; derivedFrom: string | null } {
  for (const rec of records) {
    if (rec && typeof rec === 'object') {
      const meta = (rec as Record<string, unknown>).metadata;
      if (meta && typeof meta === 'object') {
        const m = meta as Record<string, unknown>;
        if (m.synthetic === true || m.synthetic === 'true') {
          return {
            isSynthetic: true,
            derivedFrom: typeof m.derived_from === 'string' ? m.derived_from : null,
          };
        }
      }
    }
  }
  return { isSynthetic: false, derivedFrom: null };
}
