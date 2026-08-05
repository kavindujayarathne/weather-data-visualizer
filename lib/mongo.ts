// Helpers for reading MongoDB extended-JSON export values without rewriting them.

export function unwrapDate(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') {
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.$date === 'string') return unwrapDate(obj.$date);
    if (obj.$date && typeof obj.$date === 'object') {
      const inner = obj.$date as Record<string, unknown>;
      if (typeof inner.$numberLong === 'string') {
        const ms = Number(inner.$numberLong);
        return isNaN(ms) ? null : new Date(ms).toISOString();
      }
    }
  }
  return null;
}

export function unwrapOid(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.$oid === 'string') return obj.$oid;
  }
  return null;
}

export function toNumber(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value === 'number') return isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return isFinite(n) ? n : null;
  }
  return null;
}
