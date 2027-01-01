import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { GOODREADS_IMPORT_BOOK_LIMIT } from '@/lib/constants';
import { importGoodreadsLibrary } from '@/lib/goodreads/importGoodreadsLibrary';
import { parseGoodreadsCsv } from '@/lib/goodreads/parseGoodreadsCsv';

// For v1, we allow the job to take a maximum of 5 minutes. Which equates to a Goodreads Library of around 
// 200 books. My library of 189 books is the perfect test sample it seems haha. For v2, we'll build on this
// working foundation.
export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'A Goodreads CSV file is required.' }, { status: 400 });
    }

    const csvText = await file.text();
    const rows = parseGoodreadsCsv(csvText);
    if (rows.length > GOODREADS_IMPORT_BOOK_LIMIT) {
      return NextResponse.json({
        error: `This v1 import accepts up to ${GOODREADS_IMPORT_BOOK_LIMIT} books. This file has ${rows.length}. Larger libraries will be supported later.`,
        code: 'IMPORT_LIMIT',
        bookCount: rows.length,
        limit: GOODREADS_IMPORT_BOOK_LIMIT,
      }, { status: 400 });
    }

    // "`ReadableStream` is an open pipe. `TextEncoder` is the translator in front of that pipe". I wanna do 
    // a deep dive on these on my free time
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (payload: unknown) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
        };

        try {
          const summary = await importGoodreadsLibrary(
            user.id,
            csvText,
            (progress) => {
              send({ type: 'progress', ...progress });
            },
            req.signal,
          );
          if (req.signal.aborted) {
            send({ type: 'cancelled', summary });
            return;
          }
          send({ type: 'done', summary });
        } catch (error) {
          if (req.signal.aborted) {
            return;
          }
          send({
            type: 'error',
            error: error instanceof Error ? error.message : 'Import failed',
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        // First time I ever see `application/x-ndjson`! "Newline Delimited JSON. It is ordinary JSON, with one extra 
        // rule: each JSON value sits on its own line, and a newline marks the end of that message."
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('Unexpected error importing Goodreads library:', error);
    return NextResponse.json({
      success: 'not ok',
      error: error instanceof Error ? error.message : 'Import failed',
    }, { status: 500 });
  }
}
