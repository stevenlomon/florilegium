import Image from 'next/image';
import { type User } from '@/lib/types';

interface ProfileHeaderProps {
  user: User;
}

export default function ProfileHeader({ user }: ProfileHeaderProps) {
  const displayName = user.first_name || user.username;
  const initial = (displayName || '?').charAt(0).toUpperCase();

  return (
    <header className="mb-16 flex flex-col items-center text-center">

      <div className="relative shrink-0 h-32 w-32 md:h-40 md:w-40 rounded-full overflow-hidden border border-[#E5E0D8] shadow-sm bg-[#EFEBE1]">
        {user.profile_image_url ? (
          <Image
            src={user.profile_image_url}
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
    </header>
  );
};
