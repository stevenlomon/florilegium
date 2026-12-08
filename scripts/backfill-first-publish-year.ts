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

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const BATCH_DELAY_MS = 150;

async function fetchFirstPublishYear(title: string, author: string): Promise<number | null> {
  const params = new URLSearchParams({
    q: `${title} ${author}`,
    fields: 'first_publish_year',
    limit: '1',
  });
  const url = `https://openlibrary.org/search.json?${params.toString()}`;

  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Florilegium/1.0 (backfill-script)',
    },
  });

  if (!res.ok) return null;

  const data = await res.json();
  const docs = data.docs || [];

  if (docs.length > 0 && typeof docs[0].first_publish_year === 'number') {
    return docs[0].first_publish_year;
  }

  return null;
}

async function main() {
  const { rows } = await pool.query(
    'SELECT id, title, author, external_id FROM "Book" WHERE first_publish_year IS NULL AND external_id IS NOT NULL ORDER BY id'
  );

  console.log(`Found ${rows.length} books without first_publish_year.\n`);

  if (rows.length === 0) {
    console.log('Nothing to backfill!');
    await pool.end();
    return;
  }

  const dryRun = process.argv.includes('--dry-run');
  const updates: { id: number; title: string; year: number }[] = [];
  const noData: { id: number; title: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const progress = `[${i + 1}/${rows.length}]`;

    try {
      const year = await fetchFirstPublishYear(row.title, row.author);

      if (year) {
        updates.push({ id: row.id, title: row.title, year });
        console.log(`  ${progress} "${row.title}" → ${year}`);
      } else {
        noData.push({ id: row.id, title: row.title });
        console.log(`  ${progress} "${row.title}" → no year found`);
      }
    } catch (err) {
      noData.push({ id: row.id, title: row.title });
      console.log(`  ${progress} "${row.title}" → error: ${err}`);
    }

    if (i < rows.length - 1) {
      await new Promise(r => setTimeout(r, BATCH_DELAY_MS));
    }
  }

  console.log(`\nResults: ${updates.length} years found, ${noData.length} without data.`);

  if (dryRun) {
    console.log('\n(Dry run — no changes applied.)');
    await pool.end();
    return;
  }

  if (updates.length > 0) {
    console.log(`\nApplying ${updates.length} updates...`);

    for (const u of updates) {
      await pool.query('UPDATE "Book" SET first_publish_year = $1 WHERE id = $2', [u.year, u.id]);
    }

    console.log('Done!');
  }

  await pool.end();
}

main().catch(err => {
  console.error('Backfill failed:', err);
  pool.end();
  process.exit(1);
});
