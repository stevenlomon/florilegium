// The send, accept, decline, cancel and unfriend route handlers are 95% identical in shape. 
// I did try a DRY refactor with a `handleFriendshipMutation` shared helper but... since they 
// all need to live in route.ts where they live for the file based routing of Next.js to work, 
// this ends up with 5 files that are all about 6 lines of code. And that's even worse haha!

// Same shape in all 5 files: require a session, then call the matching DAL function.
// Each route.ts is the "HTTP door" for that action.

import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { declineFriendRequest } from '@/lib/db/friends';
import { GENERIC_FRIENDSHIP_ERROR } from '@/lib/friends';

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const friendshipId = typeof body.friendshipId === 'string' ? body.friendshipId : '';
    const result = await declineFriendRequest(user.id, friendshipId);

    if (!result.ok) {
      return NextResponse.json({ error: GENERIC_FRIENDSHIP_ERROR }, { status: 400 });
    }

    return NextResponse.json({ success: 'ok' });
  } catch (error) {
    console.error('Friend decline error:', error);
    return NextResponse.json({ error: GENERIC_FRIENDSHIP_ERROR }, { status: 400 });
  }
}
