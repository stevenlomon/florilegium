import { getBookById } from '@/lib/api';
import { ensureCanonicalForIdentifier } from '@/lib/canonical/cluster';
import { checkBookInBookshelf, backfillPageCounts, getStoredPageCounts, getStoredBookEditorial } from '@/lib/db/bookshelf';
import { getCurrentUser } from '@/lib/auth';
import { notFound } from 'next/navigation';
import BackButton from '@/components/detail-page/BackButton';
import BookDetailsClient from '@/components/detail-page/BookDetailsClient';

// This is now a pure Server Component that imports the interactive part of the page as a Client Component!
export default async function DetailedViewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // const book = await getBookById(id);
  // Rather than trying to grab book directly, we're gonna do it systematically to ensure no full black error screen
  let book;
  try {
    book = await getBookById(id);
  } catch (error) {
    // If there is an error in finding the book id or the user enters an invalid gibberish id, notFound() intercepts the 
    // request and redirects them to our custom 404 page at not-found.tsx! Next.js keeps impressing me

    // But! Here is where we start resolving this Issue. Simply throwing notFound() here in the catch will have it act as
    // a catch-all. We want to be able to distinguish between gibberish URLs and genuine network timeouts and errors!
    if (error instanceof Error && error.message.includes('status: 404')) {
      notFound(); 
    }

    // Now we can say with certainty: if the code reaches here, it's a 503 or timeout! Trigger `error.tsx`!
    throw error;
  }

  let canonical = null;
  try {
    canonical = await ensureCanonicalForIdentifier(id);
  } catch (error) {
    console.warn(`[canonical] clustering skipped for ${id}:`, error);
  }

  // With the book fetched server side, we can now run this server side check to see if it's in the user's bookshelf or not
  // using our new Data Access Layer function! Which will be passed as a new prop to the client component
  const isAlreadyInBookshelf = await checkBookInBookshelf(id);
  const user = await getCurrentUser();

  // Intentionally not awaited! It's fire-and-forget so it doesn't slow down page rendering.
  if (isAlreadyInBookshelf) {
    backfillPageCounts(id, book.page_count_estimate, book.page_count_exact ?? null);

    // We *only* call getStoredPageCounts to extract from the database if at least one of the two API values are missing!
    if (!book.page_count_estimate || !book.page_count_exact) {
      const storedCounts = await getStoredPageCounts(id);
      if (storedCounts) {
        if (!book.page_count_estimate && storedCounts.page_count_estimate) {
          book.page_count_estimate = storedCounts.page_count_estimate;
        }
        if (!book.page_count_exact && storedCounts.page_count_exact) {
          book.page_count_exact = storedCounts.page_count_exact;
        }
      }
    }

    const storedEditorial = await getStoredBookEditorial(id);
    if (storedEditorial) {
      if (storedEditorial.first_publish_year != null) {
        book.first_publish_year = storedEditorial.first_publish_year;
      }
      book.original_year = storedEditorial.original_year;
      book.display_title = storedEditorial.display_title;
      book.display_author = storedEditorial.display_author;
    }
  }

  if (canonical) {
    if (canonical.display_title) book.display_title = canonical.display_title;
    if (canonical.display_author) book.display_author = canonical.display_author;
    if (canonical.original_year != null) book.original_year = canonical.original_year;
  }

  // Fallback if the API returns nothing
  if (!book) {
    return (
      <main className="min-h-screen p-8 max-w-5xl mx-auto flex items-center justify-center">
        <p className="font-sans text-[#5C613E]">Work not found in the archives.</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-8 max-w-6xl mx-auto">
      {/* Still using this Client Component here! */}
      <BackButton />
      
      {/* But now instead of a massive render return statement with HTML and CSS, it's all outsourced to the BookDetailsClient Client Component!*/}
      <BookDetailsClient 
        book={book} 
        isAlreadyInBookshelf={isAlreadyInBookshelf}
        isSignedIn={!!user}
      />
    </main>
  )
};