'use client'

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { type BookshelfItem, Edition, Tag } from '@/lib/types';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import StarRating from './StarRating';
import StatusDropdown from './StatusDropdown';
import RecommendationContextSection from './RecommendationContextSection';
import ReviewSection from './ReviewSection';
import JourneyTimeline from './JourneyTimeline';
import EditionSwitcherModal from '../shared/EditionSwitcherModal';
import TagSection from './TagSection';
import { SWIPE_THRESHOLD_PX } from '@/lib/constants';
import { formatFirstLastAuthors } from '@/lib/formatAuthor';

interface BookDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  book: BookshelfItem | null;
  allUserTags: Tag[];
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  readOnly?: boolean;
}

// Read-only shelves need a label for every status, including Intend to Read, Read, and Dropped.
const STATUS_LABELS: Record<number, string> = {
  1: 'Intend to Read',
  2: 'Currently Reading',
  3: 'Read',
  4: 'Dropped',
  5: 'On Hold',
};

export default function BookDetailsModal({ isOpen, onClose, book, allUserTags, onPrev, onNext, hasPrev, hasNext, readOnly = false }: BookDetailsModalProps) {
  // Edition Switching state
  const [isEditionModalOpen, setIsEditionModalOpen] = useState(false);
  const [isUpdatingEdition, setIsUpdatingEdition] = useState(false);

  // Bookshelf item deletion state
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const confirmTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (confirmDelete) {
      confirmTimeoutRef.current = setTimeout(() => setConfirmDelete(false), 3000);
      return () => { if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current); };
    }
  }, [confirmDelete]);

  // New state for tracking image loading errors
  const [imageFailed, setImageFailed] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Our new useEscapeKey custom hook! Simply listens for changes in the isOpen state
  useEscapeKey(onClose, isOpen);

  // Simple useEffect and no custom hook for the left/right keyboard key since this is the 
  // only place in the app it is used. For now!
  useEffect(() => {
    if (!isOpen) return;
    const handleArrowKeys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
      if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      else if (e.key === 'ArrowRight' && hasNext) onNext();
    };
    document.addEventListener('keydown', handleArrowKeys);
    return () => document.removeEventListener('keydown', handleArrowKeys);
  }, [isOpen, hasPrev, hasNext, onPrev, onNext]);

  const router = useRouter(); // For router.refresh()! Also needs to placed here; hooks must be called before any if statements! I didn't know this!

  if (!isOpen || !book) return null;

  const displayTitle = book.display_title ?? book.title;
  const displayAuthor = formatFirstLastAuthors(book.display_author ?? book.author);
  const displayYear = book.original_year ?? book.first_publish_year;

  // I'm saving the swipe mechanics deep dive for another day. 
  // For now, I will allow myself the luxury of "I don't know how, but it works"
  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) {
      if (hasNext) onNext();
    } else {
      if (hasPrev) onPrev();
    }
  };

  // The function to talk to our newly created user rating PATCH route
  const handleRatingUpdate = async (newRating: number | null) => {
    try {
      const res = await fetch('/api/bookshelf', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookshelf_item_id: book.bookshelf_item_id,
          user_rating: newRating
        })
      });

      if (!res.ok) throw new Error("Failed to update rating");

      // Tell Next.js to re-fetch the server component data so that the grid updates instantly!
      router.refresh();
    } catch (error) {
      console.error(error);
      alert("Failed to save rating. Please try again.");
    }
  };

  // And another one to handle status updates!
  const handleStatusUpdate = async (newStatusId: number) => {
    try {
      const res = await fetch('/api/bookshelf', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookshelf_item_id: book.bookshelf_item_id,
          status_id: newStatusId
        })
      });

      if (!res.ok) throw new Error("Failed to update status");

      router.refresh();
    } catch (error) {
      console.error(error);
      alert("Failed to update status. Please try again.");
    }
  };

  // Handle selecting a new edition for a book already on the bookshelf
  const handleEditionSelect = async (edition: Edition) => {
    setIsUpdatingEdition(true);
    try {
      // Upsert the new edition into our local Book table
      const bookRes = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: edition.title,
          author: book.author,
          external_provider: 'Open Library',
          external_id: edition.id,
          page_count: edition.page_count,
          cover_image_url: edition.cover_image_url,
        }),
      });

      if (!bookRes.ok) throw new Error("Failed to upsert selected edition");
      const bookData = await bookRes.json();
      const newBookId = bookData.data.id;

      // Update the Bookshelf_Item to point to the new local book_id
      const shelfRes = await fetch('/api/bookshelf', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookshelf_item_id: book.bookshelf_item_id,
          book_id: newBookId,
        }),
      });

      if (!shelfRes.ok) throw new Error("Failed to update bookshelf item edition");

      // And finally close modal and refresh server state with router.refresh()!
      setIsEditionModalOpen(false);
      setImageFailed(false); // Put here rather than in a useEffect which is considered an "anti-pattern" in React. This touches upon a the "Cascading Render" error, which I wanna make a deep dive on. But not now. Dr. Oak Principle; "There's a time and place for everything"

      router.refresh();
    } catch (error) {
      console.error("Error switching edition on bookshelf:", error);
      alert("Failed to switch edition. Please try again.");
    } finally {
      setIsUpdatingEdition(false);
    }
  };

  // Our Safety Net: Helper boolean to determine if there is connected data that will prevent the book from being able to be deleted
  const hasConnectedData =
    book.user_rating !== null ||
    (book.review !== null && book.review.trim() !== '') ||
    (book.journeys && book.journeys.length > 0) ||
    (book.recommendation_context && book.recommendation_context.length > 0);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch('/api/bookshelf', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookshelf_item_id: book.bookshelf_item_id })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to remove book");
      }

      // Close the modal and let the server seed the updated UI
      onClose();
      router.refresh();
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "Failed to remove book. Please try again.");
    } finally {
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C302E]/40 backdrop-blur-sm p-4">
        <div className="relative w-full max-w-4xl">
          {hasPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous book"
              className="hidden md:flex absolute top-1/2 -translate-y-1/2 -left-9 w-9 h-36 items-center justify-center rounded-l-xl rounded-r-none border-y border-l border-[#E5E0D8] bg-[#FCF9F2] shadow-sm text-[#424B2E] hover:text-[#2C302E] transition-colors"
            >
              <svg className="h-14 w-auto" fill="none" stroke="currentColor" viewBox="0 0 12 44"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 3 L3 22 L10 41" /></svg>
            </button>
          )}
          {hasNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label="Next book"
              className="hidden md:flex absolute top-1/2 -translate-y-1/2 -right-9 w-9 h-36 items-center justify-center rounded-r-xl rounded-l-none border-y border-r border-[#E5E0D8] bg-[#FCF9F2] shadow-sm text-[#424B2E] hover:text-[#2C302E] transition-colors"
            >
              <svg className="h-14 w-auto" fill="none" stroke="currentColor" viewBox="0 0 12 44"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2 3 L9 22 L2 41" /></svg>
            </button>
          )}
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="w-full bg-[#FCF9F2] rounded-lg shadow-xl flex flex-col max-h-[90vh] overflow-hidden border border-[#E5E0D8]"
          >

          {/* HEADER: Cover, Title, Status, & Rating */}
          <div className="flex gap-4 md:gap-6 p-5 md:p-8 border-b border-[#E5E0D8] bg-white relative shrink-0">
            <button onClick={onClose} className="absolute top-4 right-4 md:top-6 md:right-6 text-[#5C613E] hover:text-[#2C302E] transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>

            {/* Miniature Cover */}
            <Link href={`/book/${book.external_id}`} className="shrink-0 self-start">
              <div className="relative w-28 aspect-2/3 md:w-24 md:aspect-auto md:h-36 rounded shadow-sm border border-[#E5E0D8] overflow-hidden bg-[#EFEBE1]/50">
                {/* UPDATED: The Image Fallback Logic */}
                {(book.custom_cover_url || book.cover_image_url) && !imageFailed ? (
                  <>
                    <div className="absolute inset-0 skeleton-shimmer" />
                    <Image
                      src={book.custom_cover_url || book.cover_image_url!}
                      alt={book.title}
                      fill
                      sizes='96px' // To silence "[browser] Image with src "https://covers.openlibrary.org/b/id/10590366-L.jpg" has "fill" but is missing "sizes" prop. Please add it to improve page performance." warning
                      loading="eager"
                      fetchPriority="high"
                      className="object-cover"
                      onError={() => setImageFailed(true)}
                    />
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center">
                    <span className="font-heading text-[#2C302E] text-[10px] leading-tight line-clamp-3">{displayTitle}</span>
                  </div>
                )}
              </div>
            </Link>


            {/* Core Metadata */}
            <div className="flex flex-col justify-center flex-1 min-w-0">
              <h2 className="font-heading text-2xl md:text-3xl text-[#2C302E] leading-tight mb-1">{displayTitle}</h2>
              <div className="flex flex-wrap items-center gap-2 text-sm font-sans text-[#5C613E] mb-3 md:mb-6">
                <span>{displayAuthor.split(';')[0].trim()}</span>
                {displayYear && (
                  <>
                    <span className="opacity-50">•</span>
                    <span>{displayYear < 0 ? `${Math.abs(displayYear)} BCE` : displayYear}</span>
                  </>
                )}
                {(book.page_count_estimate || book.page_count_exact) && (
                  <>
                    <span className="opacity-50">•</span>
                    <span>ca {book.page_count_estimate || Math.max(50, Math.round((book.page_count_exact ?? 0) / 50) * 50)} pages</span>
                  </>
                )}
              </div>

              {/* SWITCH EDITION BUTTON FOR THE BOOKSHELF UI */}
              {!readOnly && (
                <div className="mb-4">
                  <button
                    type="button"
                    onClick={() => setIsEditionModalOpen(true)}
                    disabled={isUpdatingEdition}
                    className="text-[#424B2E] font-medium underline underline-offset-4 decoration-[#424B2E]/30 hover:decoration-[#424B2E] hover:text-[#2C302E] transition-colors text-xs tracking-wide uppercase disabled:opacity-50"
                  >
                    {isUpdatingEdition ? "Switching..." : "Switch Edition"}
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
                {/* READ STATUS (Now conditional! Only show it if Read Status is "Intend", "Read", or "Dropped". Not "Currently Reading") */}
                <div className="md:pl-4 md:border-l border-[#E5E0D8] flex items-center">
                  {readOnly || Number(book.status_id) === 2 || Number(book.status_id) === 5 ? (
                    <span className="font-sans text-[10px] font-bold uppercase tracking-widest text-[#424B2E] bg-[#EFEBE1]/50 px-3 py-1.5 rounded border border-[#E5E0D8]">
                      {STATUS_LABELS[Number(book.status_id)] ?? 'Intend to Read'}
                    </span>
                  ) : (
                    <StatusDropdown currentStatusId={book.status_id} onStatusChange={handleStatusUpdate} />
                  )}
                </div>

                {/* USER RATINGS COMPONENT */}
                <div className="md:pl-4 md:border-l border-[#E5E0D8]">
                  <StarRating initialRating={book.user_rating} onRate={handleRatingUpdate} readOnly={readOnly} />
                </div>
              </div>
            </div>
          </div>

          {/* BODY: Scrollable content area */}
          <div className="flex-1 overflow-y-auto p-5 md:p-8 flex flex-col gap-10">

            {/* RECOMMENDATION CONTEXT */}
            <RecommendationContextSection bookshelfItemId={book.bookshelf_item_id} existingRecs={book.recommendation_context} readOnly={readOnly} />

            {/* USER REVIEW */}
            <ReviewSection bookshelfItemId={book.bookshelf_item_id} initialReview={book.review} readOnly={readOnly} />

            {/* JOURNEYS TIMELINE */}
            <section>
              <h3 className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[#5C613E] mb-3">Reading Journeys</h3>
              <JourneyTimeline 
                bookshelfItemId={book.bookshelf_item_id} 
                journeys={book.journeys} 
                statusId={book.status_id} // New prop in order to generate the new "JOURNEY ON HOLD" and "JOURNEY ENDED" statuses
                readOnly={readOnly}
              />
            </section>

            {/* TAGS */}
            <TagSection
              bookshelfItemId={book.bookshelf_item_id}
              existingTags={book.tags}
              allUserTags={allUserTags}
              readOnly={readOnly}
            />

            {/* The Deletion Zone at the very bottom */}
            {!readOnly && (
            <div className="mt-2 pt-8 border-t border-[#E5E0D8] flex flex-col items-end">
              <div className="flex flex-col items-end">
                <button
                  type="button"
                  disabled={isDeleting || hasConnectedData}
                  onClick={() => {
                    if (!confirmDelete) {
                      setConfirmDelete(true);
                    } else {
                      handleDelete();
                    }
                  }}
                  onMouseLeave={() => setConfirmDelete(false)}
                  onBlur={() => setConfirmDelete(false)}
                  title={hasConnectedData ? "Clear all connected data to remove this book" : "Remove from Bookshelf"}
                  className={`px-4 py-2 text-[10px] font-sans font-bold uppercase tracking-widest rounded transition-all ${hasConnectedData
                    ? 'text-[#8C3A3A]/30 cursor-not-allowed'
                    : confirmDelete
                      ? 'bg-[#8C3A3A] text-white shadow-sm'
                      : 'text-[#8C3A3A]/70 hover:text-[#8C3A3A] hover:bg-[#8C3A3A]/10'
                    } disabled:opacity-50`}
                >
                  {isDeleting
                    ? 'Removing...'
                    : confirmDelete
                      ? 'Confirm Removal?'
                      : 'Remove from Bookshelf'}
                </button>

                {/* The Safety Net Label */}
                {hasConnectedData && (
                  <span className="text-[11px] font-serif italic text-[#8C3A3A]/60 mt-2 max-w-xs text-right pr-1">
                    *Clear all connected data (reviews, ratings, journeys, recommendations) to remove this book from your Bookshelf.
                  </span>
                )}
              </div>
            </div>
            )}

          </div>
        </div>
        </div>
      </div>

      {/* EDITION SWITCHER MODAL FOR BOOKSHELF */}
      {!readOnly && (
        <EditionSwitcherModal
          isOpen={isEditionModalOpen}
          onClose={() => setIsEditionModalOpen(false)}
          workId={book.external_id as string} // Automatically handles Work IDs or Edition IDs via Option B!
          currentEditionId={book.external_id}
          onSelectEdition={handleEditionSelect}
          bookshelfItemId={book.bookshelf_item_id}
          onCoverUploaded={() => router.refresh()}
        />
      )}
    </>
  )
};