'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { FriendshipPerson, ProfileFriendshipState } from '@/lib/types';
import { GENERIC_FRIEND_REQUEST_ERROR, GENERIC_FRIENDSHIP_ERROR } from '@/lib/friends';
import ProfileFriendsModal from '@/components/profile/ProfileFriendsModal';

export default function ProfileFriendActions({
  username,
  isSignedIn,
  isOwnProfile,
  initialState,
  friendshipId,
  visibleFriends,
}: {
  username: string;
  isSignedIn: boolean;
  isOwnProfile: boolean;
  initialState: ProfileFriendshipState;
  friendshipId: string | null;
  visibleFriends: FriendshipPerson[] | null;
}) {
  const router = useRouter();
  const [state, setState] = useState(initialState);
  const [currentFriendshipId, setCurrentFriendshipId] = useState(friendshipId);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);

  if (isOwnProfile) return null;

  if (!isSignedIn) {
    return (
      <Link
        href="/login"
        className="inline-flex items-center rounded-full border border-[#C8C3B4] bg-[#FAF7F0] px-5 py-2.5 font-sans text-sm font-medium text-[#4A4F33] transition-colors hover:border-[#5C613E]/30 hover:bg-[#5C613E]/10"
      >
        Log in to add friend
      </Link>
    );
  }

  const handleSend = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setError('');
    try {
      const res = await fetch('/api/friends/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(GENERIC_FRIEND_REQUEST_ERROR);
        return;
      }
      setState(data?.data?.state === 'friends' ? 'friends' : 'outgoing');
      setCurrentFriendshipId(typeof data?.data?.friendshipId === 'string' ? data.data.friendshipId : currentFriendshipId);
      router.refresh();
    } catch (sendError) {
      console.error(sendError);
      setError(GENERIC_FRIEND_REQUEST_ERROR);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = async () => {
    if (isSaving || !currentFriendshipId) return;
    setIsSaving(true);
    setError('');
    try {
      const res = await fetch('/api/friends/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friendshipId: currentFriendshipId }),
      });
      if (!res.ok) {
        setError(GENERIC_FRIENDSHIP_ERROR);
        return;
      }
      setState('none');
      setCurrentFriendshipId(null);
      router.refresh();
    } catch (cancelError) {
      console.error(cancelError);
      setError(GENERIC_FRIENDSHIP_ERROR);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUnfriend = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setError('');
    try {
      const res = await fetch('/api/friends', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });
      if (!res.ok) {
        setError(GENERIC_FRIENDSHIP_ERROR);
        return;
      }
      setState('none');
      setCurrentFriendshipId(null);
      router.refresh();
    } catch (unfriendError) {
      console.error(unfriendError);
      setError(GENERIC_FRIENDSHIP_ERROR);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      {state === 'friends' ? (
        <div className="flex flex-col items-center gap-3">
          {visibleFriends ? (
            <button
              type="button"
              onClick={() => setIsFriendsOpen(true)}
              className="inline-flex items-center rounded-full border border-[#C8C3B4] bg-[#FAF7F0] px-5 py-2.5 font-sans text-sm font-medium text-[#4A4F33] transition-colors hover:border-[#5C613E]/30 hover:bg-[#5C613E]/10"
            >
              See their friends
            </button>
          ) : (
            <span className="inline-flex items-center rounded-full border border-[#C8C3B4] bg-[#FAF7F0] px-5 py-2.5 font-sans text-sm font-medium text-[#4A4F33]">
              Friends
            </span>
          )}
          <button
            type="button"
            onClick={handleUnfriend}
            disabled={isSaving}
            className="font-sans text-xs text-[#5C613E]/70 transition-colors hover:text-[#2C302E] hover:underline underline-offset-4 disabled:opacity-60"
          >
            Unfriend
          </button>
        </div>
      ) : state === 'outgoing' ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#C8C3B4] bg-[#FAF7F0] px-5 py-2.5 font-sans text-sm font-medium text-[#4A4F33]">
            Request sent
          </span>
          <button
            type="button"
            onClick={handleCancel}
            disabled={isSaving || !currentFriendshipId}
            className="inline-flex items-center rounded-full border border-[#E5E0D8] bg-[#FCF9F2] px-4 py-2 font-sans text-sm text-[#5C613E] transition-colors hover:border-[#5C613E] hover:text-[#2C302E] disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleSend}
          disabled={isSaving}
          className="inline-flex items-center rounded-full border border-[#C8C3B4] bg-[#FAF7F0] px-5 py-2.5 font-sans text-sm font-medium text-[#4A4F33] transition-colors hover:border-[#5C613E]/30 hover:bg-[#5C613E]/10 disabled:opacity-60"
        >
          Add Friend
        </button>
      )}
      {error && (
        <p className="font-serif text-sm text-[#8C3A3A] italic">{error}</p>
      )}
      {isFriendsOpen && visibleFriends && (
        <ProfileFriendsModal
          friends={visibleFriends}
          onClose={() => setIsFriendsOpen(false)}
        />
      )}
    </div>
  );
}
