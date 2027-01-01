'use client'

import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation'; // For tag update refresh
import Image from 'next/image';
import { type BookshelfItem, Tag } from '@/lib/types';
import BookDetailsModal from './BookDetailsModal';
import { COLLAPSED_TAGS_LIMIT } from '@/lib/constants';
import { parseUTC } from '@/lib/parseUTC';
import { formatStoredAuthors, primaryAuthorName } from '@/lib/formatAuthor';
import ImportGoodreadsSection from '@/components/settings/ImportGoodreadsSection';

interface BookshelfClientProps {
  initialBooks: BookshelfItem[];
  allUserTags: Tag[];
  readOnly?: boolean;
}

const BOOKS_PER_BATCH = 40;

const TABS = [
  { id: 'all', label: 'All Books' },
  { id: '1', label: 'Intend to Read' },
  { id: '5', label: 'On Hold' }, // Id 5 intentionally in the third spot since it's the intuitive place for it! It is quite literally what is between a book we intend to read and what we're currently reading
  { id: '2', label: 'Currently Reading' }, // "Since we don't allow the user to assign Currently Reading from the Bookshelf, there's no reason to show the filter! It's all managed from the Reading Tracks UI!" Fair. But it causes confusion and cognitive dissonance when the math doesn't add up. Plus! Past code ensures that users can't change its "Currently Reading" status from the Bookshelf UI. And even tho "Currently Reading" is now visible as a dynamic Filter Tab, we still can't change Read status to "Currently Reading" from a book in the Bookshelf that is currently not of that status!
  { id: '3', label: 'Read' },
  { id: '4', label: 'Dropped' }
];

const SORT_OPTIONS = [
  { id: 'added-newest', label: 'Date Added (Newest)' },
  { id: 'added-oldest', label: 'Date Added (Oldest)' },
  { id: 'finished-newest', label: 'Date Finished (Newest)' },
  { id: 'finished-oldest', label: 'Date Finished (Oldest)' },
  { id: 'released-newest', label: 'Date Released (Newest)' },
  { id: 'released-oldest', label: 'Date Released (Oldest)' },
  { id: 'title-asc', label: 'Title A → Z' },
  { id: 'title-desc', label: 'Title Z → A' },
  { id: 'author-asc', label: 'Author A → Z' },
  { id: 'author-desc', label: 'Author Z → A' },
  { id: 'rating-desc', label: 'Rating (Highest)' },
  { id: 'rating-asc', label: 'Rating (Lowest)' },
  { id: 'est-page-count-desc', label: 'Estimated Page Count (Highest)' },
  { id: 'est-page-count-asc', label: 'Estimated Page Count (Lowest)' },
  { id: 'closest-finishing', label: 'Closest to Finishing' },
  { id: 'recs-desc', label: 'Most Recommended' },
];

// 3 distinct organic squish shapes
const WAX_SHAPES = [
  "rounded-[45%_55%_32%_68%_/_60%_35%_65%_40%]", // Heavy bottom-right squish
  "rounded-[61%_39%_55%_45%_/_42%_58%_42%_58%]", // Top-left flared
  "rounded-[38%_62%_63%_37%_/_41%_44%_56%_59%]", // Scalloped 5-lobe feel
] as const;

// 4 organic tilt angles
const WAX_ROTATIONS = [
  "-rotate-3",
  "rotate-4",
  "-rotate-6",
  "rotate-2",
] as const;

// NEW: Helper function for sorting titles under the hood. "The Great Gatsby" will sort as "Great Gatsby, The" under G but still show visually in the Bookshelf as "The Great Gatsby"!
const sortTitle = (title: string) => title.replace(/^(The|An|A)\s+/i, '');

// Helper to extract the absolute newest finished_at date from a book's journeys
const getLatestFinishedAt = (book: BookshelfItem): number | null => {
  // Important gatekeeper! If the book isn't explicitly marked as "Read" (status 3), 
  // it shouldn't have a valid finished date for these sorting purposes!
  if (Number(book.status_id) !== 3) return null;

  if (!book.journeys || book.journeys.length === 0) return null;

  let latest = -Infinity // This is the very first time I see the `Infinity` constant!
  for (const journey of book.journeys) {
    if (journey.finished_at) {
      // Use our new dedicated parseUTC helper function instead of a DYI `.replace(' ', 'T')` solution
      const time = parseUTC(journey.finished_at).getTime();
      // By comparing with "negative infinity", we guarantee that the very latest is always chosen
      if (time > latest) {
        latest = time;
      }
    }
  }

  return latest === -Infinity ? null : latest;
};

// We use all the data that the server has already fetched (now including page_count_exact and 
// custom_page_count) to compute everything needed for Closest to Finishing sorting
const IN_PROGRESS_STATUS_IDS = [2, 4, 5];

const isInProgress = (book: BookshelfItem): boolean => IN_PROGRESS_STATUS_IDS.includes(Number(book.status_id));

const getCurrentPage = (book: BookshelfItem): number => {
  if (!book.journeys || book.journeys.length === 0) return 0;
  let latest = book.journeys[0];
  for (const journey of book.journeys) {
    if (journey.iteration >= latest.iteration) latest = journey;
  }
  return latest.current_page ?? 0;
};

const getFinishingRatio = (book: BookshelfItem): number => {
  const total = book.custom_page_count ?? book.page_count_exact ?? book.page_count_estimate ?? 0;
  if (total <= 0) return 0;
  return getCurrentPage(book) / total;
};

export default function BookshelfClient({ initialBooks, allUserTags, readOnly = false }: BookshelfClientProps) {
  const [activeTab, setActiveTab] = useState('all'); // Defaults to 'all', is set to '1', '2', '3', or '4' by the Filtering button onClick
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null); // Updated to just store the Id and not the entire object. See why below

  // State for tracking Open Library image failures
  const [failedImages, setFailedImages] = useState<string[]>([]);

  // New state for the Bookshelf search!
  const [localSearchTerm, setLocalSearchTerm] = useState('');
  const [sortOption, setSortOption] = useState('added-newest');
  const [visibleCount, setVisibleCount] = useState(BOOKS_PER_BATCH);
  const [selectedTags, setSelectedTags] = useState<number[]>([]);
  const [tagsExpanded, setTagsExpanded] = useState(false); // New state for expanding/collapsing

  // New state for editing tags
  const [editingTagId, setEditingTagId] = useState<number | null>(null);
  const [editingTagName, setEditingTagName] = useState('');
  const [confirmDeleteTagId, setConfirmDeleteTagId] = useState<number | null>(null);

  const router = useRouter();

  const isMobile = useSyncExternalStore(
    (callback) => {
      const mql = window.matchMedia('(max-width: 1023px)');
      mql.addEventListener('change', callback);
      return () => mql.removeEventListener('change', callback);
    },
    () => window.matchMedia('(max-width: 1023px)').matches,
    () => false
  );

  // In order to have router.refresh() work properly as intended in the modal, it serves us more to *not* have `books` be a state variable!
  const books = initialBooks;

  // Derive the actual book object on the fly! When router.refresh() brings in new data, this automatically finds the fresh version
  // Essentially another change to have router.refresh() work properly as intended in the model haha!
  const selectedBook = books.find(b => b.bookshelf_item_id === selectedBookId) || null;

  // Filter books based on the active tab. What is ultimately rendered in the return render statement is not `books`, but this filtered
  // `filteredBooks` array!
  // UPDATE: Supercharged to work with the search bar now! The search is *completely client side*, we simply filter the data that we
  // have already fetched server side
  const filteredBooks = books.filter(book => {
    // // The array `.filter()` method takes a boolean condition to do the filtering. Everything that *satisfies* the condition is let 
    // // through by the "gateway filter" condition. If activeTab is 'all', we let the gateway condition be `true`, a condition that *always*
    // // evaluates to.. `true` haha! *All* elements of the array are let through meaning `filteredBooks` is a perfect copy of `books`
    // if (activeTab === 'all') return true;

    // // But only if activeTab is 'all'! Otherwise, we use the more intuitive "gateway filter" condition
    // return book.status_id.toString() === activeTab;

    // -- The new filter logic for the Bookshelf Search --
    // 1. Check the Tab Filter first; very much in line with what we already have in the code above
    if (activeTab !== 'all' && book.status_id.toString() !== activeTab) {
      return false;
    }

    // 2. Filter using the search term in the search bar
    if (localSearchTerm.trim() !== '') {
      const term = localSearchTerm.toLowerCase();

      // Top-level matches
      const matchTitle = book.title.toLowerCase().includes(term) || (book.display_title?.toLowerCase().includes(term) ?? false);
      const shownAuthor = formatStoredAuthors(book.display_author ?? book.author).toLowerCase();
      const matchAuthor = book.author.toLowerCase().includes(term) || (book.display_author?.toLowerCase().includes(term) ?? false) || shownAuthor.includes(term);
      const matchReview = book.review?.toLowerCase().includes(term);

      // Deep dive into Recommendation Contexts
      const matchRecs = book.recommendation_context.some(rec =>
        rec.recommended_by.toLowerCase().includes(term) ||
        rec.notes?.toLowerCase().includes(term)
      );

      // Deep dive into Reading Journeys (Raw Thoughts)
      const matchJourneys = book.journeys.some(j =>
        j.notes?.toLowerCase().includes(term)
      );

      // If it doesn't match ANY of our criteria, filter it out
      if (!matchTitle && !matchAuthor && !matchReview && !matchRecs && !matchJourneys) {
        return false;
      }
    }

    // 3. Filter by selected tags (AND logic: book must have ALL selected tags)
    if (selectedTags.length > 0) {
      const hasAllTags = selectedTags.every(tagId =>
        book.tags.some(t => t.id === tagId)
      );
      if (!hasAllTags) return false;
    }

    // If it passes the tab check, search check, *and* tag check, keep it!
    return true;
  });

  const sortedBooks = [...filteredBooks].sort((a, b) => {
    switch (sortOption) {
      case 'added-newest': return new Date(b.added_at).getTime() - new Date(a.added_at).getTime();
      case 'added-oldest': return new Date(a.added_at).getTime() - new Date(b.added_at).getTime();

      case 'finished-newest': {
        const aTime = getLatestFinishedAt(a);
        const bTime = getLatestFinishedAt(b);
        if (aTime === null && bTime === null) return 0;

        // We want to force nulls to the bottom of the sorted books
        if (aTime === null) return 1;
        if (bTime === null) return -1;

        return bTime - aTime;
      }

      case 'finished-oldest': {
        const aTime = getLatestFinishedAt(a);
        const bTime = getLatestFinishedAt(b);
        if (aTime === null && bTime === null) return 0;

        // We still want to force nulls to the bottom of the sorted books!
        if (aTime === null) return 1;
        if (bTime === null) return -1;

        return aTime - bTime;
      }

      case 'released-newest': {
        const aYear = a.original_year ?? a.first_publish_year;
        const bYear = b.original_year ?? b.first_publish_year;
        if (!aYear && !bYear) return 0;
        if (!aYear) return 1;
        if (!bYear) return -1;
        return bYear - aYear;
      }
      case 'released-oldest': {
        const aYear = a.original_year ?? a.first_publish_year;
        const bYear = b.original_year ?? b.first_publish_year;
        if (!aYear && !bYear) return 0;
        if (!aYear) return 1;
        if (!bYear) return -1;
        return aYear - bYear;
      }

      case 'title-asc': return sortTitle(a.display_title ?? a.title).localeCompare(sortTitle(b.display_title ?? b.title));
      case 'title-desc': return sortTitle(b.display_title ?? b.title).localeCompare(sortTitle(a.display_title ?? a.title));
      case 'author-asc': return formatStoredAuthors(a.display_author ?? a.author).localeCompare(formatStoredAuthors(b.display_author ?? b.author));
      case 'author-desc': return formatStoredAuthors(b.display_author ?? b.author).localeCompare(formatStoredAuthors(a.display_author ?? a.author));
      case 'rating-desc': return (b.user_rating ?? 0) - (a.user_rating ?? 0);
      case 'rating-asc': {
        const aRating = a.user_rating;
        const bRating = b.user_rating;
        if (!aRating && !bRating) return 0;
        if (!aRating) return 1;
        if (!bRating) return -1;
        return aRating - bRating;
      }
      case 'est-page-count-desc': {
        const aCount = a.page_count_estimate;
        const bCount = b.page_count_estimate;
        if (!aCount && !bCount) return 0;
        if (!aCount) return 1;
        if (!bCount) return -1;
        return bCount - aCount;
      }
      case 'est-page-count-asc': {
        const aCount = a.page_count_estimate;
        const bCount = b.page_count_estimate;
        if (!aCount && !bCount) return 0;
        if (!aCount) return 1;
        if (!bCount) return -1;
        return aCount - bCount;
      }
      case 'closest-finishing': {
        const aProg = isInProgress(a);
        const bProg = isInProgress(b);
        if (aProg !== bProg) return aProg ? -1 : 1;
        if (aProg && bProg) return getFinishingRatio(b) - getFinishingRatio(a);
        return new Date(b.added_at).getTime() - new Date(a.added_at).getTime();
      }
      case 'recs-desc': return b.recommendation_context.length - a.recommendation_context.length;
      default: return 0;
    }
  });

  // Let's dive into this and unpack. The key is index based thinking. We start at 0, not 1. Easy to forget haha
  // We let -1 represent both "nothing is selected" and "the selected book isn't in the current filtered/sorted list"
  const currentIndex = selectedBookId
    ? sortedBooks.findIndex(b => b.bookshelf_item_id === selectedBookId)
    : -1;
  const hasPrev = currentIndex > 0; // We start at 0. If we make to the second item at index 1, we are guaranteed to have a previous item!
  const hasNext = currentIndex !== -1 && currentIndex < sortedBooks.length - 1; 

  const goToPrevBook = () => {
    if (!hasPrev) return;
    setSelectedBookId(sortedBooks[currentIndex - 1].bookshelf_item_id);
  };

  // The reason that goToNextBook is longer than goToPrevBook has nothing to do with stepping out of bounds (my 
  // brain goes to checking null pointers when implementing linked lists in C++ many many years ago haha); that's 
  // taken care of by the two symmetrical return statements.
  // The reason has to do with pagination and the rendered window. I can't say that I fully understand it yet. 
  // In Claude's words: "It's that next can walk past the edge of what's currently rendered on screen, which is a 
  // totally separate thing from array bounds." I'll let that marinade and move on
  const goToNextBook = () => {
    if (!hasNext) return;
    const nextIndex = currentIndex + 1;
    setSelectedBookId(sortedBooks[nextIndex].bookshelf_item_id);
    if (nextIndex >= visibleCount) setVisibleCount(prev => Math.max(prev, nextIndex + 1));
  };

  const handleRenameTag = async (tagId: number) => {
    const trimmed = editingTagName.trim();
    if (!trimmed) return;

    try {
      const res = await fetch('/api/tags', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: tagId, name: trimmed }),
      });

      if (!res.ok) throw new Error('Failed to rename tag');

      setEditingTagId(null);
      setEditingTagName('');
      router.refresh();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteTag = async (tagId: number) => {
    try {
      const res = await fetch('/api/tags', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: tagId }),
      });

      if (!res.ok) throw new Error('Failed to delete tag');

      setSelectedTags(prev => prev.filter(id => id !== tagId));
      setConfirmDeleteTagId(null);
      router.refresh();
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* FILTER TABS, SORT & SEARCH */}
      <div className="flex flex-col gap-4 border-b border-[#E5E0D8] pb-4">

        {/* Row 1: Tabs */}
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const count = tab.id === 'all'
              ? books.length
              : books.filter(b => b.status_id.toString() === tab.id).length;
            return (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setVisibleCount(BOOKS_PER_BATCH); }}
                className={`px-4 py-2 rounded-full text-sm font-sans transition-all ${activeTab === tab.id
                  ? 'bg-[#424B2E] text-white shadow-sm'
                  : 'bg-white/50 text-[#5C613E] hover:bg-[#EFEBE1]'
                  }`}
              >
                {tab.label} <span className="opacity-70 text-xs ml-1">({count})</span>
              </button>
            )
          })}
        </div>

        {/* Mobile Tag Filters (below xl only) */}
        {allUserTags.length > 0 && (
          <div className="xl:hidden flex flex-wrap gap-2">
            {(tagsExpanded ? allUserTags : allUserTags.slice(0, COLLAPSED_TAGS_LIMIT)).map(tag => (
              <button
                key={tag.id}
                onClick={() => {
                  setSelectedTags(prev =>
                    prev.includes(tag.id)
                      ? prev.filter(id => id !== tag.id)
                      : [...prev, tag.id]
                  );
                  setVisibleCount(BOOKS_PER_BATCH);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-sans transition-all ${
                  selectedTags.includes(tag.id)
                    ? 'bg-[#424B2E] text-white shadow-sm'
                    : 'bg-white/50 text-[#5C613E] border border-[#E5E0D8] hover:bg-[#EFEBE1]'
                }`}
              >
                {tag.name}
              </button>
            ))}
            {allUserTags.length > COLLAPSED_TAGS_LIMIT && (
              <button
                onClick={() => setTagsExpanded(prev => !prev)}
                className="px-3 py-1.5 text-xs font-sans text-[#5C613E]/70 hover:text-[#5C613E] transition-colors"
              >
                {tagsExpanded ? 'Show fewer' : `+${allUserTags.length - COLLAPSED_TAGS_LIMIT} more`}
              </button>
            )}
            {selectedTags.length > 0 && (
              <button
                onClick={() => { setSelectedTags([]); setVisibleCount(BOOKS_PER_BATCH); }}
                className="basis-full mt-1 text-xs font-sans text-[#8C3A3A] hover:text-[#8C3A3A]/80 transition-colors text-left"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {/* Row 2: Sort + Search (side-by-side on desktop, stacked on mobile) */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <select
            value={sortOption}
            onChange={(e) => { setSortOption(e.target.value); setVisibleCount(BOOKS_PER_BATCH); }}
            className="w-full lg:w-72 bg-white/50 border border-[#E5E0D8] rounded-md px-3 py-2 text-sm font-sans text-[#2C302E] focus:outline-none focus:border-[#424B2E] focus:ring-1 focus:ring-[#424B2E] transition-all shadow-sm cursor-pointer"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>

          <div className="relative flex-1 lg:max-w-lg lg:ml-auto group">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5C613E] opacity-50 group-focus-within:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={localSearchTerm}
              onChange={(e) => { setLocalSearchTerm(e.target.value); setVisibleCount(BOOKS_PER_BATCH); }}
              placeholder={isMobile ? "Search authors, titles, notes etc." : "Search authors, recommendation context, notes etc."}
              className="w-full bg-white/50 border border-[#E5E0D8] rounded-md pl-10 pr-4 py-2 text-sm font-serif text-[#2C302E] placeholder:text-[#5C613E]/50 focus:outline-none focus:border-[#424B2E] focus:ring-1 focus:ring-[#424B2E] transition-all shadow-sm"
            />
            {localSearchTerm && (
              <button
                onClick={() => { setLocalSearchTerm(''); setVisibleCount(BOOKS_PER_BATCH); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C613E]/50 hover:text-[#8C3A3A] transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            )}
          </div>
        </div>

      </div>

      {/* GRID + TAG SIDEBAR */}
      <div className="flex gap-6">
        <div className="flex-1 min-w-0 flex flex-col gap-8">
          {(selectedTags.length > 0 || localSearchTerm.trim() !== '') && (
            <p className="-mt-4 -mb-5 font-sans text-sm text-[#5C613E]/70">
              {filteredBooks.length} {filteredBooks.length === 1 ? 'match' : 'matches'}
            </p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
        {sortedBooks.slice(0, visibleCount).map((book, index) => { // Grab the index for the `priority` property in the Image component (to silence a warning, see below)

          // We now check if this specific book cover has failed
          const hasFailed = failedImages.includes(book.bookshelf_item_id);

          return (
            <div
              key={book.bookshelf_item_id}
              className="flex flex-col gap-3 group cursor-pointer"
              onClick={() => setSelectedBookId(book.bookshelf_item_id)} // Now takes the Id, not the entire object
            >
              {/* Cover */}
              <div className="relative aspect-2/3 rounded-md overflow-hidden border border-[#E5E0D8] hover:border-[#5C613E] hover:shadow-lg transition-all shadow-sm bg-[#FCF9F2]">

                {/* NEW: The Florilegium Wax Seal */}
                {book.horizon_slot && (() => {
                  // Use modulo to cycle through shapes & rotations predictably based on slot number
                  const slotIndex = book.horizon_slot - 1;
                  const shapeClass = WAX_SHAPES[slotIndex % WAX_SHAPES.length];
                  const rotateClass = WAX_ROTATIONS[slotIndex % WAX_ROTATIONS.length];

                  return (
                    <div
                      className={`absolute top-2.5 left-2.5 w-[46px] h-[46px] z-20 flex items-center justify-center group-hover:scale-110 transition-transform duration-500 origin-center ${rotateClass}`}
                      title="Horizon Masterpiece"
                    >
                      {/* 1. The Wax Base - Dynamic organic shape */}
                      <div
                        className={`absolute inset-0 bg-gradient-to-br from-[#9b2a2a] via-[#822424] to-[#521111] ${shapeClass} shadow-[2px_4px_8px_rgba(0,0,0,0.5),_inset_1.5px_1.5px_2px_rgba(255,255,255,0.3),_inset_-3px_-3px_6px_rgba(0,0,0,0.75)]`}
                      />

                      {/* 2. The Specular Sheen - Uses matching shapeClass so highlights line up */}
                      <div
                        className={`absolute inset-0 ${shapeClass} bg-gradient-to-b from-white/15 via-white/5 to-transparent mix-blend-overlay pointer-events-none`}
                      />

                      {/* 3. The Stamped Impression - Fixed circular core */}
                      <div className="absolute inset-[5px] rounded-full bg-gradient-to-br from-[#621616] via-[#7d2020] to-[#8d2424] border border-[#4a1010]/90 shadow-[inset_0_2px_4px_rgba(0,0,0,0.85),_inset_0_-1px_2px_rgba(255,255,255,0.25),_0_1px_2px_rgba(0,0,0,0.3)]" />

                      {/* 4. The Debossed Botanical Engraving (Mimicking the Olive Branch) */}
                      <svg
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        /* 
                          Key Changes for Debossing:
                          1. text-[#380b0b] sets the fill to a very deep, dark red (the shadowed depth of the wax).
                          2. drop-shadow-[0.5px_1px_0px_rgba(255,255,255,0.25)] acts as the light catching the bottom edge of the groove.
                          3. We removed the dark drop-shadow entirely, which prevents it from looking "raised".
                        */
                        className="absolute inset-0 w-full h-full scale-[0.68] text-[#380b0b] opacity-95 drop-shadow-[0.5px_1px_0px_rgba(255,255,255,0.25)]"
                      >
                        {/* Main converging stems */}
                        <path d="M12 21c0-4-1-7-3-10-1-1.5-2-2.5-4-4 1.5 0 3 1 4 2.5 1 1.5 2 4 2.5 6.5.5-2.5 1.5-5 2.5-6.5 1-1.5 2.5-2.5 4-2.5-2 1.5-3 2.5-4 4-2 3-3 6-3 10h-1z" />

                        {/* Left Branch Leaves */}
                        <path d="M8.5 15.5c-2-1-4-1-5 0 1 2 3 2 5 0z" />
                        <path d="M6.5 11.5c-2-.5-3.5-1.5-4-3 1.5.5 3 1.5 4 3z" />
                        <path d="M5.5 7.5c-1-1.5-1.5-3-1-4 1 1 1.5 2.5 1 4z" />

                        {/* Center Branch Leaves */}
                        <path d="M10.5 9.5c-1.5-1.5-2-3-1.5-4.5 1.5 1 2 2.5 1.5 4.5z" />
                        <path d="M13.5 9.5c1.5-1.5 2-3 1.5-4.5-1.5 1-2 2.5-1.5 4.5z" />

                        {/* Right Branch Leaves */}
                        <path d="M15.5 15.5c2-1 4-1 5 0-1 2-3 2-5 0z" />
                        <path d="M17.5 11.5c2-.5 3.5-1.5 4-3-1.5.5-3 1.5-4 3z" />
                        <path d="M18.5 7.5c1-1.5 1.5-3 1-4-1 1-1.5 2.5-1 4z" />

                        {/* Olive Berries */}
                        <circle cx="7" cy="13" r="1" />
                        <circle cx="10" cy="12" r="0.85" />
                        <circle cx="14" cy="12" r="0.85" />
                        <circle cx="17" cy="13" r="1" />
                        <circle cx="9" cy="7" r="0.9" />
                        <circle cx="15" cy="7" r="0.9" />
                        <circle cx="12" cy="5" r="1" />
                      </svg>
                    </div>
                  );
                })()}

                {/* UPDATED: Swap to the fallback if the image throws an error */}
                {(book.custom_cover_url || book.cover_image_url) && !hasFailed ? (
                  <>
                    <div className="absolute inset-0 skeleton-shimmer" />
                    <Image
                      src={book.custom_cover_url || book.cover_image_url!}
                      alt={`Cover of ${book.title}`}
                      fill
                      sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 16vw"
                      className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105"
                      // priority={index < 10} // Tell Next.js to prioritize loading the first 10 covers! To silence "[browser] Image with src "https://covers.openlibrary.org/b/id/14566393-L.jpg" was detected as the Largest Contentful Paint (LCP). Please add the `loading="eager"` property if this image is above the fold." warning
                      loading={index < 10 ? "eager" : "lazy"}
                      fetchPriority={index < 10 ? "high" : "auto"} // These two lines replaces the one above them. `priority` has been deprecated!
                      onError={() => setFailedImages((prev) => [...prev, book.bookshelf_item_id])} // onError is a native property of `Image`!
                    />
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[#EFEBE1]/50">
                    <h3 className="font-heading text-lg text-[#2C302E] leading-tight line-clamp-3 mb-2">{book.display_title ?? book.title}</h3>
                    <p className="font-sans text-xs text-[#5C613E] line-clamp-2">{primaryAuthorName(book.display_author ?? book.author)}</p>
                  </div>
                )}

                {/* Optional: Future home of the recommendation badge or rating stars */}
                {book.status_id === 3 && book.user_rating && (
                  <div className="absolute top-2 right-2 bg-white/90 backdrop-blur-sm px-2 py-1 rounded shadow-sm flex items-center gap-1">
                    <span className="text-[10px] font-bold text-[#424B2E]">★ {book.user_rating}</span>
                  </div>
                )}
              </div>

              {/* Metadata underneath */}
              <div>
                <h3 className="font-heading text-base text-[#2C302E] leading-tight line-clamp-1 group-hover:text-[#424B2E] transition-colors">
                  {book.display_title ?? book.title}
                </h3>
                <p className="font-sans text-[11px] text-[#5C613E] mt-1 line-clamp-1">
                  {primaryAuthorName(book.display_author ?? book.author)}
                </p>
              </div>
            </div>
          )
        })}

        {/* UPDATED ZERO RESULTS STATE */}
        {filteredBooks.length === 0 && (
          <div className={`col-span-full py-20 flex flex-col items-center justify-center text-center ${books.length === 0 && !localSearchTerm && selectedTags.length === 0 ? '' : 'opacity-70'}`}>
            <span className="text-4xl mb-4">🍂</span>
            {localSearchTerm ? (
              <p className="text-[#5C613E] font-serif italic text-lg">
                No notes, authors, or titles found matching &quot;{localSearchTerm}&quot;.
              </p>
            ) : selectedTags.length > 0 ? (
              <p className="text-[#5C613E] font-serif italic text-lg">
                No books match all selected tags.
              </p>
            ) : books.length === 0 ? (
              readOnly ? (
                <p className="text-[#5C613E] font-serif italic text-lg">
                  No books resting on this shelf yet.
                </p>
              ) : (
                <ImportGoodreadsSection variant="empty-shelf" />
              )
            ) : (
              <p className="text-[#5C613E] font-serif italic text-lg">
                No books found in this section.
              </p>
            )}
          </div>
        )}
      </div>

      {sortedBooks.length > visibleCount && (
        <div className="flex flex-col items-center gap-2 pt-4">
          <button
            onClick={() => setVisibleCount((prev) => prev + BOOKS_PER_BATCH)}
            className="bg-white/50 text-[#5C613E] font-sans text-sm font-medium tracking-wide px-8 py-2.5 rounded-md border border-[#E5E0D8] hover:bg-[#EFEBE1] hover:border-[#5C613E] transition-all shadow-sm"
          >
            Tend to more of the garden
          </button>
          <p className="font-serif text-xs italic text-[#5C613E]/60">
            {sortedBooks.length - visibleCount} more {sortedBooks.length - visibleCount === 1 ? 'book' : 'books'} resting below
          </p>
        </div>
      )}
        </div>

        {allUserTags.length > 0 && (
          <div className="hidden xl:block w-56 shrink-0">
            <div className="sticky top-8 max-h-[calc(100vh-4rem)] flex flex-col">
              <div className="min-h-0 overflow-y-auto overflow-x-hidden">
                <h3 className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[#5C613E] mb-3">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {(tagsExpanded ? allUserTags : allUserTags.slice(0, COLLAPSED_TAGS_LIMIT)).map(tag => (
                    !readOnly && editingTagId === tag.id ? (
                      <div key={tag.id} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={editingTagName}
                          onChange={(e) => setEditingTagName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameTag(tag.id);
                            if (e.key === 'Escape') { setEditingTagId(null); setEditingTagName(''); }
                          }}
                          autoFocus
                          className="px-2 py-1 text-xs font-sans rounded-full border border-[#424B2E] bg-white outline-none text-[#424B2E] w-24"
                        />
                        <button
                          onClick={() => handleRenameTag(tag.id)}
                          className="text-[#424B2E] hover:text-[#424B2E]/70 transition-colors"
                          title="Save"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                        </button>
                        {confirmDeleteTagId === tag.id ? (
                          <button
                            onClick={() => handleDeleteTag(tag.id)}
                            className="text-[#8C3A3A] text-[10px] font-sans font-bold"
                          >
                            Sure?
                          </button>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteTagId(tag.id)}
                            className="text-[#5C613E]/50 hover:text-[#8C3A3A] transition-colors"
                            title="Delete tag"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div key={tag.id} className="group/tag relative flex items-center">
                        <button
                          onClick={() => {
                            setSelectedTags(prev =>
                              prev.includes(tag.id)
                                ? prev.filter(id => id !== tag.id)
                                : [...prev, tag.id]
                            );
                            setVisibleCount(BOOKS_PER_BATCH);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-sans transition-all ${
                            selectedTags.includes(tag.id)
                              ? 'bg-[#424B2E] text-white shadow-sm'
                              : 'bg-white/50 text-[#5C613E] border border-[#E5E0D8] hover:bg-[#EFEBE1]'
                          }`}
                        >
                          {tag.name}
                        </button>
                        {!readOnly && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTagId(tag.id);
                              setEditingTagName(tag.name);
                              setConfirmDeleteTagId(null);
                            }}
                            className="absolute -right-1 -top-1 opacity-0 group-hover/tag:opacity-100 bg-white border border-[#E5E0D8] rounded-full p-0.5 shadow-sm transition-opacity"
                            title="Edit tag"
                          >
                            <svg className="w-2.5 h-2.5 text-[#5C613E]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                          </button>
                        )}
                      </div>
                    )
                  ))}
                  {allUserTags.length > COLLAPSED_TAGS_LIMIT && (
                    <button
                      onClick={() => setTagsExpanded(prev => !prev)}
                      className="px-3 py-1.5 text-xs font-sans text-[#5C613E]/70 hover:text-[#5C613E] transition-colors"
                    >
                      {tagsExpanded ? 'Show fewer' : `+${allUserTags.length - COLLAPSED_TAGS_LIMIT} more`}
                    </button>
                  )}
                </div>
              </div>
              {selectedTags.length > 0 && (
                <button
                  onClick={() => { setSelectedTags([]); setVisibleCount(BOOKS_PER_BATCH); }}
                  className="mt-3 shrink-0 self-start text-xs font-sans text-[#8C3A3A] hover:text-[#8C3A3A]/80 transition-colors"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* The new modal at the very end of the return render statement */}
      <BookDetailsModal
        key={selectedBookId || 'empty-modal'} // To handle the edge case "What happens if a user opens broken cover Book A (setting `imageFailed` to `true`, closes it, and then opens good cover Book B?" In this scenario, `imageFailed` would still be `true`! When a `key` changes, React completely destroys the old component instance and builds a fresh one, wiping *all* stale state clean. 'empty-modal' is a completely arbitrary string
        isOpen={!!selectedBook} // Only open if there IS selectedBook. The double `!!`, called "Double Bang" is essentially a neat shorthand in this scenario of writing `isOpen={selectedBook !== null ? true : false}`
        onClose={() => setSelectedBookId(null)}
        book={selectedBook}
        allUserTags={allUserTags}
        onPrev={goToPrevBook}
        onNext={goToNextBook}
        hasPrev={hasPrev}
        hasNext={hasNext}
        readOnly={readOnly}
      />
    </div>
  )
};