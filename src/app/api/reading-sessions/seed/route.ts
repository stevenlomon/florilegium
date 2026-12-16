import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getReadingSessionSeed } from '@/lib/db/reading-sessions';

// Cookie-scoped seed for the Reading Session modal. Layout seeding alone is not enough:
// after logout/login, the client can keep a prior account's layout props while page 
// Reading Session candidates refreshes.
// Used in the Reading Session Provider
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const seed = await getReadingSessionSeed(user.id);
    return NextResponse.json(seed);
  } catch (error) {
    console.error('Unexpected error fetching reading session seed:', error);
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 500 }
    );
  }
}
