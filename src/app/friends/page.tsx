import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getFriendsPageData } from '@/lib/db/friends';
import FriendsClient from '@/components/friends/FriendsClient';

export const dynamic = 'force-dynamic';

export default async function FriendsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const data = await getFriendsPageData(user.id);

  return (
    <div className="min-h-screen max-w-7xl mx-auto px-8 py-12">
      <header className="mb-12 border-b border-[#E5E0D8] pb-6">
        <h1 className="text-4xl font-heading text-[#2C302E] mb-2">Friends</h1>
        <p className="text-[#5C613E] font-serif italic text-lg">
          Fellow readers you&apos;ve welcomed into your circle.
        </p>
      </header>

      <div className="max-w-3xl">
        <FriendsClient
          incoming={data.incoming}
          outgoing={data.outgoing}
          friends={data.friends}
        />
      </div>
    </div>
  );
}
