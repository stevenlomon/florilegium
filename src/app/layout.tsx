import type { Metadata } from 'next';
import { EB_Garamond, Source_Serif_4, Inter } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import BetaEmailBanner from '@/components/BetaEmailBanner';
import { getCurrentUser } from '@/lib/auth';
import { ReadingSessionProvider } from '@/components/sessions/ReadingSessionProvider';
import { getReadingSessionSeed } from '@/lib/db/reading-sessions';
import { countIncomingFriendRequests } from '@/lib/db/friends';

// Load the fonts exactly as specified in your UI Kit (Screenshot_2026-07-06_16-49-39.png)
const ebGaramond = EB_Garamond({
  variable: '--font-eb-garamond',
  subsets: ['latin'],
});

const sourceSerif = Source_Serif_4({
  variable: '--font-source-serif',
  subsets: ['latin'],
});

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Florilegium',
  description: 'Built with love by Steven :)',
  icons: {
    icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🌿</text></svg>',
  },
};

// Layout now seeds per-user chrome (Navbar avatar + Reading Session candidates).
// Without force-dynamic, Next can keep a stale layout after logout/login while pages refresh (did for me 5 min ago haha!)
export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  const sessionSeed = user ? await getReadingSessionSeed(user.id) : null;

  // Quiet pending-request count. Deliberatly *not* using Supabase real-time. Instead: server-rendered on layout and navigation loads.
  // With Florilegium, I *refuse* to manifacture urgency. The heart and soul of Florilegium is "unhurried"
  const pendingFriendRequests = user ? await countIncomingFriendRequests(user.id) : 0;

  return (
    // Putthing suppressHydrationWarning both in the html *and* in the body, just like in the PokémonCollection Next.js re-build
    <html lang="en" suppressHydrationWarning className={`${ebGaramond.variable} ${sourceSerif.variable} ${inter.variable} h-full antialiased`}>
      <body suppressHydrationWarning className="min-h-full flex bg-[#FCF9F2] text-slate-800 font-serif">

        {/* `key` remounts the Provider when auth user changes so a prior account's client state cannot linger */}
        <ReadingSessionProvider key={user?.id ?? 'anon'} seed={sessionSeed}>
          {/* Our Left Sidebar will go here */}
          <Sidebar isSignedIn={!!user} pendingFriendRequests={pendingFriendRequests} />

          {/* Main Content Wrapper */}
          <div className="flex flex-1 flex-col">

            {/* Top Navbar for Search and Profile */}
            <Navbar profileImageUrl={user?.profile_image_url ?? null} isSignedIn={!!user} />

            <BetaEmailBanner />

            {/* 4. The actual page content (<Outlet /> equivalent) */}
            <main className="flex-1">
              {children}
            </main>
          </div>
        </ReadingSessionProvider>
      </body>
    </html>
  )
}
