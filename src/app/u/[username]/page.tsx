import { notFound } from 'next/navigation';
import Link from 'next/link';
import HorizonSection from '@/components/profile/HorizonSection';
import ProfileHeader from '@/components/profile/ProfileHeader';
import CurrentlyReadingSection from '@/components/profile/CurrentlyReadingSection';
import TasteLineageSection from '@/components/profile/TasteLineageSection';
import {
  getCurrentlyReadingForUser,
  getHorizonBooksForUser,
  getProfileFavorites,
  getPublicBookshelfVisibilityByUserId,
  getPublicProfileByUsername,
} from '@/lib/db/profile';
import { publicBookshelfPath } from '@/lib/publicProfile';

export const dynamic = 'force-dynamic';

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const profile = await getPublicProfileByUsername(decodeURIComponent(username));

  if (!profile) {
    notFound();
  }

  const [currentlyReading, favorites, horizonBooks, bookshelfIsPublic] = await Promise.all([
    getCurrentlyReadingForUser(profile.id),
    getProfileFavorites(profile.id),
    getHorizonBooksForUser(profile.id),
    getPublicBookshelfVisibilityByUserId(profile.id),
  ]);

  const memberSince = profile.joined_at
    ? new Date(profile.joined_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : 'Unknown';

  return (
    <div className="min-h-screen max-w-7xl mx-auto px-8 py-12 relative">
      <ProfileHeader user={profile} memberSince={memberSince} readOnly />
      {bookshelfIsPublic && (
        <div className="mb-12 flex justify-center">
          <Link
            href={publicBookshelfPath(profile.username)}
            className="inline-flex items-center rounded-full border border-[#C8C3B4] bg-[#FAF7F0] px-5 py-2.5 font-sans text-sm font-medium text-[#4A4F33] transition-colors hover:border-[#5C613E]/30 hover:bg-[#5C613E]/10"
          >
            Visit their Bookshelf
          </Link>
        </div>
      )}
      <CurrentlyReadingSection books={currentlyReading} />
      <TasteLineageSection favorites={favorites} readOnly />
      <HorizonSection initialBooks={horizonBooks} readOnly />
    </div>
  );
}
