import { pool } from '@/lib/db';
import { READING_SESSION_DEFAULT_MINUTES, READING_SESSION_PRESETS_MINUTES} from '@/lib/constants';

// A Reading Session candidate is any BookshelfItem that has an active Reading Journey and is assigned
// Currently Reading in one of the Reading Traks
export type ReadingSessionCandidate = {
  track_id: number;
  track_title: string;
  bookshelf_item_id: string;
  reading_journey_id: string;
  book_id: number;
  external_id: string | null;
  title: string;
  author: string;
  cover_image_url: string | null;
  custom_cover_url: string | null;
  current_page: number;
  custom_page_count: number | null;
  page_count_exact: number | null;
  page_count_estimate: number | null;
};

export type ReadingSessionSeed = {
  candidates: ReadingSessionCandidate[];
  defaultSessionMinutes: number;
};

function isSessionPreset(value: unknown): value is (typeof READING_SESSION_PRESETS_MINUTES)[number] {
  return (
    typeof value === 'number' &&
    (READING_SESSION_PRESETS_MINUTES as readonly number[]).includes(value)
  );
}

export async function getReadingSessionSeed(userId: string): Promise<ReadingSessionSeed> {
  // Grabs all Reading Session candidates from the user. See the comment on ReadingSessionCandidate
  const candidatesQuery = {
    text: `
      SELECT
        rt.id AS track_id,
        rt.name AS track_title,
        bi.id AS bookshelf_item_id,
        rj.id AS reading_journey_id,
        b.id AS book_id,
        b.external_id,
        COALESCE(cw.display_title, b.display_title, b.title) AS title,
        COALESCE(cw.display_author, b.display_author, b.author) AS author,
        b.cover_image_url,
        bi.custom_cover_url,
        rj.current_page,
        bi.custom_page_count,
        b.page_count_exact,
        b.page_count_estimate
      FROM "Reading_Track" rt
      JOIN "Reading_Journey" rj ON rt.reading_journey_id = rj.id
      JOIN "Bookshelf_Item" bi ON rj.bookshelf_item_id = bi.id
      JOIN "Book" b ON bi.book_id = b.id
      LEFT JOIN "Canonical_Work" cw ON bi.canonical_work_id = cw.id
      WHERE rt.user_id = $1
        AND rj.finished_at IS NULL
      ORDER BY rt.id ASC
    `,
    values: [userId],
  };

  const preferenceQuery = {
    text: `
      SELECT default_session_minutes
      FROM "User"
      WHERE id = $1
    `,
    values: [userId],
  };

  const [candidatesRes, preferenceRes] = await Promise.all([
    pool.query(candidatesQuery),
    pool.query(preferenceQuery),
  ]);

  const rawDefault = preferenceRes.rows[0]?.default_session_minutes;
  const defaultSessionMinutes =
    typeof rawDefault === 'number' && isSessionPreset(rawDefault)
      ? rawDefault
      : READING_SESSION_DEFAULT_MINUTES;

  return {
    candidates: candidatesRes.rows,
    defaultSessionMinutes,
  };
}

// Will be called by Reading Tracks to be shown in that UI. But can live here since it's Reading Session related
export async function getWeeklyReadingMinutes(userId: string): Promise<number> {
  const weeklyQuery = {
    text: `
      SELECT COALESCE(SUM(minutes_logged), 0)::int AS weekly_minutes
      FROM "Reading_Log_Post"
      WHERE user_id = $1
        AND minutes_logged IS NOT NULL
        AND created_at >= date_trunc('week', NOW() AT TIME ZONE 'UTC')
    `,
    values: [userId],
  };

  const weeklyRes = await pool.query(weeklyQuery);
  return weeklyRes.rows[0]?.weekly_minutes ?? 0;
}
