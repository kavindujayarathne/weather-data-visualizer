import { config } from 'dotenv';
config({ path: '.env.local' });

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createAdminClient } from '../lib/database/admin';
import { ingestProfile } from '../lib/imports/ingest';
import { sha256 } from '../lib/checksum';
import { parseUploadPayload } from '../lib/validation';

const SOURCE_DIR = join(process.cwd(), 'source-data');

const SOURCES = [
  { file: 'Kalagunaya_v2 (1).json', name: 'Kalagunaya Profile 1', slug: 'kalagunaya-profile-1' },
  { file: 'Kalagunaya_v2 (2).json', name: 'Kalagunaya Profile 2', slug: 'kalagunaya-profile-2' },
  { file: 'Kalagunaya_v2 (4).json', name: 'Kalagunaya Profile 3', slug: 'kalagunaya-profile-3' },
  { file: 'Kalagunaya_v2 (5).json', name: 'Kalagunaya Profile 4', slug: 'kalagunaya-profile-4' },
  { file: 'kalagunaya_v2.V3.json', name: 'Kalagunaya Profile 5', slug: 'kalagunaya-profile-5' },
];

async function main() {
  const db = createAdminClient();
  console.log(`Importing ${SOURCES.length} source profiles...\n`);

  for (const src of SOURCES) {
    const text = readFileSync(join(SOURCE_DIR, src.file), 'utf8');
    const parsed = parseUploadPayload(text);
    if (!parsed.ok) {
      console.log(`  SKIP  ${src.file}: ${parsed.error}`);
      continue;
    }

    const result = await ingestProfile(db, {
      name: src.name,
      slug: src.slug,
      records: parsed.records,
      checksum: sha256(text),
      filename: src.file,
      isSynthetic: false,
      status: 'public',
    });

    if (result.duplicate) {
      console.log(`  DUP   ${src.name}: already imported (slug ${result.slug})`);
    } else {
      console.log(
        `  OK    ${src.name}: ${result.accepted} readings ` +
          `(${result.rejected} rejected, ${result.warnings} flagged) ` +
          `${result.observedFrom?.slice(0, 10)} -> ${result.observedTo?.slice(0, 10)}`,
      );
    }
  }

  console.log('\nDone.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
