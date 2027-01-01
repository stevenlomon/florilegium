import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { pool } from '@/lib/db';
import { type Tag } from '../types';

// This is different from the tags expansion in bookshelf.ts. That gives us all the tags for a specific bookshelf item
// This fetches all tags belonging to a specific user. Will be needed for the auto-complete suggestions and for the 
// sixth-column filter on the bookshelf.

// Just like in bookshelf.ts, this is for /u/[username]/bookshelf...
export async function getUserTagsForUser(userId: string): Promise<Tag[]> {
  const res = await pool.query({
    text: `
      SELECT id, name
      FROM "Tag"
      WHERE user_id = $1
      ORDER BY name ASC
    `,
    values: [userId],
  });

  return res.rows;
}

// ...and this is for /bookshelf and requires a session
export async function getUserTags(): Promise<Tag[]> {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  return getUserTagsForUser(user.id);
}