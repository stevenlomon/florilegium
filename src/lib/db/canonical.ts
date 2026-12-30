import { pool } from '@/lib/db';
import type { CanonicalWork, CanonicalWorkMember } from '@/lib/types';

const CANONICAL_COLUMNS = `
  id, display_title, display_author, original_year, anchor_ol_work_id, created_at, updated_at
`;

export async function createCanonicalWork(input: {
  display_title?: string | null;
  display_author?: string | null;
  original_year?: number | null;
  anchor_ol_work_id: string;
}): Promise<CanonicalWork> {
  const id = crypto.randomUUID();
  const res = await pool.query({
    text: `
      INSERT INTO "Canonical_Work" (
        id, display_title, display_author, original_year, anchor_ol_work_id
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING ${CANONICAL_COLUMNS}
    `,
    values: [
      id,
      input.display_title ?? null,
      input.display_author ?? null,
      input.original_year ?? null,
      input.anchor_ol_work_id,
    ],
  });

  return res.rows[0] as CanonicalWork;
}

export async function getCanonicalWork(id: string): Promise<CanonicalWork | null> {
  const res = await pool.query({
    text: `
      SELECT ${CANONICAL_COLUMNS}
      FROM "Canonical_Work"
      WHERE id = $1
    `,
    values: [id],
  });

  return (res.rows[0] as CanonicalWork | undefined) ?? null;
}

export async function findCanonicalByMemberOlWorkId(olWorkId: string): Promise<CanonicalWork | null> {
  const res = await pool.query({
    text: `
      SELECT
        cw.id, cw.display_title, cw.display_author, cw.original_year,
        cw.anchor_ol_work_id, cw.created_at, cw.updated_at
      FROM "Canonical_Work_Member" m
      JOIN "Canonical_Work" cw ON cw.id = m.canonical_work_id
      WHERE m.ol_work_id = $1
    `,
    values: [olWorkId],
  });

  return (res.rows[0] as CanonicalWork | undefined) ?? null;
}

export async function findCanonicalsByMemberOlWorkIds(
  olWorkIds: string[]
): Promise<Map<string, CanonicalWork>> {
  const found = new Map<string, CanonicalWork>();
  if (olWorkIds.length === 0) return found;

  const res = await pool.query({
    text: `
      SELECT
        m.ol_work_id,
        cw.id, cw.display_title, cw.display_author, cw.original_year,
        cw.anchor_ol_work_id, cw.created_at, cw.updated_at
      FROM "Canonical_Work_Member" m
      JOIN "Canonical_Work" cw ON cw.id = m.canonical_work_id
      WHERE m.ol_work_id = ANY($1::text[])
    `,
    values: [olWorkIds],
  });

  for (const row of res.rows as Array<CanonicalWork & { ol_work_id: string }>) {
    found.set(row.ol_work_id, {
      id: row.id,
      display_title: row.display_title,
      display_author: row.display_author,
      original_year: row.original_year,
      anchor_ol_work_id: row.anchor_ol_work_id,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  }

  return found;
}

export async function attachMember(params: {
  canonicalWorkId: string;
  olWorkId: string;
  isAnchor?: boolean;
  editionCount?: number | null;
}): Promise<CanonicalWorkMember> {
  const res = await pool.query({
    text: `
      INSERT INTO "Canonical_Work_Member" (
        canonical_work_id, ol_work_id, is_anchor, edition_count
      )
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (ol_work_id) DO UPDATE SET
        is_anchor = CASE
          WHEN "Canonical_Work_Member".canonical_work_id = EXCLUDED.canonical_work_id
            THEN EXCLUDED.is_anchor
          ELSE "Canonical_Work_Member".is_anchor
        END,
        edition_count = COALESCE(EXCLUDED.edition_count, "Canonical_Work_Member".edition_count)
      RETURNING canonical_work_id, ol_work_id, is_anchor, edition_count
    `,
    values: [
      params.canonicalWorkId,
      params.olWorkId,
      params.isAnchor ?? false,
      params.editionCount ?? null,
    ],
  });

  return res.rows[0] as CanonicalWorkMember;
}

export async function listMembers(canonicalWorkId: string): Promise<CanonicalWorkMember[]> {
  const res = await pool.query({
    text: `
      SELECT canonical_work_id, ol_work_id, is_anchor, edition_count
      FROM "Canonical_Work_Member"
      WHERE canonical_work_id = $1
      ORDER BY is_anchor DESC, ol_work_id ASC
    `,
    values: [canonicalWorkId],
  });

  return res.rows as CanonicalWorkMember[];
}

export async function setCanonicalAnchor(params: {
  canonicalWorkId: string;
  anchorOlWorkId: string;
}): Promise<void> {
  await pool.query({
    text: `
      UPDATE "Canonical_Work"
      SET anchor_ol_work_id = $2, updated_at = NOW()
      WHERE id = $1
    `,
    values: [params.canonicalWorkId, params.anchorOlWorkId],
  });

  await pool.query({
    text: `
      UPDATE "Canonical_Work_Member"
      SET is_anchor = (ol_work_id = $2)
      WHERE canonical_work_id = $1
    `,
    values: [params.canonicalWorkId, params.anchorOlWorkId],
  });
}

export async function absorbCanonicalWork(survivorId: string, absorbedId: string): Promise<void> {
  if (survivorId === absorbedId) return;

  await pool.query({
    text: `
      UPDATE "Canonical_Work_Member"
      SET canonical_work_id = $1, is_anchor = FALSE
      WHERE canonical_work_id = $2
    `,
    values: [survivorId, absorbedId],
  });

  await pool.query({
    text: `
      UPDATE "Bookshelf_Item"
      SET canonical_work_id = $1
      WHERE canonical_work_id = $2
    `,
    values: [survivorId, absorbedId],
  });

  await pool.query({
    text: `DELETE FROM "Canonical_Work" WHERE id = $1`,
    values: [absorbedId],
  });
}

export async function updateCanonicalLabels(
  id: string,
  fields: {
    display_title?: string | null;
    display_author?: string | null;
    original_year?: number | null;
  }
): Promise<void> {
  await pool.query({
    text: `
      UPDATE "Canonical_Work"
      SET
        display_title = COALESCE($2, display_title),
        display_author = COALESCE($3, display_author),
        original_year = COALESCE($4, original_year),
        updated_at = NOW()
      WHERE id = $1
    `,
    values: [
      id,
      fields.display_title ?? null,
      fields.display_author ?? null,
      fields.original_year ?? null,
    ],
  });
}
