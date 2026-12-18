// Upsert curated Canonical_Work rows as confirmed and attach their OL work members.
// Bypasses the confidence gate. Safe to re-run: looks up existing canonicals by member id.
//
//   npx tsx scripts/seed-canonical-classics.ts

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { Pool } from 'pg';
import { CLASSIC_SEEDS, type CanonicalSeed } from '../src/lib/canonical/seed-classics';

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

async function findCanonicalIdsForMembers(olWorkIds: string[]): Promise<string[]> {
  const res = await pool.query(
    `
      SELECT DISTINCT canonical_work_id
      FROM "Canonical_Work_Member"
      WHERE ol_work_id = ANY($1::text[])
    `,
    [olWorkIds]
  );
  return res.rows.map((row: { canonical_work_id: string }) => row.canonical_work_id);
}

async function upsertSeed(seed: CanonicalSeed): Promise<void> {
  const members = [...new Set(seed.member_ol_work_ids)];
  if (!members.includes(seed.anchor_ol_work_id)) {
    throw new Error(`${seed.slug}: anchor ${seed.anchor_ol_work_id} is not in member_ol_work_ids`);
  }

  const existingIds = await findCanonicalIdsForMembers(members);
  if (existingIds.length > 1) {
    throw new Error(
      `${seed.slug}: members already belong to multiple canonicals (${existingIds.join(', ')}). Resolve by hand before re-running.`
    );
  }

  let canonicalId = existingIds[0];

  if (!canonicalId) {
    canonicalId = crypto.randomUUID();
    await pool.query(
      `
        INSERT INTO "Canonical_Work" (
          id, display_title, display_author, original_year, status
        )
        VALUES ($1, $2, $3, $4, 'confirmed')
      `,
      [canonicalId, seed.display_title, seed.display_author, seed.original_year]
    );
    console.log(`created  ${seed.slug} → ${canonicalId}`);
  } else {
    await pool.query(
      `
        UPDATE "Canonical_Work"
        SET
          display_title = $2,
          display_author = $3,
          original_year = $4,
          status = 'confirmed',
          updated_at = NOW()
        WHERE id = $1
      `,
      [canonicalId, seed.display_title, seed.display_author, seed.original_year]
    );
    console.log(`updated  ${seed.slug} → ${canonicalId}`);
  }

  for (const olWorkId of members) {
    const existing = await pool.query(
      `SELECT canonical_work_id FROM "Canonical_Work_Member" WHERE ol_work_id = $1`,
      [olWorkId]
    );
    const owner = existing.rows[0]?.canonical_work_id as string | undefined;
    if (owner && owner !== canonicalId) {
      throw new Error(
        `${seed.slug}: ${olWorkId} already belongs to ${owner}, not ${canonicalId}`
      );
    }

    await pool.query(
      `
        INSERT INTO "Canonical_Work_Member" (canonical_work_id, ol_work_id, is_anchor)
        VALUES ($1, $2, $3)
        ON CONFLICT (ol_work_id) DO UPDATE SET
          is_anchor = EXCLUDED.is_anchor
        WHERE "Canonical_Work_Member".canonical_work_id = EXCLUDED.canonical_work_id
      `,
      [canonicalId, olWorkId, olWorkId === seed.anchor_ol_work_id]
    );
  }

  // Keep exactly one anchor even if an earlier run marked a different member
  await pool.query(
    `
      UPDATE "Canonical_Work_Member"
      SET is_anchor = (ol_work_id = $2)
      WHERE canonical_work_id = $1
    `,
    [canonicalId, seed.anchor_ol_work_id]
  );
}

async function main() {
  console.log(`Seeding ${CLASSIC_SEEDS.length} confirmed classics...`);
  for (const seed of CLASSIC_SEEDS) {
    await upsertSeed(seed);
  }
  console.log('Done.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
