'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import type { FriendshipPerson } from '@/lib/types';
import { publicProfilePath } from '@/lib/publicProfile';

export default function ProfileFriendsModal({
  friends,
  onClose,
}: {
  friends: FriendshipPerson[];
  onClose: () => void;
}) {
  useEscapeKey(onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C302E]/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#FCF9F2] rounded-lg shadow-2xl border border-[#E5E0D8] p-6 md:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="font-heading text-2xl text-[#2C302E] mb-2 text-center">Friends</h2>
        <p className="font-serif text-sm text-[#5C613E] italic leading-relaxed text-center">
          Fellow readers already in this circle.
        </p>

        <div className="mt-6 max-h-80 overflow-y-auto">
          {friends.length === 0 ? (
            <p className="font-serif text-sm italic text-[#5C613E] text-center py-6">
              No other friends here yet.
            </p>
          ) : (
            friends.map((person) => {
              const displayName = person.first_name || person.username;
              const initial = displayName.charAt(0).toUpperCase();

              return (
                <Link
                  key={person.id}
                  href={publicProfilePath(person.username)}
                  className="flex items-center gap-3 min-w-0 py-3 border-b border-[#E5E0D8] last:border-b-0"
                  onClick={onClose}
                >
                  {person.profile_image_url ? (
                    <Image
                      src={person.profile_image_url}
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
                    <p className="font-serif text-sm italic text-[#5C613E] truncate">@{person.username}</p>
                  </div>
                </Link>
              );
            })
          )}
        </div>

        <div className="mt-6 flex justify-center">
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
