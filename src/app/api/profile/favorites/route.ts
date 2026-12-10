import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { pool } from '@/lib/db';
import { type ProfileFavoriteCategory } from '@/lib/types';
import { PROFILE_FAVORITE_SUBTITLE_MAX } from '@/lib/constants';

const VALID_CATEGORIES: ProfileFavoriteCategory[] = ['reading_experience', 'author', 'content_creator'];
const MAX_ITEMS = 4; // Might change but this feels good for now

export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { category, items } = body;

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }

    if (!Array.isArray(items)) {
      return NextResponse.json({ error: "Invalid items" }, { status: 400 });
    }

    const cleaned = items
      .filter((it) => it && typeof it.label === 'string' && it.label.trim())
      .slice(0, MAX_ITEMS)
      .map((it, index) => ({
        label: it.label.trim(),
        subtitle: typeof it.subtitle === 'string' && it.subtitle.trim()
          ? it.subtitle.trim().slice(0, PROFILE_FAVORITE_SUBTITLE_MAX)
          : null,
        display_order: index + 1,
      }));

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      await client.query(
        'DELETE FROM "Profile_Favorite" WHERE user_id = $1 AND category = $2',
        [user.id, category]
      );

      for (const item of cleaned) {
        await client.query(
          'INSERT INTO "Profile_Favorite" (user_id, category, display_order, label, subtitle) VALUES ($1, $2, $3, $4, $5)',
          [user.id, category, item.display_order, item.label, item.subtitle]
        );
      }

      await client.query('COMMIT');
    } catch (dbError) {
      await client.query('ROLLBACK');
      throw dbError;
    } finally {
      client.release();
    }

    return NextResponse.json({ success: "ok" });
  } catch (error) {
    console.error("Unexpected error updating profile favorites:", error);
    return NextResponse.json({ success: "not ok", error: (error as Error).message }, { status: 500 });
  }
}
