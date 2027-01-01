// The Profile Page is a Server component! No `useEffect` and no `useState`! All handled on the server by the server
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import HorizonSection from '@/components/profile/HorizonSection';
import ProfileHeader from '@/components/profile/ProfileHeader';
import CurrentlyReadingSection from '@/components/profile/CurrentlyReadingSection';
import TasteLineageSection from '@/components/profile/TasteLineageSection';
import { getHorizonBooks } from '@/lib/db/horizon';
import { getReadingTracks } from '@/lib/db/tracks';
import { getProfileFavorites } from '@/lib/db/profile';
import WelcomeModal from '@/components/profile/WelcomeModal';
import { type TrackBook } from '@/lib/types';

export const dynamic = 'force-dynamic'; // Signals to Next.js that this page is server-rendered per request!

export default async function ProfilePage() {
  // The Server Side user check, which runs before the browser even sees the page!
  const user = await getCurrentUser();

  // If no JWT cookie exists, gracefully redirect them to the login page
  if (!user) {
    redirect('/login');
  }

  // We use the "Server seeds the client" pattern here now too!
  const initialHorizonBooks = await getHorizonBooks();
  const { assignments } = await getReadingTracks();
  const currentlyReading = (assignments as TrackBook[])
    .filter((book) => book.slot_id === 1)
    .sort((a, b) => a.track_id - b.track_id); // Sort ascending by track_id
  const favorites = await getProfileFavorites(user.id);

  // Format the joined_at string into an elegant, readable date
  const memberSince = user.joined_at
    ? new Date(user.joined_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : 'Unknown';

  // If first_name is null (or an empty string), they haven't been onboarded!
  const needsOnboarding = !user.first_name;

  // The rendering. All of this HTML will arrive in the browser fully baked with data!
  return (
    <div className="min-h-screen max-w-7xl mx-auto px-8 py-12 relative">

      {/* Conditionally render the onboarding overlay */}
      {needsOnboarding && <WelcomeModal />}

      <ProfileHeader user={user} memberSince={memberSince} showShare />

      <CurrentlyReadingSection books={currentlyReading} />

      <TasteLineageSection favorites={favorites} />

      {/* The Horizon Section. Now a modular Client Component. And now also seeded by the server! */}
      <HorizonSection initialBooks={initialHorizonBooks} />
    </div>
  )
};
