// Attach existing Bookshelf_Item rows to Canonical Works.
// Dry-run by default. Pass --apply to write canonical_work_id.
// If two shelf rows for the same user collapse to one canon, the script reports them and exits without deleting.
//
//   npx tsx scripts/backfill-canonical-bookshelf.ts
//   npx tsx scripts/backfill-canonical-bookshelf.ts --apply

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { Pool } from 'pg';

const envPath = resolve(__dirname, '..', '.env.local');
const envContent = readFileSync(envPath, 'utf-8');
for (const line of envContent.split('\n')) {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match && !process.env[match[1]]) {
    process.env[match[1]] = (match[2] || '').replace(/^["']|["']$/g, '');
  }
}

const apply = process.argv.includes('--apply');

async function main() {
  const { ensureCanonicalForIdentifier } = await import('../src/lib/canonical/cluster');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  const rows = await pool.query(`
    SELECT bi.id, bi.user_id, bi.canonical_work_id, b.external_id, b.title
    FROM "Bookshelf_Item" bi
    JOIN "Book" b ON bi.book_id = b.id
    ORDER BY bi.user_id, bi.added_at
  `);

  const collisions = new Map<string, string[]>();
  const pending: Array<{ id: string; canonicalId: string; title: string }> = [];
  let skipped = 0;

  for (const row of rows.rows as Array<{
    id: string;
    user_id: string;
    canonical_work_id: string | null;
    external_id: string | null;
    title: string;
  }>) {
    if (!row.external_id) {
      skipped += 1;
      console.log(`skip     ${row.id} (${row.title}) — no external_id`);
      continue;
    }

    let canonical = null;
    try {
      canonical = await ensureCanonicalForIdentifier(row.external_id);
    } catch (error) {
      skipped += 1;
      console.log(`skip     ${row.id} (${row.title}) — lookup failed for ${row.external_id}:`, error);
      continue;
    }
    if (!canonical) {
      skipped += 1;
      console.log(`skip     ${row.id} (${row.title}) — could not resolve ${row.external_id}`);
      continue;
    }

    const collisionKey = `${row.user_id}:${canonical.id}`;
    const seen = collisions.get(collisionKey) ?? [];
    seen.push(`${row.id} ${row.title} [${row.external_id}]`);
    collisions.set(collisionKey, seen);
    pending.push({ id: row.id, canonicalId: canonical.id, title: row.title });

    console.log(`would    ${row.id} → ${canonical.id} (${canonical.display_title ?? row.title})`);
  }

  const duplicateGroups = [...collisions.entries()].filter(([, items]) => items.length > 1);
  if (duplicateGroups.length > 0) {
    console.error('\nDuplicate shelf rows that collapse to one Canonical Work:');
    for (const [key, items] of duplicateGroups) {
      console.error(`  ${key}`);
      for (const item of items) console.error(`    - ${item}`);
    }
    console.error('No shelf rows were linked or deleted. Resolve these by hand before treating the shelf as one-row-per-book.');
    await pool.end();
    process.exitCode = 1;
    return;
  }

  if (apply) {
    for (const row of pending) {
      await pool.query(
        `
          UPDATE "Bookshelf_Item"
          SET canonical_work_id = COALESCE(canonical_work_id, $1)
          WHERE id = $2
        `,
        [row.canonicalId, row.id]
      );
    }
  }

  console.log(`\n${apply ? 'Updated' : 'Would update'} ${pending.length} shelf rows. Skipped ${skipped}.`);
  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
