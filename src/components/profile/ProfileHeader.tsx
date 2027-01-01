'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { type PublicProfile, type User } from '@/lib/types';
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE } from '@/lib/supabase-storage';
import ProfileShareModal from '@/components/profile/ProfileShareModal';

interface ProfileHeaderProps {
  user: User | PublicProfile;
  memberSince: string;
  readOnly?: boolean;
  showShare?: boolean;
}

export default function ProfileHeader({ user, memberSince, readOnly = false, showShare = false }: ProfileHeaderProps) {
  const displayName = user.first_name || user.username;
  const initial = (displayName || '?').charAt(0).toUpperCase();
  const avatarUrl = user.profile_image_url || '';

  const [isEditing, setIsEditing] = useState(false);
  const [bio, setBio] = useState(user.bio || '');
  const [quote, setQuote] = useState(user.favorite_quote || '');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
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

  // Very close twin with handleCoverUpload. The biggest and most meaningful difference is that the cover handler 
  // lives inside of a modal it doesn't own. Success is handled via callback (onCoverUploaded) by  the parent 
  // component. This lives embedded on a page and so can handle success on its own via router.refresh()!
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setAvatarError("Only JPG, PNG, and WebP images are allowed.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setAvatarError("Image must be under 5 MB.");
      return;
    }

    setIsUploadingAvatar(true);
    setAvatarError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Upload failed");
      }

      router.refresh();
    } catch (err) {
      console.error("Avatar upload error:", err);
      setAvatarError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAvatarRemove = async () => {
    setIsRemovingAvatar(true);
    setAvatarError(null);

    try {
      const res = await fetch('/api/profile/avatar', { method: 'DELETE' });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Remove failed");
      }

      router.refresh();
    } catch (err) {
      console.error("Avatar remove error:", err);
      setAvatarError(err instanceof Error ? err.message : "Remove failed. Please try again.");
    } finally {
      setIsRemovingAvatar(false);
    }
  };

  const avatarBlock = (
    <div className="group/wrapper flex flex-col items-center">
      <div className="relative group/circle h-32 w-32 md:h-40 md:w-40">
        <div className="relative h-full w-full rounded-full overflow-hidden border border-[#E5E0D8] shadow-sm bg-[#EFEBE1]">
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
          {!readOnly && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingAvatar || isRemovingAvatar}
              aria-label="Change profile picture"
              className={`absolute inset-0 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-wait ${isUploadingAvatar ? 'bg-[#2C302E]/50' : 'bg-[#2C302E]/0 group-hover/circle:bg-[#2C302E]/50'}`}
            >
              {isUploadingAvatar ? (
                <span className="font-sans text-[10px] uppercase tracking-widest text-[#FCF9F2]">Uploading&hellip;</span>
              ) : (
                <svg
                  className="w-8 h-8 text-[#FCF9F2] opacity-0 group-hover/circle:opacity-100 transition-opacity"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              )}
            </button>
          )}
        </div>
        {!readOnly && (
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingAvatar || isRemovingAvatar}
              aria-label="Change profile picture"
              className="hidden [@media(hover:none)]:flex absolute bottom-1 right-1 h-9 w-9 items-center justify-center rounded-full bg-[#424B2E] text-[#FCF9F2] shadow-md disabled:opacity-50"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </>
        )}
      </div>

      {!readOnly && avatarUrl.startsWith('http') && (
        <button
          type="button"
          onClick={handleAvatarRemove}
          disabled={isUploadingAvatar || isRemovingAvatar}
          className={`mt-3 font-sans text-[10px] uppercase tracking-widest text-[#5C613E]/50 hover:text-[#8C3A3A] transition-opacity disabled:opacity-40 ${isRemovingAvatar ? 'opacity-100' : 'opacity-0 group-hover/wrapper:opacity-100 [@media(hover:none)]:opacity-100'}`}
        >
          {isRemovingAvatar ? 'Removing…' : 'Remove photo'}
        </button>
      )}
    </div>
  );

  const nameBlock = (
    <div className="relative mt-6 inline-flex items-center justify-center">
      <h1 className="text-4xl font-heading font-normal text-[#2C302E]">
        {displayName}
      </h1>
      {showShare && (
        <button
          type="button"
          onClick={() => setIsShareOpen(true)}
          aria-label="Share profile"
          className="absolute left-full ml-3 inline-flex h-8 w-8 items-center justify-center text-[#5C613E] transition-colors hover:text-[#7A845F]"
        >
          <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.35} d="M10 13a5 5 0 007.54.54l1.92-1.92a5 5 0 00-7.07-7.07L11 5.93" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.35} d="M14 11a5 5 0 00-7.54-.54L4.54 12.38a5 5 0 007.07 7.07L13 18.07" />
          </svg>
        </button>
      )}
    </div>
  );

  if (isEditing) {
    return (
      <header className="mb-16 flex flex-col items-center">
        {avatarBlock}

        {avatarError && (
          <p className="mt-2 font-sans text-xs text-[#8C3A3A]">{avatarError}</p>
        )}

        {nameBlock}

        <p className="mt-2 font-sans text-[11px] uppercase tracking-[0.2em] text-[#5C613E]/70">
          Member since {memberSince}
        </p>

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
              Favorite book quote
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

        {isShareOpen && (
          <ProfileShareModal username={user.username} onClose={() => setIsShareOpen(false)} />
        )}
      </header>
    );
  }

  return (
    <header className="mb-16 flex flex-col items-center text-center">
      {avatarBlock}

      {avatarError && (
        <p className="mt-2 font-sans text-xs text-[#8C3A3A]">{avatarError}</p>
      )}

      {nameBlock}

      <p className="mt-2 font-sans text-[11px] uppercase tracking-[0.2em] text-[#5C613E]/70">
        Member since {memberSince}
      </p>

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
          <p className="font-heading italic text-xl text-[#2C302E] leading-relaxed whitespace-pre-line">
            {user.favorite_quote}
          </p>
        </blockquote>
      )}

      {!readOnly && (
        <button
          onClick={() => setIsEditing(true)}
          className="mt-6 text-xs font-sans uppercase tracking-widest text-[#5C613E]/70 hover:text-[#424B2E] border border-[#E5E0D8] hover:border-[#5C613E] rounded-full px-5 py-2 transition-colors"
        >
          Edit introduction
        </button>
      )}

      {isShareOpen && (
        <ProfileShareModal username={user.username} onClose={() => setIsShareOpen(false)} />
      )}
    </header>
  );
};
