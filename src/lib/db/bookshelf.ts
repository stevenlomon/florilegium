import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { pool } from '@/lib/db';
import { canViewBookshelf } from '@/lib/publicProfile';
import { areAcceptedFriends } from '@/lib/db/friends';

import { type BookshelfItem } from '../types';

const DETAILED_BOOKSHELF_SQL = 
  // In order for the initial fetch to also include recommendation rows, the query has grown. Oh boy has it grown haha. This is the most 
  // intimidating SQL query I've seen in my 3 years of programming. I have never seen COALESCE before. And I have taken "Advanced SQL" 
  // courses on LinkedIn learning haha! 
  // It's Saturday as of writing this and I am imposing a hard rule on myself to create some distance with the codebase in order to let it 
  // all marinate; no more new features until I understand this SQL query. And I will sit down with the intent to do that now on Monday. I 
  // am making it a conscious point to not rack up a mountain of technical debt. I want to be a developer and engineer of integrity.
  // Til Monday, there will only be polishing of the features that are already implemented and UX polishes. Maintaining! To get familiar with
  // the codebase that has *already* grown a bit faster than I can wrap my mind around.

  // It is Monday morning and I have had Gemini act infinitely patient senior developer and... this query is not as scary anymore! In fact!
  // COALESCE is by far the *least* scary part and the easiest to understand! Let's take this in the order it unfolded and clicked with me,
  // starting with the question I first asked: why can't we just JOIN the three tables Book, Bookshelf_Item, and Recommendation_Context_Row?
  // Because. There would be several rows per bookshelf item to accomodate for the Recommendation_Context_Row columns:
  // bookshelf_item_id, title,   author, recommended_by, link, notes
  // 101,               My book, me :),  Bob,            NULL  "Scuffed book, but a fun time"
  // 101,               My book, me :),  Dave,           NULL  "What?"
  // We'd rather not want this. Compounded over every single item in our bookshelf, it would be a lot of bloat. 
  // So the core engine of this query is `json_agg` working with `json_build_object` and `GROUP BY bi.id, b.id`. These ensure that we get a
  // single column recommendation_context instead for every book, all in one row! Where the recommendation context is in neat JSON
  // bookshelf_item_id, title,   author, recommendation_context
  // 101,               My book, me :),  [{"recommended_by": "Bob", ...}, {"recommended_by": "Dave", ...}]
  // We need `GROUP BY bi.id, b.id` since we're matching by both the id of the Bookshelf_Item table and the id of the Book table
  // The output of this core engine is wrapped in `COALESCE` and also uses a neat `FILTER (WHERE rcr.id IS NOT NULL)`
  // FILTER (WHERE rcr.id IS NOT NULL) ensure there are no "ghost rows"; if there is no recommendation context for a bookshelf item, skip it
  // To understand COALESCE and the role it plays here, there is one important piece of information to consider; if the filter was to do a
  // *too* good of a job, and there are *no* recommendation context for *any* bookshelf items, the output of the core engine would be NULL.
  // Postgres itself would be okay with this! The object arriving in Next.js would simply be `recommendation_context: null`. What would crash
  // is our JavaScript code on the frontend when it tries to call `.map()` on an empty list! COALESCE acts a safety net. And speaking of JS, 
  // it acts just like a ternary operator!
  // `const recommendation_context = output_of_json_agg !== NULL ? output_of_json_agg : []`
  // Or! The more elegant version that uses what in JavaScript it even called The Nullish *Coalescing* Operator! They're siblings haha! Doing
  // the exact same thing in two different environment.
  // `const recommendation_context = output_of_json_agg ?? []`
  // It works exactly the same here. Query conquered! 🌿
  // UPDATE: Now also grabs `bi.review` and will soon also grab the connected Reading Journey
  // Let's fully dissect the growth expansion of this query. We have two LEFT JOIN now and also two COALESCE, as if one wasn't enough haha!
  // With this second LEFT JOIN, we also introduce the complexity of "Cartesian Product" and the need for JSONB (JSON Binary) rather than
  // pure JSON! JSON Binary supports equality comparisons which is needed when - not if! - our second LEFT JOIN generates duplicates!
  // So this is why both COALESCE clauses now don't have `json_build_object(` but rather the new improved `DISTINCT jsonb_build_object(`!
  // UPDATE: A third LEFT JOIN haha! Reading_Log_Post has entered the picture in order to show the raw thoughts captured upon finishing a book
  // UPDATE: We also now have a *fourth* COALESCE clause for the tags haha! I will take Claude's word for it: it will still work smoothly, Postgres
  // handles this efficiently. `DISTINCT jsonb_build_object` also prevents massive Cartesian products. If we start seeing slow page loads on the
  // bookshelf is when we'd start to want considering optimizing by doing something like moving tags into a correlated subquery. No pre-optimization
  // UPDATE: Now also grabbing page_count_exact and custom_page_count for the Closest to Finishing sorting
    `
      SELECT
        bi.id AS bookshelf_item_id,
        bi.status_id,
        bi.user_rating,
        bi.review,
        bi.horizon_slot, -- For the new Horizon Crest!
        bi.added_at,
        bi.custom_cover_url,
        bi.canonical_work_id,
        b.id AS book_id,
        b.external_id,
        b.title,
        b.author,
        b.cover_image_url,
        b.first_publish_year,
        COALESCE(cw.original_year, b.original_year) AS original_year,
        COALESCE(cw.display_title, b.display_title) AS display_title,
        COALESCE(cw.display_author, b.display_author) AS display_author,
        COALESCE(b.page_count_estimate, CASE WHEN b.page_count_exact IS NOT NULL THEN GREATEST(50, ROUND(b.page_count_exact / 50.0) * 50) END) AS page_count_estimate, -- In order to sort by it! Now grabs page_count_estimate falling back to page_count_exact rounded to nearest 50; NULL when both are missing
        b.page_count_exact,
        bi.custom_page_count,
        COALESCE(
          json_agg(
            DISTINCT jsonb_build_object(
              'id', rcr.id,
              'bookshelf_item_id', rcr.bookshelf_item_id,
              'recommended_by', rcr.recommended_by,
              'link', rcr.link,
              'notes', rcr.notes
            )
          ) FILTER (WHERE rcr.id IS NOT NULL),
          '[]'
        ) AS recommendation_context,
         COALESCE(
          (SELECT json_agg(
            json_build_object(
              'id', rj.id,
              'started_at', rj.started_at,
              'finished_at', rj.finished_at,
              'current_page', rj.current_page,
              'iteration', rj.iteration,
              'notes', rlp.notes,
              'log_post_id', rlp.id,
              'rekindled', rj.rekindled,
              'note_type', rlp.note_type,
              'pages_read', rlp.pages_read,
              'log_post_created_at', rlp.created_at
            ) ORDER BY rlp.created_at NULLS FIRST
          )
          FROM "Reading_Journey" rj
          -- Note-less session logs still live in Reading_Log_Post for the weekly minutes tally;
          -- they stay off the Journey Timeline by being excluded from this join.
          LEFT JOIN "Reading_Log_Post" rlp ON rj.id = rlp.reading_journey_id
            AND NOT (
              rlp.note_type = 'session'
              AND (rlp.notes IS NULL OR BTRIM(rlp.notes) = '') -- BTRIM strips whitespace from both ends of a string
            )
          WHERE rj.bookshelf_item_id = bi.id),
          '[]'
        ) AS journeys,
          COALESCE(
            json_agg(
              DISTINCT jsonb_build_object(
                'id', t.id,
                'name', t.name
              )
            ) FILTER (WHERE t.id IS NOT NULL),
            '[]'
          ) AS tags
      FROM "Bookshelf_Item" bi
      JOIN "Book" b ON bi.book_id = b.id
      LEFT JOIN "Canonical_Work" cw ON bi.canonical_work_id = cw.id
      LEFT JOIN "Recommendation_Context_Row" rcr ON bi.id = rcr.bookshelf_item_id
      LEFT JOIN "Bookshelf_Item_Tag" bit ON bi.id = bit.bookshelf_item_id
      LEFT JOIN "Tag" t ON bit.tag_id = t.id
      WHERE bi.user_id = $1
      GROUP BY bi.id, b.id, cw.id
      ORDER BY bi.added_at DESC
    `;

// Refactored
export async function getDetailedBookshelfForUser(userId: string): Promise<BookshelfItem[]> {
  const res = await pool.query({
    text: DETAILED_BOOKSHELF_SQL,
    values: [userId],
  });

  return res.rows;
}

// Owner fetch for /bookshelf. Requires a session; editing lives on that page.
export async function getDetailedBookshelf(): Promise<BookshelfItem[]> {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  return getDetailedBookshelfForUser(user.id);
}

export type PublicBookshelf = {
  id: string;
  username: string;
  first_name: string | null;
  books: BookshelfItem[];
};

// Visitor fetch for /u/[username]/bookshelf. Returns null unless the viewer may open the shelf.
export async function getPublicBookshelfByUsername(
  username: string,
  viewerId?: string | null
): Promise<PublicBookshelf | null> {
  const cleanUsername = username.trim();
  if (!cleanUsername) return null;

  const userRes = await pool.query({
    text: `
      SELECT id, username, first_name, bookshelf_visibility
      FROM "User"
      WHERE LOWER(username) = LOWER($1)
      LIMIT 1
    `,
    values: [cleanUsername],
  });

  const owner = userRes.rows[0];
  if (!owner || typeof owner.id !== 'string' || typeof owner.username !== 'string') {
    return null;
  }

  const areFriends = viewerId ? await areAcceptedFriends(viewerId, owner.id) : false;
  if (!canViewBookshelf({
    visibility: owner.bookshelf_visibility,
    ownerId: owner.id,
    viewerId,
    areFriends,
  })) {
    return null;
  }

  const books = await getDetailedBookshelfForUser(owner.id);

  return {
    id: owner.id,
    username: owner.username,
    first_name: typeof owner.first_name === 'string' ? owner.first_name : null,
    books,
  };
}

export type ExistingShelfItem = {
  id: string;
  book_id: number;
  status_id: number;
};

type ShelfIdentityRow = ExistingShelfItem & {
  canonical_work_id: string | null;
  external_id: string | null;
};

function uniqueIds(ids: Array<string | null | undefined>): string[] {
  return [...new Set(ids.filter((id): id is string => Boolean(id)))];
}

function isOlWorkId(id: string): boolean {
  return id.toUpperCase().endsWith('W');
}

// This is pure data cleaning and plumbing. A robotic tasks for the robots haha
// Grok's summary: one shelf row can be stored as a work id, a sibling work id, or an edition id.
// Search and the detail page now open the work, so this lookup has to treat those as the same book.
export async function findExistingShelfItemByIdentifier(
  userId: string,
  identifier: string
): Promise<ExistingShelfItem | null> {
  const shelfRows = await pool.query({
    text: `
      SELECT
        bi.id,
        bi.book_id,
        bi.status_id,
        bi.canonical_work_id,
        b.external_id
      FROM "Bookshelf_Item" bi
      JOIN "Book" b ON bi.book_id = b.id
      WHERE bi.user_id = $1
    `,
    values: [userId],
  });

  const rows = shelfRows.rows as ShelfIdentityRow[];
  if (rows.length === 0) return null;

  const exact = rows.find((row) => row.external_id === identifier);
  if (exact) {
    return { id: exact.id, book_id: exact.book_id, status_id: exact.status_id };
  }

  const { isOlIdentifier, listEditionIdsForOlWork, mapPool, resolveOlWorkId } = await import('@/lib/canonical/ol');
  const { findExistingCanonicalForIdentifier } = await import('@/lib/canonical/cluster');
  const { listMembers } = await import('@/lib/db/canonical');
  const { shelfRowMatchesBookIdentity } = await import('@/lib/canonical/shelf-identity');
  const { MEMBER_FETCH_CONCURRENCY } = await import('@/lib/constants');

  let workId = identifier;
  if (isOlIdentifier(identifier)) {
    try {
      workId = await resolveOlWorkId(identifier);
    } catch (error) {
      console.warn(`[canonical] could not resolve ${identifier} to a work:`, error);
    }
  }

  let canonicalId: string | null = null;
  let memberIds: string[] = [];
  try {
    const canonical = await findExistingCanonicalForIdentifier(identifier)
      ?? (workId !== identifier ? await findExistingCanonicalForIdentifier(workId) : null);
    if (canonical) {
      canonicalId = canonical.id;
      const members = await listMembers(canonical.id);
      memberIds = members.map((member) => member.ol_work_id);
    }
  } catch (error) {
    console.warn('[canonical] already-on-shelf lookup skipped:', error);
  }

  const workIds = uniqueIds([
    workId,
    isOlWorkId(identifier) ? identifier : null,
    ...memberIds.filter(isOlWorkId),
  ]);
  const editionIds = uniqueIds(memberIds.filter((id) => id.toUpperCase().endsWith('M')));

  try {
    const editionLists = await mapPool(workIds, MEMBER_FETCH_CONCURRENCY, async (memberWorkId) => {
      try {
        return await listEditionIdsForOlWork(memberWorkId);
      } catch (error) {
        console.warn(`[canonical] could not list editions for ${memberWorkId}:`, error);
        return [] as string[];
      }
    });
    editionIds.push(...editionLists.flat());
  } catch (error) {
    console.warn('[canonical] edition identity lookup skipped:', error);
  }

  const match = rows.find((row) => shelfRowMatchesBookIdentity(
    { canonicalWorkId: row.canonical_work_id, externalId: row.external_id },
    {
      identifier,
      workIds,
      editionIds: uniqueIds(editionIds),
      canonicalId,
    }
  ));

  return match ? { id: match.id, book_id: match.book_id, status_id: match.status_id } : null;
}

// Will be used to ensure that the "Add to Bookshelf" button acts as intended: If it's not already in our bookshelf, show "Add to
// Bookshelf", if it *is*; show "Resting in Bookshelf"
export async function checkBookInBookshelf(externalId: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;

  const existing = await findExistingShelfItemByIdentifier(user.id, externalId);
  return Boolean(existing);
};

// Simple function to fetch page count estimate and exact count from the database
export async function getStoredPageCounts(externalId: string) {
  const res = await pool.query({
    // name: 'get-stored-page-counts',
    text: `
      SELECT page_count_estimate, page_count_exact
      FROM "Book"
      WHERE external_id = $1
    `,
    values: [externalId]
  });

  return res.rows[0] as { page_count_estimate: number | null, page_count_exact: number | null } | undefined;
}

// Renamed from getStoredFirstPublishYear. Now grabs the editorial overrides (original_year, display_title, 
// display_author) plus first_publish_year, the raw year that original_year falls back to
export async function getStoredBookEditorial(externalId: string) {
  const res = await pool.query({
    text: `
      SELECT first_publish_year, original_year, display_title, display_author
      FROM "Book"
      WHERE external_id = $1
    `,
    values: [externalId]
  });

  return res.rows[0] as {
    first_publish_year: number | null;
    original_year: number | null;
    display_title: string | null;
    display_author: string | null;
  } | undefined;
}

// Only fires when the book is already in the bookshelf and only writes when there's a null to fill.
export async function backfillPageCounts(externalId: string, pageCountEstimate: number | null, pageCountExact: number | null) {
  if (!pageCountEstimate && !pageCountExact) return;

  await pool.query({
    // name: 'backfill-page-counts',
    text: `
      UPDATE "Book"
      SET
        page_count_estimate = COALESCE(page_count_estimate, $2),
        page_count_exact = COALESCE(page_count_exact, $3)
      WHERE external_id = $1
        AND (page_count_estimate IS NULL OR page_count_exact IS NULL)
    `,
    values: [externalId, pageCountEstimate, pageCountExact]
  });
}