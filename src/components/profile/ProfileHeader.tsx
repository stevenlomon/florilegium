'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { type User } from '@/lib/types';

interface ProfileHeaderProps {
  user: User;
}

export default function ProfileHeader({ user }: ProfileHeaderProps) {
  const displayName = user.first_name || user.username;
  const initial = (displayName || '?').charAt(0).toUpperCase();
  const avatarUrl = user.profile_image_url || '';

  const [isEditing, setIsEditing] = useState(false);
  const [bio, setBio] = useState(user.bio || '');
  const [quote, setQuote] = useState(user.favorite_quote || '');
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bio,
          favorite_quote: quote
        })
      });

      if (!res.ok) throw new Error('Failed to save profile');

      setIsEditing(false);
      router.refresh();
    } catch (error) {
      console.error(error);
      alert('Failed to save profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setBio(user.bio || '');
    setQuote(user.favorite_quote || '');
    setIsEditing(false);
  };

  const avatar = (
    <div className="relative shrink-0 h-32 w-32 md:h-40 md:w-40 rounded-full overflow-hidden border border-[#E5E0D8] shadow-sm bg-[#EFEBE1]">
      {avatarUrl.startsWith('http') ? (
        <Image
          src={avatarUrl}
          alt={`${displayName}'s profile`}
          fill
          sizes="160px"
          className="object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <span className="font-heading text-6xl text-[#5C613E]">{initial}</span>
        </div>
      )}
    </div>
  );

  if (isEditing) {
    return (
      <header className="mb-16 flex flex-col items-center">
        {avatar}

        <h1 className="mt-6 text-4xl font-heading font-normal text-[#2C302E]">
          {displayName}
        </h1>

        <div className="mt-6 w-full max-w-xl flex flex-col gap-4">
          <div>
            <label className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[#5C613E] block mb-1.5">
              Bio
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A little about you as a reader..."
              className="w-full min-h-20 px-3 py-2 border border-[#E5E0D8] rounded-md bg-white font-serif text-sm text-[#2C302E] outline-none focus:border-[#424B2E] focus:ring-1 focus:ring-[#424B2E] resize-y"
            />
          </div>

          <div>
            <label className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[#5C613E] block mb-1.5">
              Favorite quote
            </label>
            <textarea
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              placeholder={'"Happiness can be found, even in the darkest of times..." - Albus Dumbledore'}
              className="w-full min-h-20 px-3 py-2 border border-[#E5E0D8] rounded-md bg-white font-serif text-sm text-[#2C302E] outline-none focus:border-[#424B2E] focus:ring-1 focus:ring-[#424B2E] resize-y"
            />
          </div>

          <div className="flex justify-end gap-3 mt-2">
            <button
              onClick={handleCancel}
              className="text-xs font-sans uppercase tracking-widest text-[#5C613E]/70 hover:text-[#5C613E] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="px-6 py-2 bg-[#424B2E] text-[#FCF9F2] text-xs font-sans uppercase tracking-widest rounded disabled:opacity-50 hover:bg-[#343b24] transition-colors"
            >
              {isSaving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="mb-16 flex flex-col items-center text-center">
      {avatar}

      <h1 className="mt-6 text-4xl font-heading font-normal text-[#2C302E]">
        {displayName}
      </h1>

      {user.bio ? (
        <p className="mt-3 font-serif text-[#2C302E]/80 max-w-2xl leading-relaxed whitespace-pre-line">
          {user.bio}
        </p>
      ) : (
        <p className="mt-3 font-serif italic text-[#5C613E]/60">
          A reader of few recorded words &mdash; for now.
        </p>
      )}

      {user.favorite_quote && (
        <blockquote className="mt-6 max-w-2xl">
          <span className="block font-heading text-4xl text-[#5C613E]/40 leading-none mb-1">&ldquo;</span>
          <p className="font-heading italic text-xl text-[#2C302E] leading-relaxed whitespace-pre-line">
            {user.favorite_quote}
          </p>
        </blockquote>
      )}

      <button
        onClick={() => setIsEditing(true)}
        className="mt-6 text-xs font-sans uppercase tracking-widest text-[#5C613E]/70 hover:text-[#424B2E] border border-[#E5E0D8] hover:border-[#5C613E] rounded-full px-5 py-2 transition-colors"
      >
        Edit profile
      </button>
    </header>
  );
};
