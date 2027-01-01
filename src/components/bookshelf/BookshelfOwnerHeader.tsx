'use client';

import { useState } from 'react';
import type { BookshelfVisibility } from '@/lib/types';
import { normalizeBookshelfVisibility } from '@/lib/publicProfile';
import BookshelfShareModal from '@/components/bookshelf/BookshelfShareModal';

export default function BookshelfOwnerHeader({
  username,
  visibility,
}: {
  username: string;
  visibility: BookshelfVisibility;
}) {
  const [isShareOpen, setIsShareOpen] = useState(false);
  const currentVisibility = normalizeBookshelfVisibility(visibility);
  const visibilityLabel = currentVisibility === 'public'
    ? 'Public'
    : currentVisibility === 'friends'
      ? 'Friends-only'
      : 'Private';

  return (
    <header className="mb-12 border-b border-[#E5E0D8] pb-6">
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <h1 className="text-4xl font-heading text-[#2C302E]">Your Bookshelf</h1>
        <span className="font-sans text-[10px] font-bold uppercase tracking-widest text-[#424B2E] bg-[#EFEBE1]/50 px-3 py-1.5 rounded border border-[#E5E0D8]">
          {visibilityLabel}
        </span>
        <button
          type="button"
          onClick={() => setIsShareOpen(true)}
          aria-label="Share bookshelf"
          className="inline-flex h-8 w-8 items-center justify-center text-[#5C613E] transition-colors hover:text-[#7A845F]"
        >
          <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.35} d="M10 13a5 5 0 007.54.54l1.92-1.92a5 5 0 00-7.07-7.07L11 5.93" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.35} d="M14 11a5 5 0 00-7.54-.54L4.54 12.38a5 5 0 007.07 7.07L13 18.07" />
          </svg>
        </button>
      </div>
      <p className="text-[#5C613E] font-serif italic text-lg">
        Your personal library and reading history.
      </p>

      {isShareOpen && (
        <BookshelfShareModal
          username={username}
          visibility={currentVisibility}
          onClose={() => setIsShareOpen(false)}
        />
      )}
    </header>
  );
}
