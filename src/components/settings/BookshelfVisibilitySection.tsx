'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { BookshelfVisibility } from '@/lib/types';
import {
  BOOKSHELF_FRIENDS_VISITOR_NOTE,
  BOOKSHELF_PRIVATE_VISITOR_NOTE,
  BOOKSHELF_PUBLIC_VISITOR_NOTE,
  normalizeBookshelfVisibility,
} from '@/lib/publicProfile';

interface BookshelfVisibilitySectionProps {
  initialVisibility: BookshelfVisibility;
}

export default function BookshelfVisibilitySection({
  initialVisibility,
}: BookshelfVisibilitySectionProps) {
  const router = useRouter();
  const [visibility, setVisibility] = useState<BookshelfVisibility>(
    normalizeBookshelfVisibility(initialVisibility)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSelect = async (nextVisibility: BookshelfVisibility) => {
    if (nextVisibility === visibility || isSaving) return;

    const previous = visibility;
    setVisibility(nextVisibility);
    setError('');
    setIsSaving(true);

    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookshelf_visibility: nextVisibility }),
      });

      const data = await res.json();

      if (!res.ok) {
        setVisibility(previous);
        setError(data.error || 'Failed to update bookshelf visibility.');
        return;
      }

      router.refresh();
    } catch (err) {
      console.error(err);
      setVisibility(previous);
      setError('Something went wrong. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const visitorNote = visibility === 'friends'
    ? BOOKSHELF_FRIENDS_VISITOR_NOTE
    : visibility === 'public'
      ? BOOKSHELF_PUBLIC_VISITOR_NOTE
      : BOOKSHELF_PRIVATE_VISITOR_NOTE;

  return (
    <div className="bg-white/50 border border-[#E5E0D8] rounded-md shadow-sm p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 md:gap-8">
      <div className="max-w-md">
        <p className="font-sans text-sm font-semibold text-[#2C302E]">
          Bookshelf visibility
        </p>
        <p className="font-serif text-sm text-[#5C613E] italic mt-1 leading-relaxed">
          Keep the shelf private until you choose to open the gate.
        </p>
        <p className="font-serif text-sm text-[#5C613E] mt-2 leading-relaxed">
          {visitorNote}
        </p>
        {error && (
          <p className="font-serif text-sm text-[#8C3A3A] italic mt-2">{error}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2 shrink-0">
        {([
          { id: 'private', label: 'Private' },
          { id: 'friends', label: 'Friends-only' },
          { id: 'public', label: 'Public' },
        ] as const).map((option) => {
          const isActive = visibility === option.id;
          return (
            <button
              key={option.id}
              type="button"
              disabled={isSaving}
              onClick={() => handleSelect(option.id)}
              className={`px-3 py-2 rounded-md border font-sans text-xs font-semibold tracking-wide transition-colors disabled:opacity-60 ${
                isActive
                  ? 'bg-[#424B2E] border-[#424B2E] text-[#FCF9F2]'
                  : 'bg-[#FCF9F2] border-[#E5E0D8] text-[#5C613E] hover:border-[#5C613E] hover:text-[#2C302E]'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
