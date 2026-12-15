import ReadingTracksSection from '@/components/home/ReadingTracksSection';
import { getCurrentUser } from '@/lib/auth';
import { getWeeklyReadingMinutes } from '@/lib/db/reading-sessions';
import { getReadingTracks } from '@/lib/db/tracks';

export const dynamic = 'force-dynamic'; // Signals to Next.js that this page is server-rendered per request!

// This is now a Server Component that does Server Side fetching too! Implementing the same "server seeds the client" pattern that we 
// use for the Bookshelf page! Therefore it now needs to be async
export default async function HomePage() {
  // Fetch the initial data... (now destructuring our updated payload)
  const { metadata, assignments } = await getReadingTracks();
  const user = await getCurrentUser();
  const weeklyMinutes = user ? await getWeeklyReadingMinutes(user.id) : 0;

  return (
    // This is the only page.tsx in the codebase (for now) that uses `max-w-[90rem]` and not `max-w-7xl`. By design; it's the Home Page and
    // the user's "Active Workbench"!
    <div className="min-h-screen max-w-[90rem] mx-auto px-8 py-12">
      
      {/* The header is pure HTML, zero JavaScript shipped to the client */}
      <header className="mb-12 border-b border-[#E5E0D8] pb-6">
        <h1 className="text-4xl font-heading text-[#2C302E]">Your Reading Tracks</h1>
        <p className="text-[#5C613E] mt-2 font-serif text-lg">
          Focused immersion. One active book, one follow-up. 
        </p>
        {weeklyMinutes > 0 && (
          <p className="text-[#5C613E] mt-3 font-serif italic text-base">
            {weeklyMinutes} logged {weeklyMinutes === 1 ? 'minute' : 'minutes'} spent in the company of books this week
          </p>
        )}
      </header>

      {/* The grid and its state as an imported interactive client component */}
      {/* ...and seed the client! Server fetches the initial data, the client makes it come to life! */}
      <ReadingTracksSection initialTrackMetadata={metadata} initialTracks={assignments} />

    </div>
  )
};