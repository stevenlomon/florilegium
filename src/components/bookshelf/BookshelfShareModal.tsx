'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import type { BookshelfVisibility } from '@/lib/types';
import {
  BOOKSHELF_FRIENDS_ONLY_NOTE,
  BOOKSHELF_FRIENDS_SHARE_SUBCOPY,
  BOOKSHELF_FRIENDS_VISITOR_NOTE,
  BOOKSHELF_PUBLIC_VISITOR_NOTE,
  BOOKSHELF_SHARE_SUBCOPY,
  normalizeBookshelfVisibility,
  publicBookshelfPath,
} from '@/lib/publicProfile';

export default function BookshelfShareModal({
  username,
  visibility,
  onClose,
}: {
  username: string;
  visibility: BookshelfVisibility;
  onClose: () => void;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [currentVisibility, setCurrentVisibility] = useState(
    normalizeBookshelfVisibility(visibility)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  useEscapeKey(onClose);

  const isPublic = currentVisibility === 'public';
  const isFriendsOnly = currentVisibility === 'friends';
  const canCopyLink = isPublic || isFriendsOnly;
  const shareUrl = typeof window === 'undefined'
    ? publicBookshelfPath(username)
    : `${window.location.origin}${publicBookshelfPath(username)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch (copyError) {
      console.error('Could not copy bookshelf URL:', copyError);
    }
  };

  const updateVisibility = async (nextVisibility: BookshelfVisibility, failureCopy: string) => {
    if (isSaving) return;
    setIsSaving(true);
    setError('');

    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookshelf_visibility: nextVisibility }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || failureCopy);
        return;
      }

      setCurrentVisibility(nextVisibility);
      router.refresh();
    } catch (saveError) {
      console.error(saveError);
      setError('Something went wrong. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C302E]/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#FCF9F2] rounded-lg shadow-2xl border border-[#E5E0D8] p-6 md:p-8 text-center"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="font-heading text-2xl text-[#2C302E] mb-3">Share your bookshelf</h2>

        {canCopyLink ? (
          <>
            <p className="font-serif text-sm text-[#5C613E] italic leading-relaxed">
              {isFriendsOnly ? BOOKSHELF_FRIENDS_SHARE_SUBCOPY : BOOKSHELF_SHARE_SUBCOPY}
            </p>
            {isFriendsOnly && (
              <p className="mt-2 font-serif text-sm text-[#5C613E] leading-relaxed">
                Only accepted mutual friends can open this shelf.
              </p>
            )}

            <div className="mt-5 flex items-center gap-2 rounded-md border border-[#E5E0D8] bg-[#F7F4EC] px-3 py-2">
              <p className="min-w-0 flex-1 truncate text-left font-sans text-sm text-[#2C302E]" title={shareUrl}>
                {shareUrl}
              </p>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy bookshelf link"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-[#5C613E] transition-colors hover:text-[#7A845F]"
              >
                {copied ? (
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <rect x="9" y="9" width="11" height="11" rx="1.5" strokeWidth={1.5} />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 15V5.5A1.5 1.5 0 016.5 4H15" />
                  </svg>
                )}
              </button>
            </div>

            <p className="mt-2 min-h-5 font-sans text-xs text-[#5C613E]" aria-live="polite">
              {copied ? 'Copied' : ''}
            </p>
            <p className="mt-2 font-serif text-sm text-[#5C613E] leading-relaxed">
              {isFriendsOnly ? BOOKSHELF_FRIENDS_VISITOR_NOTE : BOOKSHELF_PUBLIC_VISITOR_NOTE}
            </p>
          </>
        ) : (
          <>
            <p className="font-serif text-sm text-[#5C613E] italic leading-relaxed">
              Your bookshelf is private. Open the gate when you are ready to share it.
            </p>
            <p className="mt-3 font-serif text-sm text-[#5C613E] leading-relaxed">
              {BOOKSHELF_PUBLIC_VISITOR_NOTE}
            </p>
            {error && (
              <p className="mt-3 font-serif text-sm text-[#8C3A3A] italic">{error}</p>
            )}
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => updateVisibility('public', 'Failed to make the bookshelf public.')}
                disabled={isSaving}
                className="cursor-pointer rounded border border-[#424B2E]/40 bg-[#424B2E] px-5 py-2.5 font-sans text-sm font-semibold text-[#FCF9F2] transition-colors hover:bg-[#343b24] disabled:opacity-60"
              >
                {isSaving ? 'Opening...' : 'Make bookshelf public'}
              </button>
            </div>
            <p className="mt-4 font-serif text-sm text-[#5C613E] leading-relaxed">
              {BOOKSHELF_FRIENDS_ONLY_NOTE}
            </p>
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => updateVisibility('friends', 'Failed to make the bookshelf friends-only.')}
                disabled={isSaving}
                className="cursor-pointer rounded border border-[#E5E0D8] bg-[#FCF9F2] px-5 py-2.5 font-sans text-sm font-semibold text-[#5C613E] transition-colors hover:border-[#5C613E] hover:text-[#2C302E] disabled:opacity-60"
              >
                Make bookshelf friends-only
              </button>
            </div>
          </>
        )}

        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-[#424B2E]/40 bg-[#424B2E]/10 px-5 py-2.5 font-sans text-sm font-semibold text-[#424B2E] transition-colors hover:border-[#424B2E] hover:bg-[#424B2E]/15"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
