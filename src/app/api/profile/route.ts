import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { pool } from '@/lib/db';

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { bio, favorite_quote } = body;

    const updates: string[] = [];
    const values: (string | null)[] = [];
    let i = 1;

    if (bio !== undefined) {
      updates.push(`bio = $${i++}`);
      values.push(bio?.trim() || null);
    }
    if (favorite_quote !== undefined) {
      updates.push(`favorite_quote = $${i++}`);
      values.push(favorite_quote?.trim() || null);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
    }

    values.push(user.id); // user.id protects the row!

    const query = {
      text: `
        UPDATE "User"
        SET ${updates.join(', ')}
        WHERE id = $${i}
        RETURNING id, bio, favorite_quote
      `,
      values
    };

    const res = await pool.query(query);

    if (res.rowCount === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: "ok",
      data: res.rows[0]
    });
  } catch (error) {
    console.error("Unexpected error when trying to update profile", error);
    return NextResponse.json({ success: "not ok" }, { status: 500 });
  }
};
