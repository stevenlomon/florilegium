'use client';

import { useState } from 'react';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { publicProfilePath } from '@/lib/publicProfile';

export default function ProfileShareModal({
  username,
  onClose,
}: {
  username: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  useEscapeKey(onClose);

  const shareUrl = typeof window === 'undefined'
    ? publicProfilePath(username)
    : `${window.location.origin}${publicProfilePath(username)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch (error) {
      console.error('Could not copy profile URL:', error);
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
        <h2 className="font-heading text-2xl text-[#2C302E] mb-3">Share your profile</h2>
        <p className="font-serif text-sm text-[#5C613E] italic leading-relaxed">
          A quiet link to your corner of Florilegium.
        </p>

        <div className="mt-5 flex items-center gap-2 rounded-md border border-[#E5E0D8] bg-[#F7F4EC] px-3 py-2">
          <p className="min-w-0 flex-1 truncate text-left font-sans text-sm text-[#2C302E]" title={shareUrl}>
            {shareUrl}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy profile link"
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
