import { pool } from '@/lib/db';
import { PUBLIC_PROFILE_COLUMNS, canViewBookshelf, toPublicProfile } from '@/lib/publicProfile';
import { areAcceptedFriends } from '@/lib/db/friends';
import type { PublicProfile, TrackBook } from '@/lib/types';

export async function getPublicProfileByUsername(username: string): Promise<PublicProfile | null> {
  const cleanUsername = username.trim();
  if (!cleanUsername) return null;

  const res = await pool.query({
    text: `
      SELECT ${PUBLIC_PROFILE_COLUMNS.join(', ')}
      FROM "User"
      WHERE LOWER(username) = LOWER($1)
      LIMIT 1
    `,
    values: [cleanUsername],
  });

  return toPublicProfile(res.rows[0]);
}

export async function getBookshelfVisibilityByUserId(userId: string) {
  const res = await pool.query({
    text: `
      SELECT bookshelf_visibility
      FROM "User"
      WHERE id = $1
      LIMIT 1
    `,
    values: [userId],
  });

  return res.rows[0]?.bookshelf_visibility ?? 'private';
}

export async function canViewerSeeBookshelf(ownerId: string, viewerId?: string | null) {
  const visibility = await getBookshelfVisibilityByUserId(ownerId);
  const areFriends = viewerId ? await areAcceptedFriends(viewerId, ownerId) : false;
  return canViewBookshelf({
    visibility,
    ownerId,
    viewerId,
    areFriends,
  });
}

export async function getCurrentlyReadingForUser(userId: string): Promise<TrackBook[]> {
  const res = await pool.query({
    text: `
      SELECT
        rt.id AS track_id,
        1 AS slot_id,
        b.id AS book_id,
        b.external_id,
        b.title,
        b.author,
        b.cover_image_url,
        bi.custom_cover_url,
        b.page_count_estimate,
        b.page_count_exact,
        bi.id AS bookshelf_item_id,
        bi.custom_page_count,
        bi.horizon_slot
      FROM "Reading_Track" rt
      JOIN "Reading_Journey" rj ON rt.reading_journey_id = rj.id
      JOIN "Bookshelf_Item" bi ON rj.bookshelf_item_id = bi.id
      JOIN "Book" b ON bi.book_id = b.id
      WHERE rt.user_id = $1
      ORDER BY rt.id ASC
    `,
    values: [userId],
  });

  return res.rows;
}

export async function getHorizonBooksForUser(userId: string) {
  const res = await pool.query({
    text: `
      SELECT
        bi.id AS bookshelf_item_id,
        bi.status_id,
        bi.horizon_slot,
        b.id AS book_id,
        b.external_id,
        b.title,
        b.author,
        b.cover_image_url,
        bi.custom_cover_url,
        b.page_count_estimate,
        b.page_count_exact
      FROM "Bookshelf_Item" bi
      JOIN "Book" b ON bi.book_id = b.id
      WHERE bi.user_id = $1
        AND bi.status_id IN (1, 2, 5)
        AND bi.horizon_slot IS NOT NULL
      ORDER BY bi.added_at DESC
    `,
    values: [userId],
  });

  return res.rows;
}

export async function getProfileFavorites(userId: string) {
  const query = {
    text: `
      SELECT
        pf.id,
        pf.category,
        pf.display_order,
        pf.label,
        pf.subtitle,
        pf.bookshelf_item_id,
        b.external_id,
        b.cover_image_url,
        bi.custom_cover_url
      FROM "Profile_Favorite" pf
      LEFT JOIN "Bookshelf_Item" bi ON pf.bookshelf_item_id = bi.id
      LEFT JOIN "Book" b ON bi.book_id = b.id
      WHERE pf.user_id = $1
      ORDER BY pf.category, pf.display_order
    `,
    values: [userId]
  };

  const res = await pool.query(query);
  return res.rows;
};
