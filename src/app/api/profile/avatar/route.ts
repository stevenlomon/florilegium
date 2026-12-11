import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { uploadAvatar, removeAvatar, ALLOWED_MIME_TYPES, MAX_FILE_SIZE } from '@/lib/supabase-storage';

// A reduced version of the custom book cover route. Most of the logic stays the same! 
export async function POST(req: Request) {
  try {
    // No resource id; the session's user id is both the identity and the key every query is scoped to
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "Only JPG, PNG, and WebP images are allowed" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File must be under 5 MB" }, { status: 400 });
    }

    const ownerCheck = await pool.query(
      'SELECT profile_image_path FROM "User" WHERE id = $1',
      [user.id]
    );

    const existingPath = ownerCheck.rows[0]?.profile_image_path;
    if (existingPath) {
      await removeAvatar(existingPath).catch((err) =>
        console.error("Failed to remove old avatar, continuing:", err)
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { path, url } = await uploadAvatar(user.id, buffer, file.type);

    await pool.query(
      'UPDATE "User" SET profile_image_url = $1, profile_image_path = $2 WHERE id = $3',
      [url, path, user.id]
    );

    return NextResponse.json({ success: "ok", data: { profile_image_url: url } });
  } catch (error) {
    console.error("Unexpected error uploading avatar:", error);
    return NextResponse.json({ success: "not ok", error: (error as Error).message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const res = await pool.query(
      'SELECT profile_image_path FROM "User" WHERE id = $1',
      [user.id]
    );

    const avatarPath = res.rows[0]?.profile_image_path;

    if (avatarPath) {
      await removeAvatar(avatarPath);
    }

    await pool.query(
      'UPDATE "User" SET profile_image_url = NULL, profile_image_path = NULL WHERE id = $1',
      [user.id]
    );

    return NextResponse.json({ success: "ok" });
  } catch (error) {
    console.error("Unexpected error removing avatar:", error);
    return NextResponse.json({ success: "not ok", error: (error as Error).message }, { status: 500 });
  }
}
