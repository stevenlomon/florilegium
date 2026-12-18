// This file... I see this as dirty data cleaning. I am okay not fully understanding everything 
// that happens here as long as I take full responsibility on refining and polishing on the final
// result that makes its way to the end user's eyes!

import { pool } from '@/lib/db';
import type { CanonicalWork, CanonicalWorkMember, CanonicalWorkStatus } from '@/lib/types';

export type CreateCanonicalWorkInput = {
  display_title?: string | null;
  display_author?: string | null;
  original_year?: number | null;
  wikidata_qid?: string | null;
  status?: CanonicalWorkStatus;
};

export async function createCanonicalWork(input: CreateCanonicalWorkInput = {}): Promise<CanonicalWork> {
  const id = crypto.randomUUID();
  const status = input.status ?? 'provisional';

  const res = await pool.query({
    text: `
      INSERT INTO "Canonical_Work" (
        id, display_title, display_author, original_year, wikidata_qid, status
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING
        id, display_title, display_author, original_year, wikidata_qid,
        status, created_at, updated_at
    `,
    values: [
      id,
      input.display_title ?? null,
      input.display_author ?? null,
      input.original_year ?? null,
      input.wikidata_qid ?? null,
      status,
    ],
  });

  return res.rows[0] as CanonicalWork;
}

export async function getCanonicalWork(id: string): Promise<CanonicalWork | null> {
  const res = await pool.query({
    text: `
      SELECT
        id, display_title, display_author, original_year, wikidata_qid,
        status, created_at, updated_at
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
        cw.wikidata_qid, cw.status, cw.created_at, cw.updated_at
      FROM "Canonical_Work_Member" m
      JOIN "Canonical_Work" cw ON cw.id = m.canonical_work_id
      WHERE m.ol_work_id = $1
    `,
    values: [olWorkId],
  });

  return (res.rows[0] as CanonicalWork | undefined) ?? null;
}

export async function attachMember(params: { canonicalWorkId: string, olWorkId: string, isAnchor?: boolean }): Promise<CanonicalWorkMember> {
  // ol_work_id is globally unique: one OL work belongs to at most one canonical.
  // On conflict, return the existing membership (do not silently move it).
  const res = await pool.query({
    text: `
      INSERT INTO "Canonical_Work_Member" (
        canonical_work_id, ol_work_id, is_anchor
      )
      VALUES ($1, $2, $3)
      ON CONFLICT (ol_work_id) DO UPDATE SET
        is_anchor = CASE
          WHEN "Canonical_Work_Member".canonical_work_id = EXCLUDED.canonical_work_id
            THEN EXCLUDED.is_anchor
          ELSE "Canonical_Work_Member".is_anchor
        END
      RETURNING canonical_work_id, ol_work_id, is_anchor
    `,
    values: [
      params.canonicalWorkId,
      params.olWorkId,
      params.isAnchor ?? false,
    ],
  });

  return res.rows[0] as CanonicalWorkMember;
}

export async function listMembers(canonicalWorkId: string): Promise<CanonicalWorkMember[]> {
  const res = await pool.query({
    text: `
      SELECT canonical_work_id, ol_work_id, is_anchor
      FROM "Canonical_Work_Member"
      WHERE canonical_work_id = $1
      ORDER BY is_anchor DESC, ol_work_id ASC
    `,
    values: [canonicalWorkId],
  });

  return res.rows as CanonicalWorkMember[];
}

export async function updateCanonicalEditorial(
  id: string,
  fields: {
    display_title?: string | null;
    display_author?: string | null;
    original_year?: number | null;
    wikidata_qid?: string | null;
    status?: CanonicalWorkStatus;
  }
): Promise<CanonicalWork | null> {
  const res = await pool.query({
    text: `
      UPDATE "Canonical_Work"
      SET
        display_title = COALESCE($2, display_title),
        display_author = COALESCE($3, display_author),
        original_year = COALESCE($4, original_year),
        wikidata_qid = COALESCE($5, wikidata_qid),
        status = COALESCE($6, status),
        updated_at = NOW()
      WHERE id = $1
      RETURNING
        id, display_title, display_author, original_year, wikidata_qid,
        status, created_at, updated_at
    `,
    values: [
      id,
      fields.display_title ?? null,
      fields.display_author ?? null,
      fields.original_year ?? null,
      fields.wikidata_qid ?? null,
      fields.status ?? null,
    ],
  });

  // COALESCE($2, display_title) cannot clear a field to null when we pass null —
  // callers that need an explicit overwrite should use a dedicated path later.
  return (res.rows[0] as CanonicalWork | undefined) ?? null;
}
