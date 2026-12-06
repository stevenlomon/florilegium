import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { pool } from '@/lib/db';

// The Route Handler to be called when assigning a book, either from the User Bookshelf or Open Library, as their Currently Reading or Follow-up
// to one of their Reading Track. Now in Development, the Reading Tracks are hard coded as my three Reading Tracks, set in TRACKS in ReadinTracksSection.tsx
export async function POST(req: Request) {
  // This is by far the chonkiest Route Handler / endpoint I've ever written, Python included! An absolute unit of an endpoint
  // I will do my best to dissect it and break it down into first principles

  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    // Now also extracting initial_current_page from the body
    const { track_id, slot_id, bookshelf_item_id, initial_current_page } = body;

    if (!track_id || !slot_id || !bookshelf_item_id) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Safely parse the starting page, falling back to 0 if left blank
    const startingPage = initial_current_page ? parseInt(initial_current_page, 10) : 0;

    // We are going to do multiple database updates at the same time. We're updating three Tables with this one; Reading_Journey,
    // Reading_Track, and Bookshelf_Item. Because of this, we're going to use a Postgres *Transaction*. This is my first time hearing about 
    // them! "Do all three of these things, or do none of them." If step 1 and 2 succeed, but step 3 fails, the database automatically 
    // "rolls back" so that we don't end up with corrupted, half-finished data in our database.
    // And since we are about to do a DB Transaction, we can get a dedicated client from the pool to run it!
    const client = await pool.connect();

    try { // This might also be the first time I've seen a try/catch block within a try/catch block haha!
      // -- Start Transaction --
      await client.query('BEGIN');

      // // First, we get the actual db UUID of the track based on the string ID (e.g., 'fiction')
      // // Temporary fix, will tend to properly when implementing full CRUD for Reading Tracks
      // let dbTrackName = '';
      // if (track_id === 1) dbTrackName = 'Fiction';
      // if (track_id === 2) dbTrackName = 'Non-fiction';
      // if (track_id === 3) dbTrackName = 'Before Bedtime';

      // Tracks are now actually grabbed from the database and not hardcoded!
      const trackRes = await client.query('SELECT id FROM "Reading_Track" WHERE user_id = $1 AND id = $2', [user.id, track_id]);
      if (trackRes.rowCount === 0) {
        throw new Error(`Reading track not found for user.`);
      }
      const realTrackId = trackRes.rows[0].id;

      // Determine if we are assigning "Currently Reading" (1) or "Up Next" (2)
      const isCurrentlyReading = slot_id === 1;

      // With the real Reading Track id and now knowing whether we are "Currently Reading" or now, we consider our two scenarios
      if (isCurrentlyReading) {
        // -- Scenario A: Currently Reading (Slot 1)

        // Snapshot the book's current status before we change it
        const statusSnapshot = await client.query(
          'SELECT status_id FROM "Bookshelf_Item" WHERE id = $1 AND user_id = $2',
          [bookshelf_item_id, user.id]
        );
        const previousStatus = Number(statusSnapshot.rows[0]?.status_id);

        // Update the reading status of the Bookshelf Item to Currently Reading (status_id = 2)
        await client.query('UPDATE "Bookshelf_Item" SET status_id = 2 WHERE id = $1 AND user_id = $2', [bookshelf_item_id, user.id]);

        // Bugfix: we missed this haha. Clear this book from ANY "Up Next" slot so it doesn't duplicate in the UI!
        await client.query(
          'UPDATE "Reading_Track" SET follow_up_book_id = NULL WHERE follow_up_book_id = $1 AND user_id = $2',
          [bookshelf_item_id, user.id]
        );

        // Check if an active Reading Journey exists for the User Bookshelf Item. We define "active" as finished_at IS NULL
        const journeyCheckRes = await client.query(
          'SELECT id FROM "Reading_Journey" WHERE bookshelf_item_id = $1 AND finished_at IS NULL',
          [bookshelf_item_id]
        );

        const checkedJourneyRows = journeyCheckRes.rowCount ?? 0; // "If rowCount is a number, use it. If it is null, treat it as 0."

        let activeJourneyId: string;

        if (checkedJourneyRows > 0) {
          // The logic here is now upgraded

          // An active Reading Journey exists, grab its ID
          activeJourneyId = journeyCheckRes.rows[0].id;

          // If the user gives a starting page, we update their existing active Reading Journey!
          if (initial_current_page) {
            await client.query(
              'UPDATE "Reading_Journey" SET current_page = $1 WHERE id = $2',
              [startingPage, activeJourneyId]
            );
          }
        } else if (previousStatus === 4) {
          // Book was Dropped. Re-open the most recent journey instead of creating a duplicate
          const droppedJourney = await client.query(
            'SELECT id FROM "Reading_Journey" WHERE bookshelf_item_id = $1 AND finished_at IS NOT NULL ORDER BY iteration DESC LIMIT 1',
            [bookshelf_item_id]
          );

          if ((droppedJourney.rowCount ?? 0) > 0) {
            activeJourneyId = droppedJourney.rows[0].id;
            await client.query('UPDATE "Reading_Journey" SET finished_at = NULL, rekindled = true WHERE id = $1', [activeJourneyId]);

            if (initial_current_page) {
              await client.query('UPDATE "Reading_Journey" SET current_page = $1 WHERE id = $2', [startingPage, activeJourneyId]);
            }
          } else {
            // Journey was manually deleted. Fall through to fresh start
            const newJourneyId = crypto.randomUUID();
            await client.query(
              `INSERT INTO "Reading_Journey" (id, current_page, bookshelf_item_id, iteration) VALUES ($1, $2, $3, 1)`,
              [newJourneyId, startingPage, bookshelf_item_id]
            );
            activeJourneyId = newJourneyId;
          }
        } else {
          // Fresh start or re-read — create a new journey
          const iterationRes = await client.query(
            'SELECT COUNT(*) FROM "Reading_Journey" WHERE bookshelf_item_id = $1',
            [bookshelf_item_id]
          );

          const currentCount = parseInt(iterationRes.rows[0].count, 10);
          const nextIteration = currentCount + 1;
          const newJourneyId = crypto.randomUUID();

          await client.query(
            `INSERT INTO "Reading_Journey" (id, current_page, bookshelf_item_id, iteration)
            VALUES ($1, $2, $3, $4)`,
            [newJourneyId, startingPage, bookshelf_item_id, nextIteration]
          );

          activeJourneyId = newJourneyId;
        }

        // Finally for this scenario, now with an active Journey Id, update the Reading Track to point to this journey
        await client.query('UPDATE "Reading_Track" SET reading_journey_id = $1 WHERE id = $2', [activeJourneyId, realTrackId]);
      } else {
        // -- Scenario B: Up Next (Slot 2) --
        // // Update to ensure the Bookshelf Item is set to 'Want to Read' (status_id = 1)
        // await client.query('UPDATE "Bookshelf_Item" SET status_id = 1 WHERE id = $1 AND user_id = $2', [bookshelf_item_id, user.id]);
        // This was before we had the "On Hold" status! Now it causes an inexplicable bug

        // Update the Reading Track to point to this book as the follow-up
        await client.query('UPDATE "Reading_Track" SET follow_up_book_id = $1 WHERE id = $2', [bookshelf_item_id, realTrackId]);
      }

      // -- Commit Transaction --
      // If we reach this point in the code, and if we reach this point in the code ONLY, we consider the transaction safe to commit!
      await client.query('COMMIT');

      return NextResponse.json({ success: "ok" }); // The most satisfying `success: "ok"` resopnse I'll ever return until this is topped haha!

    } catch (dbError) { // Specify the error
      // ROLLBACK on *any* error so that our database stays clean. Data integrity!
      await client.query('ROLLBACK');
      throw dbError;
    } finally {
      // Release the client back to the pool no matter the outcome
      client.release();
    }

  } catch (error) {
    console.error("Unexpected error in reading track assignment:", error);
    return NextResponse.json({ success: "not ok", error: (error as Error).message }, { status: 500 });
  }
};