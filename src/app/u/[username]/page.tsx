import { notFound } from 'next/navigation';
import HorizonSection from '@/components/profile/HorizonSection';
import ProfileHeader from '@/components/profile/ProfileHeader';
import CurrentlyReadingSection from '@/components/profile/CurrentlyReadingSection';
import TasteLineageSection from '@/components/profile/TasteLineageSection';
import {
  getCurrentlyReadingForUser,
  getHorizonBooksForUser,
  getProfileFavorites,
  getPublicProfileByUsername,
} from '@/lib/db/profile';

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

  const [currentlyReading, favorites, horizonBooks] = await Promise.all([
    getCurrentlyReadingForUser(profile.id),
    getProfileFavorites(profile.id),
    getHorizonBooksForUser(profile.id),
  ]);

  const memberSince = profile.joined_at
    ? new Date(profile.joined_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : 'Unknown';

  return (
    <div className="min-h-screen max-w-7xl mx-auto px-8 py-12 relative">
      <ProfileHeader user={profile} memberSince={memberSince} readOnly />
      <CurrentlyReadingSection books={currentlyReading} />
      <TasteLineageSection favorites={favorites} readOnly />
      <HorizonSection initialBooks={horizonBooks} readOnly />
    </div>
  );
}
