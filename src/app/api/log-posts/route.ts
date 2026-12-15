import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { pool } from '@/lib/db';

// Used for now only to capture raw thoughts when finishing a book but will later also be used in conjunction with Reading Sessions!
// To make this possible, minutes_logged, intended_minutes, and pages_read are all nullable in the database. This allows the user to both
// capture their raw thoughts just after having finished a book but also 6 months down the line; all contained in the same Reading Journey
// before they start the next journey, the next iteration, with re-reads!
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    
    // Updated for Reading Sessions Timer integration!
    const {
      reading_journey_id,
      notes,
      note_type,
      pages_read,
      intended_minutes,
      minutes_logged,
    } = body;

    if (!reading_journey_id) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const resolvedNoteType = note_type || 'general'; 
    const isSession = resolvedNoteType === 'session'; // Did this note come from a Reading Session?

    // The new `typeof` guard here is what makes optional session notes safe
    const trimmedNotes = typeof notes === 'string' ? notes.trim() : '';

    if (!isSession) {
      if (!notes || !trimmedNotes) {
        return NextResponse.json({ error: "Notes cannot be empty" }, { status: 400 });
      }
    } else {
      // For v1, a "Reading Session" is just a "special log post with timed presence"
      if (
        typeof minutes_logged !== 'number' ||
        !Number.isFinite(minutes_logged) ||
        minutes_logged < 0 ||
        typeof intended_minutes !== 'number' ||
        !Number.isFinite(intended_minutes) ||
        intended_minutes <= 0
      ) {
        return NextResponse.json(
          { error: "Session log posts require minutes_logged and intended_minutes" },
          { status: 400 }
        );
      }
    }

    const newLogId = crypto.randomUUID();

    // All of this updated to include intended_minutes and minutes_logged now 
    const query = {
      text: `
        INSERT INTO "Reading_Log_Post" (
          id,
          user_id,
          reading_journey_id,
          notes,
          note_type,
          pages_read,
          intended_minutes,
          minutes_logged
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `,
      values: [
        newLogId,
        user.id,
        reading_journey_id,
        trimmedNotes,
        resolvedNoteType,
        pages_read ?? null,
        isSession ? intended_minutes : null,
        isSession ? minutes_logged : null,
      ],
    };

    const res = await pool.query(query);

    return NextResponse.json({
      success: "ok",
      data: res.rows[0]
    });

  } catch (error) {
    console.error("Unexpected error saving log post:", error);
    return NextResponse.json({ success: "not ok", error: (error as Error).message }, { status: 500 });
  }
}