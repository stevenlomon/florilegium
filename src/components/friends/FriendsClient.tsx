'use client';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { FriendshipListItem } from '@/lib/types';
import { publicProfilePath } from '@/lib/publicProfile';
import { GENERIC_FRIENDSHIP_ERROR } from '@/lib/friends';

function PersonRow({
  item,
  actions,
}: {
  item: FriendshipListItem;
  actions: ReactNode;
}) {
  const displayName = item.person.first_name || item.person.username;
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 border-b border-[#E5E0D8] last:border-b-0">
      <Link
        href={publicProfilePath(item.person.username)}
        className="flex items-center gap-3 min-w-0"
      >
        {item.person.profile_image_url ? (
          <Image
            src={item.person.profile_image_url}
            alt={displayName}
            width={44}
            height={44}
            className="h-11 w-11 rounded-full object-cover border border-[#E5E0D8]"
          />
        ) : (
          <div className="h-11 w-11 rounded-full bg-[#EFEBE1] border border-[#E5E0D8] flex items-center justify-center font-heading text-lg text-[#424B2E]">
            {initial}
          </div>
        )}
        <div className="min-w-0">
          <p className="font-sans text-sm font-semibold text-[#2C302E] truncate">{displayName}</p>
          <p className="font-serif text-sm italic text-[#5C613E] truncate">@{item.person.username}</p>
        </div>
      </Link>
      <div className="flex flex-wrap gap-2 shrink-0">{actions}</div>
    </div>
  );
}

export default function FriendsClient({
  incoming,
  outgoing,
  friends,
}: {
  incoming: FriendshipListItem[];
  outgoing: FriendshipListItem[];
  friends: FriendshipListItem[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const runAction = async (id: string, request: () => Promise<Response>) => {
    if (busyId) return;
    setBusyId(id);
    setError('');
    try {
      const res = await request();
      if (!res.ok) {
        setError(GENERIC_FRIENDSHIP_ERROR);
        return;
      }
      router.refresh();
    } catch (actionError) {
      console.error(actionError);
      setError(GENERIC_FRIENDSHIP_ERROR);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-10">
      {error && (
        <p className="font-serif text-sm text-[#8C3A3A] italic">{error}</p>
      )}

      <section>
        <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4 pl-1">
          Incoming requests
        </h2>
        <div className="bg-white/50 border border-[#E5E0D8] rounded-md shadow-sm px-6">
          {incoming.length === 0 ? (
            <p className="py-6 font-serif text-sm italic text-[#5C613E]">No incoming requests.</p>
          ) : (
            incoming.map((item) => (
              <PersonRow
                key={item.friendship_id}
                item={item}
                actions={
                  <>
                    <button
                      type="button"
                      disabled={busyId === item.friendship_id}
                      onClick={() => runAction(item.friendship_id, () => fetch('/api/friends/accept', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ friendshipId: item.friendship_id }),
                      }))}
                      className="rounded border border-[#424B2E]/40 bg-[#424B2E] px-4 py-2 font-sans text-xs font-semibold text-[#FCF9F2] transition-colors hover:bg-[#343b24] disabled:opacity-60"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.friendship_id}
                      onClick={() => runAction(item.friendship_id, () => fetch('/api/friends/decline', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ friendshipId: item.friendship_id }),
                      }))}
                      className="rounded border border-[#E5E0D8] bg-[#FCF9F2] px-4 py-2 font-sans text-xs font-semibold text-[#5C613E] transition-colors hover:border-[#5C613E] hover:text-[#2C302E] disabled:opacity-60"
                    >
                      Decline
                    </button>
                  </>
                }
              />
            ))
          )}
        </div>
      </section>

      <section>
        <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4 pl-1">
          Outgoing requests
        </h2>
        <div className="bg-white/50 border border-[#E5E0D8] rounded-md shadow-sm px-6">
          {outgoing.length === 0 ? (
            <p className="py-6 font-serif text-sm italic text-[#5C613E]">No outgoing requests.</p>
          ) : (
            outgoing.map((item) => (
              <PersonRow
                key={item.friendship_id}
                item={item}
                actions={
                  <button
                    type="button"
                    disabled={busyId === item.friendship_id}
                    onClick={() => runAction(item.friendship_id, () => fetch('/api/friends/cancel', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ friendshipId: item.friendship_id }),
                    }))}
                    className="rounded border border-[#E5E0D8] bg-[#FCF9F2] px-4 py-2 font-sans text-xs font-semibold text-[#5C613E] transition-colors hover:border-[#5C613E] hover:text-[#2C302E] disabled:opacity-60"
                  >
                    Cancel
                  </button>
                }
              />
            ))
          )}
        </div>
      </section>

      <section>
        <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4 pl-1">
          Friends
        </h2>
        <div className="bg-white/50 border border-[#E5E0D8] rounded-md shadow-sm px-6">
          {friends.length === 0 ? (
            <p className="py-6 font-serif text-sm italic text-[#5C613E]">
              No friends yet. Share a profile link to find people you know.
            </p>
          ) : (
            friends.map((item) => (
              <PersonRow
                key={item.friendship_id}
                item={item}
                actions={
                  <button
                    type="button"
                    disabled={busyId === item.friendship_id}
                    onClick={() => runAction(item.friendship_id, () => fetch('/api/friends', {
                      method: 'DELETE',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ username: item.person.username }),
                    }))}
                    className="rounded border border-[#E5E0D8] bg-[#FCF9F2] px-4 py-2 font-sans text-xs font-semibold text-[#5C613E] transition-colors hover:border-[#5C613E] hover:text-[#2C302E] disabled:opacity-60"
                  >
                    Unfriend
                  </button>
                }
              />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
