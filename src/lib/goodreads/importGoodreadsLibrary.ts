
// And the same reasoning I have around data cleaning, top of resolveGoodreadsBook.ts, I think also mostly 
// applies to data plumbing. The only important thing is that I use my bodily discernment for the design decisions 
// (this happens in Grok Build) and take full responsibility for the code, even if I'm not the one who writes it.

// This one also caused a stir in me cuz it's not a pure utility file. It would be quite reductive to call it
// that. But it's also not a pure DAL file like the ones living in /lib/db/, like bookshelf.ts, tracks.ts etc
// What I landed on is calling it an orchestration file haha. And there are a few other files in the codebase
// that would match this same qualification! The closest matches are /lib/canonical/cluster.ts, 
// /lib/canonical/editions.ts and /lib/canonical/collapse-search.ts. Some of our route handlers would qualify as well

// Here is this file, summarized by Grok:
// This file takes a parsed Goodreads CSV and writes the matched books onto one user's shelf.
// Each row is resolved to an Open Library work, then the Book row is upserted. If that Canonical
// Work is already on the shelf, the existing item is left untouched. Otherwise a Bookshelf_Item
// is created with the mapped status, rating, review, and Date Added. Custom shelves become tags.
// A Date Read creates a finished Reading_Journey. Covers come from Open Library, not Goodreads.
// The summary reports exact imports, closest-edition fallbacks, books already on the shelf,
// unmatched titles, and failed rows. Progress is reported after each row, and a cancel signal
// stops the remaining rows. Books already written stay on the shelf.

import { pool } from '@/lib/db';
import { formatAuthors } from '@/lib/formatAuthor';
import { ensureCanonicalForIdentifier } from '@/lib/canonical/cluster';
import { listMembers } from '@/lib/db/canonical';
import type { Book } from '@/lib/types';
import { parseGoodreadsCsv, type ParsedGoodreadsRow } from './parseGoodreadsCsv';
import { getBookById } from '@/lib/api';
import { resolveGoodreadsMatch } from './resolveGoodreadsBook';
import { GOODREADS_IMPORT_BOOK_LIMIT } from '@/lib/constants';

export type GoodreadsImportIssue = {
  title: string;
  author: string;
  reason: string;
};

export type GoodreadsFallbackImport = {
  title: string;
  author: string;
  matchedTitle: string;
  reason: string;
};

export type GoodreadsImportSummary = {
  imported: number;
  fallbackImported: number;
  alreadyOnShelf: number;
  fallback: GoodreadsFallbackImport[];
  unmatched: GoodreadsImportIssue[];
  failed: GoodreadsImportIssue[];
};

export type GoodreadsImportProgress = {
  current: number;
  total: number;
  title: string;
};

async function upsertBook(book: Book): Promise<number> {
  const isEdition = book.id.toUpperCase().endsWith('M');
  const pageCount = book.page_count_exact || book.page_count_estimate;
  const pageCountExact = isEdition ? pageCount : null;
  const pageCountEstimate = !isEdition && pageCount
    ? Math.max(50, Math.round(pageCount / 50) * 50)
    : null;

  const res = await pool.query(
    `
      INSERT INTO "Book"(title, author, external_provider, external_id, page_count_estimate, page_count_exact, cover_image_url, first_publish_year)
      VALUES($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (external_id)
      DO UPDATE SET
        page_count_estimate = COALESCE("Book".page_count_estimate, EXCLUDED.page_count_estimate),
        page_count_exact = COALESCE("Book".page_count_exact, EXCLUDED.page_count_exact),
        cover_image_url = COALESCE("Book".cover_image_url, EXCLUDED.cover_image_url),
        first_publish_year = COALESCE("Book".first_publish_year, EXCLUDED.first_publish_year)
      RETURNING id
    `,
    [
      book.title,
      formatAuthors(book.authors),
      'Open Library',
      book.id,
      pageCountEstimate,
      pageCountExact,
      book.cover_image,
      book.first_publish_year ?? null,
    ],
  );

  return res.rows[0].id as number;
}

async function findExistingShelfItem(userId: string, bookId: number, externalId: string): Promise<string | null> {
  const sameBook = await pool.query(
    `SELECT id FROM "Bookshelf_Item" WHERE user_id = $1 AND book_id = $2 LIMIT 1`,
    [userId, bookId],
  );
  if ((sameBook.rowCount ?? 0) > 0) {
    return sameBook.rows[0].id as string;
  }

  try {
    const canonical = await ensureCanonicalForIdentifier(externalId);
    if (!canonical) return null;

    const members = await listMembers(canonical.id);
    const memberIds = members.map((member) => member.ol_work_id);
    const existing = await pool.query(
      `
        SELECT bi.id
        FROM "Bookshelf_Item" bi
        JOIN "Book" b ON bi.book_id = b.id
        WHERE bi.user_id = $1
          AND (
            bi.canonical_work_id = $2
            OR b.external_id = ANY($3::text[])
          )
        LIMIT 1
      `,
      [userId, canonical.id, memberIds],
    );

    return (existing.rowCount ?? 0) > 0 ? existing.rows[0].id as string : null;
  } catch (clusterError) {
    console.warn('[goodreads] clustering skipped while checking duplicates:', clusterError);
    return null;
  }
}

async function canonicalIdFor(externalId: string): Promise<string | null> {
  try {
    const canonical = await ensureCanonicalForIdentifier(externalId);
    return canonical?.id ?? null;
  } catch (clusterError) {
    console.warn('[goodreads] clustering skipped on insert:', clusterError);
    return null;
  }
}

async function ensureTag(userId: string, name: string): Promise<number | null> {
  const existing = await pool.query(
    `SELECT id FROM "Tag" WHERE user_id = $1 AND name = $2`,
    [userId, name],
  );
  if ((existing.rowCount ?? 0) > 0) {
    return existing.rows[0].id as number;
  }

  const inserted = await pool.query(
    `
      INSERT INTO "Tag" (user_id, name)
      VALUES ($1, $2)
      ON CONFLICT (user_id, name) DO NOTHING
      RETURNING id
    `,
    [userId, name],
  );
  if ((inserted.rowCount ?? 0) > 0) {
    return inserted.rows[0].id as number;
  }

  const fallback = await pool.query(
    `SELECT id FROM "Tag" WHERE user_id = $1 AND name = $2`,
    [userId, name],
  );
  return (fallback.rowCount ?? 0) > 0 ? fallback.rows[0].id as number : null;
}

async function attachTags(userId: string, bookshelfItemId: string, shelves: string[]) {
  for (const shelf of shelves) {
    const tagId = await ensureTag(userId, shelf);
    if (!tagId) continue;
    await pool.query(
      `
        INSERT INTO "Bookshelf_Item_Tag" (bookshelf_item_id, tag_id)
        SELECT $1::varchar, $2::integer
        WHERE EXISTS (
          SELECT 1 FROM "Bookshelf_Item" WHERE id = $1 AND user_id = $3
        )
        AND EXISTS (
          SELECT 1 FROM "Tag" WHERE id = $2 AND user_id = $3
        )
        ON CONFLICT (bookshelf_item_id, tag_id) DO NOTHING
      `,
      [bookshelfItemId, tagId, userId],
    );
  }
}

async function addFinishedJourney(bookshelfItemId: string, finishedAt: string) {
  const journeyId = crypto.randomUUID();
  await pool.query(
    `
      INSERT INTO "Reading_Journey" (id, current_page, bookshelf_item_id, iteration, started_at, finished_at)
      VALUES ($1, 0, $2, 1, NULL, $3)
    `,
    [journeyId, bookshelfItemId, finishedAt],
  );
}

async function importRow(userId: string, row: ParsedGoodreadsRow, summary: GoodreadsImportSummary) {
  const match = await resolveGoodreadsMatch(row);
  if (!match) {
    summary.unmatched.push({
      title: row.title,
      author: row.author,
      reason: 'No Open Library record found',
    });
    return;
  }

  const book = await getBookById(match.workId);

  const bookId = await upsertBook(book);
  const existingId = await findExistingShelfItem(userId, bookId, book.id);
  if (existingId) {
    summary.alreadyOnShelf += 1;
    return;
  }

  const itemId = crypto.randomUUID();
  const canonicalWorkId = await canonicalIdFor(book.id);
  await pool.query(
    `
      INSERT INTO "Bookshelf_Item"(
        id, user_id, book_id, status_id, canonical_work_id, user_rating, review, added_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::timestamptz, NOW()))
    `,
    [
      itemId,
      userId,
      bookId,
      row.statusId,
      canonicalWorkId,
      row.rating,
      row.review,
      row.dateAdded,
    ],
  );

  await attachTags(userId, itemId, row.customShelves);

  if (row.dateRead) {
    await addFinishedJourney(itemId, row.dateRead);
  }

  if (match.fallback) {
    summary.fallbackImported += 1;
    summary.fallback.push({
      title: row.title,
      author: row.author,
      matchedTitle: book.title || match.title,
      reason: 'Matched to closest available edition.',
    });
    return;
  }

  summary.imported += 1;
}

export async function importGoodreadsLibrary(
  userId: string,
  csvText: string,
  onProgress?: (progress: GoodreadsImportProgress) => void,
  signal?: AbortSignal,
): Promise<GoodreadsImportSummary> {
  const rows = parseGoodreadsCsv(csvText);
  if (rows.length > GOODREADS_IMPORT_BOOK_LIMIT) {
    throw new Error(`This v1 import accepts up to ${GOODREADS_IMPORT_BOOK_LIMIT} books. This file has ${rows.length}. Larger libraries will be supported later.`);
  }
  const summary: GoodreadsImportSummary = {
    imported: 0,
    fallbackImported: 0,
    alreadyOnShelf: 0,
    fallback: [],
    unmatched: [],
    failed: [],
  };

  onProgress?.({ current: 0, total: rows.length, title: '' });

  for (const [index, row] of rows.entries()) {
    if (signal?.aborted) {
      return summary;
    }

    try {
      await importRow(userId, row, summary);
    } catch (error) {
      if (signal?.aborted) {
        return summary;
      }
      summary.failed.push({
        title: row.title,
        author: row.author,
        reason: error instanceof Error ? error.message : 'Import failed',
      });
    }

    onProgress?.({
      current: index + 1,
      total: rows.length,
      title: row.title,
    });
  }

  return summary;
}
