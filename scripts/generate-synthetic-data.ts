import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

// Deterministic synthetic profiles for demonstration locations.
// Each is derived from a supplied template: coordinates are replaced, ids
// regenerated, and measurements shifted by a small documented climate offset.
// Output files keep the original JSON structure and are clearly marked synthetic.

const SOURCE_DIR = join(process.cwd(), 'source-data');
const OUT_DIR = join(process.cwd(), 'test-data');

interface Config {
  slug: string;
  name: string;
  template: string;
  derivedFrom: string;
  lat: number;
  lon: number;
  tempOffset: number;
  humidityOffset: number;
  pressureOffset: number;
  seed: number;
}

const CONFIGS: Config[] = [
  // Hill country: cooler, slightly more humid.
  { slug: 'kandy', name: 'Kandy', template: 'Kalagunaya_v2 (1).json', derivedFrom: 'Kalagunaya Profile 1', lat: 7.2906, lon: 80.6337, tempOffset: -2.5, humidityOffset: 3, pressureOffset: 40, seed: 1001 },
  // Southern coast: warmer, more humid.
  { slug: 'galle', name: 'Galle', template: 'Kalagunaya_v2 (2).json', derivedFrom: 'Kalagunaya Profile 2', lat: 6.0535, lon: 80.221, tempOffset: 2, humidityOffset: 5, pressureOffset: 80, seed: 1002 },
  // Dry northern zone: hotter, drier.
  { slug: 'jaffna', name: 'Jaffna', template: 'Kalagunaya_v2 (5).json', derivedFrom: 'Kalagunaya Profile 4', lat: 9.6615, lon: 80.0255, tempOffset: 3, humidityOffset: -8, pressureOffset: 60, seed: 1003 },
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n: number, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function newOid(seed: string): string {
  return createHash('sha256').update(seed).digest('hex').slice(0, 24);
}

function generate(cfg: Config) {
  const templateText = readFileSync(join(SOURCE_DIR, cfg.template), 'utf8');
  const records = JSON.parse(templateText) as Record<string, unknown>[];
  const rng = mulberry32(cfg.seed);
  const jit = (amp: number) => (rng() * 2 - 1) * amp;

  const out = records.map((rec, i) => {
    const next: Record<string, unknown> = { ...rec };

    if (typeof rec.temperature === 'number') {
      next.temperature = round(clamp(rec.temperature + cfg.tempOffset + jit(0.4), -40, 60));
    }
    if (typeof rec.humidity === 'number') {
      next.humidity = round(clamp(rec.humidity + cfg.humidityOffset + jit(1.5), 0, 100));
    }
    if (typeof rec.pressure === 'number') {
      next.pressure = round(rec.pressure + cfg.pressureOffset + jit(20), 1);
    }

    next.coordinates = [round(cfg.lat + jit(0.0006), 7), round(cfg.lon + jit(0.0006), 7)];
    next._id = { $oid: newOid(`${cfg.slug}-${i}`) };

    const meta = (rec.metadata && typeof rec.metadata === 'object' ? rec.metadata : {}) as Record<string, unknown>;
    next.metadata = { ...meta, synthetic: true, derived_from: cfg.derivedFrom, demo_note: 'Synthetic demo data - not an observed weather record' };

    return next;
  });

  mkdirSync(OUT_DIR, { recursive: true });
  const outPath = join(OUT_DIR, `synthetic-${cfg.slug}.json`);
  writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf8');
  console.log(`  ${cfg.name}: ${out.length} readings -> test-data/synthetic-${cfg.slug}.json`);
}

console.log('Generating 3 synthetic demo profiles...\n');
for (const cfg of CONFIGS) generate(cfg);
console.log('\nDone. Upload these through the portal to demo the upload flow.');
