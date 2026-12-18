'use client'

import { useState, useRef, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom'; // createPortal!! I used this once for a school group project :D https://github.com/ElliotPa1m/frontendramverk-grupp-1/blob/main/src/components/Modals/ConfirmDeletionModal.jsx and https://github.com/ElliotPa1m/frontendramverk-grupp-1/blob/main/src/components/Modals/EditRecipeModal.jsx
import Link from 'next/link';
import Image from 'next/image';
import { type TrackBook } from '@/lib/types';
import { useRouter } from 'next/navigation';

// Intended behavior: We will have an input field that the user interacts with on a card when they hover over it with the mouse. This
// could potentially introduce a UX nightmare: the user inputs their current_page integer. They accidentally move the mouse away from the
// card. They hover over the card again. Their input is gone. 
// To be fair, a current_page integer is a super small inconvenience to enter again - it would be much worse if they had written their raw 
// thoughts for a notes input (I'll tackle that later) - but built up and accumulated, this micro frustration would build up into the user 
// not wanting to use the product at all anymore. 
// The solution: 
// * If they hover over the card and *don't* click on the input field to interact with it, there is no noticeable difference to
//   what we already have. 
// * If they hover over the card and *do* click on the input field to interact with it, the hover locks into place and it *does not unlock
// until the user either:
//    1. clicks "UPDATE PROGRESS" or press Enter (commit)
//    2. or remove their input and click away    (cancel)

// With this new input, the "FINISH BOOK" button is also not a button anymore, it is de-prioritized as a secondary action so that the user 
// doesn't accidentally finishes the book. A significant milestone in a reading journey should never share equal visual weight with a routine 
// Tuesday evening page update!
interface ReadingTrackCardProps {
  book: TrackBook;
  isCurrentlyReading: boolean;
  onFinishBook: (e: React.MouseEvent) => void;
  onShelveBook: (e: React.MouseEvent) => void;
  isFinishing: boolean;

  // New props for the [START READING] button only visible onHover when the Currently Reading slot is empty
  canPromoteDirectly: boolean;
  onPromoteToCurrentlyReading: () => void;
}

export default function ReadingTrackCard({ book, isCurrentlyReading, onFinishBook, onShelveBook, isFinishing, canPromoteDirectly, onPromoteToCurrentlyReading }: ReadingTrackCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUnassigning, setIsUnassigning] = useState(false);
  const [showNotesPrompt, setShowNotesPrompt] = useState(false);
  const [showNotesInput, setShowNotesInput] = useState(false);
  const [progressNotes, setProgressNotes] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [savedJourneyId, setSavedJourneyId] = useState<string | null>(null);
  const [savedPage, setSavedPage] = useState<number>(0);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [showExpandedNotes, setShowExpandedNotes] = useState(false);
  const cursorPositionRef = useRef<number>(0);
  const inlineTextareaRef = useRef<HTMLTextAreaElement>(null);

  const modalTextareaRef = useCallback((node: HTMLTextAreaElement | null) => {
    if (node) {
      const pos = cursorPositionRef.current;
      node.focus();
      node.setSelectionRange(pos, pos);
    }
  }, []);

  // This was an unexpected UX obstacle; it needs to be able to be an empty string! Otherwise, when we remove all our input, it defaults to 0 
  // and self-inserts this. If we remove 49 in order to write 56 real quick, it wouldn't become 56, it would become 056. This would drive
  // people insane over time haha
  const [pageInput, setPageInput] = useState<number | string>(book.current_page || 0);

  // `router.refresh()` is not enough to keep Reading Session and Reading Tracks in sync! (Issue #352)
  // To rewrite React state we need the router.refresh() *AND* this new useEffect()
  // Runs on the Reading Track Page (Home Page) when `book.current_page` is updated from any external update, the most prevalent
  // example being a Reading Session finished via the modal from the same page
  useEffect(() => {
    setPageInput(book.current_page || 0);
  }, [book.current_page]);

  // UPDATED: Cascade through the hierarchy of truth
  const total = book.custom_page_count || book.page_count_exact || book.page_count_estimate || 0;

  // Instead of calculating the progress bar's width based on the live keystrokes (pageInput), we calculate it using the static truth passed down 
  // from the server (book.current_page). It will only visually snap into place after the router.refresh() brings down the new data
  const percentage = total > 0 ? Math.min(100, Math.round(((book.current_page || 0) / total) * 100)) : 0;

  // Our core logic: The overlay is visible if the mouse is over it, OR if the user has clicked the input.
  const showOverlay = isHovered || isLocked || showNotesInput || showNotesPrompt || showConfirmation;

  const router = useRouter();

  async function handleSaveNotes() {
    if (!progressNotes.trim() || !savedJourneyId) return;

    setIsSavingNotes(true);
    try {
      const res = await fetch('/api/log-posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reading_journey_id: savedJourneyId,
          notes: progressNotes.trim(),
          note_type: 'progress',
          pages_read: savedPage,
        }),
      });

      if (!res.ok) throw new Error('Failed to save notes');

      setShowNotesInput(false);
      setShowNotesPrompt(false);
      setProgressNotes('');
      setSavedJourneyId(null);
      setShowConfirmation(true);
      setTimeout(() => setShowConfirmation(false), 2000);
      router.refresh();
    } catch (error) {
      console.error(error);
      alert('Failed to save notes. Please try again.');
    } finally {
      setIsSavingNotes(false);
    }
  }

  async function handleUpdateProgress(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsUpdating(true);
    setShowNotesPrompt(false);
    setShowNotesInput(false);
    setProgressNotes('');

    // Safety fallback: if they submit an empty string, save it as 0
    const finalPageToSave = pageInput === '' ? 0 : Number(pageInput);

    try {
      const res = await fetch('/api/journey', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookshelf_item_id: book.bookshelf_item_id,
          current_page: finalPageToSave
        })
      });

      if (!res.ok) {
        throw new Error("Failed to update progress");
      }

      const data = await res.json();
      setSavedJourneyId(data.data.id);
      setSavedPage(finalPageToSave);
      setIsLocked(false);
      setShowNotesPrompt(true);
      router.refresh();
    } catch (error) {
      console.error("Error saving progress:", error);
      // Escape hatch: If the network fails, revert the input back to the database truth
      setPageInput(book.current_page || 0);
      alert("Failed to save progress. Please try again.");
    } finally {
      // Always unlock the button, whether the fetch succeeded or failed!
      setIsUpdating(false);
    }
  }

  return (
    <div
      // The CSS hover scaling is conditional and based on whether or not we show the overlay
      // It shrinks back to regular size only on commit or cancel
      className={`group relative block w-full aspect-2/3 rounded-md border border-[#E5E0D8] bg-[#FCF9F2] origin-bottom transition-all duration-300 ${isCurrentlyReading
        ? (showOverlay ? 'md:scale-112 z-30 shadow-2xl cursor-default' : 'scale-100 z-10 shadow-sm cursor-default')
        : 'hover:scale-106 hover:border-[#5C613E] hover:shadow-md hover:z-20 transition-all z-10' // hover:scale-106 and hover:z-20 added here
        }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        if (!isLocked && !showNotesInput) {
          setShowNotesPrompt(false);
          setSavedJourneyId(null);
          setShowConfirmation(false);
        }
      }}
    >
      {/* COVER IMAGE (Remains a link only if NOT currently reading, or if the overlay is hidden) */}
      <Link
        href={`/book/${book.external_id || book.book_id}`}
        className={`absolute inset-0 ${showOverlay ? 'pointer-events-none' : ''}`} // Disable link clicks when overlay is active
        onClick={(isCurrentlyReading || canPromoteDirectly) && !showOverlay ? (e: React.MouseEvent) => {
          e.preventDefault();
          setIsHovered(true);
        } : undefined}
      >
        {(book.custom_cover_url || book.cover_image_url) ? (
          <>
            <div className="absolute inset-0 skeleton-shimmer" />
            <Image
              src={book.custom_cover_url || book.cover_image_url!}
              alt={`Cover of ${book.title}`}
              fill
              sizes="(max-width: 768px) 50vw, 15vw"
              // priority={true}
              loading="eager"
              fetchPriority="high" // The `priority`property has been deprecated! These two lines replaces it
              className="object-cover w-full h-full transition-transform duration-500" // group-hover:scale-105 removed from here to avoid double-scaling
            />
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-[#EFEBE1]/50 border-4 border-transparent group-hover:border-white/20 transition-all">
            <h3 className="font-heading text-base text-[#2C302E] leading-tight line-clamp-3 mb-2">{book.title}</h3>
            <p className="font-sans text-[10px] text-[#5C613E] line-clamp-2">{book.author.split(';')[0].trim()}</p>
          </div>
        )}
      </Link>

      {/* HOVER OVERLAY (ONLY FOR SLOT 1) */}
      {isCurrentlyReading && (
        <div className={`absolute inset-0 bg-[#2C302E]/90 flex flex-col p-4 transition-all duration-300 ${showOverlay ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
          }`}>

          {/* Mobile dismiss button — on desktop, moving the mouse away handles this */}
          <button
            type="button"
            onClick={() => {
              setIsHovered(false);
              setIsLocked(false);
              setPageInput(book.current_page || 0);
              setShowNotesPrompt(false);
              setShowNotesInput(false);
              setProgressNotes('');
              setSavedJourneyId(null);
              setShowConfirmation(false);
            }}
            className="md:hidden absolute top-2 right-2 h-7 w-7 rounded-full bg-[#FCF9F2]/10 flex items-center justify-center text-[#FCF9F2]/60 active:text-[#FCF9F2] active:bg-[#FCF9F2]/20 transition-colors pointer-events-auto"
            aria-label="Dismiss"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <form onSubmit={handleUpdateProgress} className="flex flex-col items-center justify-center my-auto w-full">
            <span className="text-[10px] font-sans tracking-widest text-[#FCF9F2]/60 uppercase mb-2">
              Progress
            </span>

            {/* COMPACT INLINE INPUT */}
            <div className="flex items-center gap-2 text-[#FCF9F2] font-serif text-xl mb-4">
              <input
                type="number"
                value={pageInput}
                // Check if the input is completely empty before converting to a Number
                onChange={(e) => setPageInput(e.target.value === '' ? '' : Number(e.target.value))}
                onFocus={() => setIsLocked(true)} // Drop the anchor
                onBlur={(e) => {
                  // Escape Hatch: If they click away to somewhere OUTSIDE this specific form
                  if (!e.currentTarget.form?.contains(e.relatedTarget as Node)) {
                    setIsLocked(false); // Lift the anchor
                    setPageInput(book.current_page || 0); // Revert their aborted typing to the DB truth
                  }
                }}
                className="w-14 bg-transparent border-b border-[#FCF9F2]/40 text-center font-sans focus:outline-none focus:border-[#FCF9F2] py-0.5 pointer-events-auto"
                min={0}
                // "If we know the exact length of the book, stop them from typing a page number higher than that. But if we don't know the length, just set the ceiling to an 
                // absurdly high number so the input doesn't break."
                // UPDATED: Use our calculated total, or fallback to 9999 if it's 0
                  max={total > 0 ? total : 9999}
              />
              <span className="opacity-40 font-sans text-sm">/</span>
              <span className="text-sm font-sans text-[#FCF9F2]/80">{total > 0 ? total : '?'}</span>
            </div>

            {/* PROGRESS BAR */}
            <div className="w-full h-1 bg-white/20 rounded-full mb-6 overflow-hidden">
              <div
                className="h-full bg-[#EFEBE1] rounded-full transition-all duration-1000 ease-out"
                style={{ width: `${percentage}%` }}
              ></div>
            </div>

            {/* PRIMARY COMPACT ACTION */}
            <button
              type="submit"
              disabled={isUpdating}
              className="w-full bg-[#FCF9F2] text-[#2C302E] font-sans text-xs font-bold tracking-wider uppercase py-2.5 rounded hover:bg-[#E5E0D8] hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 active:scale-95 transition-all duration-200 shadow-sm pointer-events-auto disabled:opacity-70 disabled:cursor-wait disabled:hover:translate-y-0 disabled:active:scale-100"
            >
              {isUpdating ? "Saving..." : "Update"}
            </button>
          </form>

          {/* CONFIRMATION — appears briefly after a thought is saved */}
          {showConfirmation && (
            <p className="text-[13px] font-serif text-[#FCF9F2]/90 mt-2 text-center animate-in fade-in duration-500">
              Thought captured ✦
            </p>
          )}

          {/* NOTES PROMPT — appears after successful page update */}
          {showNotesPrompt && !showNotesInput && !showConfirmation && (
            <button
              type="button"
              onClick={() => {
                setShowNotesInput(true);
                setShowNotesPrompt(false);
              }}
              className="text-[13px] font-serif italic text-[#FCF9F2]/90 hover:underline transition-all pointer-events-auto mt-2 animate-in fade-in duration-500"
            >
              Capture a thought
            </button>
          )}

          {/* NOTES INPUT — expands when prompt is clicked */}
          {showNotesInput && (
            <div className="flex w-full flex-col gap-2 mt-3 animate-in fade-in slide-in-from-top-2 duration-300 pointer-events-auto">
              <div className="relative">
                <textarea
                  ref={inlineTextareaRef}
                  rows={3}
                  value={progressNotes}
                  onChange={(e) => setProgressNotes(e.target.value)}
                  autoFocus={!showExpandedNotes}
                  placeholder="What struck you in these pages?"
                  className="w-full bg-[#FCF9F2]/10 border border-[#FCF9F2]/20 rounded p-2 pr-7 font-serif text-xs text-[#FCF9F2] placeholder:text-[#FCF9F2]/30 outline-none focus:border-[#FCF9F2]/40 resize-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    cursorPositionRef.current = inlineTextareaRef.current?.selectionStart ?? progressNotes.length;
                    setShowExpandedNotes(true);
                  }}
                  className="absolute top-1.5 right-1.5 p-1 rounded text-[#FCF9F2]/30 hover:text-[#FCF9F2]/70 hover:bg-[#FCF9F2]/10 transition-colors"
                  title="Expand"
                >
                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h6m0 0v6m0-6L14 10M9 21H3m0 0v-6m0 6l7-7" />
                  </svg>
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  disabled={!progressNotes.trim() || isSavingNotes}
                  className="flex-1 bg-[#FCF9F2] text-[#2C302E] font-sans text-[10px] font-bold tracking-wider uppercase py-1.5 rounded disabled:opacity-50 hover:bg-[#E5E0D8] transition-colors shadow-sm"
                >
                  {isSavingNotes ? "Saving..." : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNotesInput(false);
                    setProgressNotes('');
                    setSavedJourneyId(null);
                  }}
                  className="flex-1 text-[#FCF9F2]/50 font-sans text-[10px] font-bold tracking-wider uppercase py-1.5 rounded hover:text-[#FCF9F2] hover:bg-[#FCF9F2]/10 transition-colors"
                >
                  Skip
                </button>
              </div>
            </div>
          )}

          {/* BOTTOM ACTIONS CONTAINER — hidden when notes input is expanded */}
          {!showNotesInput && (
            <div className="mt-auto w-full flex flex-col items-center pt-3 border-t border-[#FCF9F2]/10 gap-2">

              {/* SECONDARY DE-PRIORITIZED ACTION */}
              <button
                type="button"
                className="flex items-center justify-center gap-1.5 text-[9px] font-sans font-semibold tracking-widest text-[#FCF9F2] border border-[#FCF9F2]/30 px-4 py-1.5 rounded-full hover:bg-[#FCF9F2] hover:text-[#2C302E] transition-all duration-300 pointer-events-auto"
                onClick={onFinishBook}
                disabled={isFinishing}
              >
                {isFinishing ? "FINISHING..." : "✦ FINISH BOOK"}
              </button>

              {/* TERTIARY ACTION: Shelve For Now */}
              <button
                type="button"
                className="text-[8px] font-sans font-semibold tracking-widest text-[#FCF9F2]/50 hover:text-[#FCF9F2] hover:bg-[#FCF9F2]/10 px-3 py-1 rounded-full transition-all duration-300 pointer-events-auto"
                onClick={onShelveBook}
              >
                SHELVE FOR NOW
              </button>

            </div>
          )}

        </div>
      )}

      {/* NEW: SLOT 2 HOVER OVERLAY (Promote to Currently Reading) */}
      {!isCurrentlyReading && canPromoteDirectly && (
        <div className={`absolute inset-0 bg-[#2C302E]/80 flex items-center justify-center rounded-md transition-all duration-300 z-10 ${showOverlay ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
          <button
            type="button"
            onClick={() => {
              setIsHovered(false);
            }}
            className="md:hidden absolute top-2 right-2 h-7 w-7 rounded-full bg-[#FCF9F2]/10 flex items-center justify-center text-[#FCF9F2]/60 active:text-[#FCF9F2] active:bg-[#FCF9F2]/20 transition-colors"
            aria-label="Dismiss"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onPromoteToCurrentlyReading();
            }}
            className="bg-[#FCF9F2] text-[#2C302E] font-sans text-[10px] font-bold tracking-widest uppercase px-5 py-2.5 rounded hover:bg-[#EFEBE1] hover:scale-105 active:scale-95 transition-all shadow-sm"
          >
            Start Reading
          </button>
        </div>
      )}

      {/* SLOT 2 UNASSIGN BUTTON (The Hover 'X') */}
      {!isCurrentlyReading && (
        <button
          type="button"
          disabled={isUnassigning}
          onClick={async (e) => {
            e.preventDefault(); // Stop the user from navigating to the book page!
            e.stopPropagation(); // Stop event bubbling

            if (isUnassigning) return; // Prevent double-clicks

            setIsUnassigning(true);

            try {
              const res = await fetch('/api/tracks/unassign', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  track_id: book.track_id, // Passed down via the TrackBook prop
                  slot_id: 2
                })
              });

              if (!res.ok) {
                throw new Error("Failed to unassign book");
              }

              router.refresh(); // The "magic" graceful Next.js refresh that we've used a lot in the codebase now! 
            } catch (error) {
              console.error("Failed to unassign:", error);
              // Only release the lock if it fails so the user can try again. 
              // If it succeeds, the component will unmount anyway when the refresh hits.
              setIsUnassigning(false);
            }
          }}
          className={`absolute top-2 right-2 z-20 flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-sm transition-all duration-300 shadow-sm
      ${isUnassigning
              ? "opacity-100 scale-90 bg-[#8C3A3A]/80 cursor-wait text-[#FCF9F2]"
              : "md:opacity-0 bg-[#2C302E]/60 text-[#FCF9F2] hover:bg-[#8C3A3A] hover:scale-110 md:group-hover:opacity-100"
            }
    `}
          title="Remove from track"
        >
          {isUnassigning ? (
            // A subtle pulsing dot to respect for labor illusion while we wait for the database
            <span className="h-3.5 w-3.5 animate-pulse rounded-full bg-[#FCF9F2]" />
          ) : (
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          )}
        </button>
      )}

      {showExpandedNotes && createPortal(
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowExpandedNotes(false);
          }}
        >
          <div className="bg-[#FCF9F2] rounded-lg shadow-2xl w-full max-w-lg flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 pt-5 pb-3">
              <div>
                <span className="text-[10px] font-sans tracking-widest text-[#5C613E]/60 uppercase">Capture a thought</span>
                <p className="font-heading text-base text-[#2C302E] mt-0.5">{book.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowExpandedNotes(false)}
                className="p-1.5 rounded-full text-[#5C613E]/50 hover:text-[#2C302E] hover:bg-[#EFEBE1] transition-colors"
                aria-label="Collapse back to card"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="px-6 pb-5 flex flex-col gap-4">
              <textarea
                ref={modalTextareaRef}
                value={progressNotes}
                onChange={(e) => setProgressNotes(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setShowExpandedNotes(false);
                }}
                placeholder="What struck you in these pages?"
                rows={10}
                className="w-full bg-white border border-[#E5E0D8] rounded-md p-4 font-serif text-sm text-[#2C302E] placeholder:text-[#5C613E]/50 outline-none focus:border-[#424B2E] focus:ring-1 focus:ring-[#424B2E] resize-y shadow-sm transition-all"
              />

              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowExpandedNotes(false);
                    setShowNotesInput(false);
                    setProgressNotes('');
                    setSavedJourneyId(null);
                  }}
                  className="px-4 py-2 font-sans text-xs font-bold tracking-wider uppercase text-[#5C613E] hover:text-[#2C302E] hover:bg-[#EFEBE1] rounded transition-colors"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowExpandedNotes(false);
                    handleSaveNotes();
                  }}
                  disabled={!progressNotes.trim() || isSavingNotes}
                  className="px-5 py-2 bg-[#424B2E] text-[#FCF9F2] font-sans text-xs font-bold tracking-wider uppercase rounded hover:bg-[#2C302E] disabled:opacity-50 transition-colors shadow-sm"
                >
                  {isSavingNotes ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
};