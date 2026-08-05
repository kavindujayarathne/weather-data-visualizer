import { config } from 'dotenv';
config({ path: '.env.local' });

import { createAdminClient } from '../lib/database/admin';

// Profiles 6 and 7 came in through the portal, which slugifies the typed name
// ("Galle" -> galle). The import script uses kalagunaya-profile-N. Align them.
const RENAMES: { from: string; to: string }[] = [
  { from: 'galle', to: 'kalagunaya-profile-6' },
  { from: 'kandy', to: 'kalagunaya-profile-7' },
];

async function main() {
  const db = createAdminClient();

  for (const { from, to } of RENAMES) {
    const { data: existing } = await db
      .from('weather_profiles')
      .select('id, slug, name')
      .eq('slug', from)
      .maybeSingle();

    if (!existing) {
      console.log(`skip  ${from} (not found)`);
      continue;
    }

    const { error } = await db
      .from('weather_profiles')
      .update({ slug: to })
      .eq('id', existing.id);

    if (error) {
      console.error(`fail  ${from} -> ${to}: ${error.message}`);
      process.exitCode = 1;
      continue;
    }
    console.log(`ok    ${from} -> ${to}  (${existing.name})`);
  }

  const { data: all } = await db
    .from('weather_profiles')
    .select('slug, name')
    .order('name');
  console.log('\nslugs now:');
  (all ?? []).forEach((p) => console.log(`  ${p.slug.padEnd(24)} ${p.name}`));
}

main();
