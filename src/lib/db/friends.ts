// This DAL file... is a doozey haha. I will allow myself the luxury of "it works" but still unpack out
// of my own curiosity: "Why is a 400-line DAL file *and* route handlers for each and every action required?"
// It most likely points to a gap in my fundamental understanding that I need to sharpen but apparently, the 
// two layers do different jobs. The DAL is the shared database code. Each route handler is a small "HTTP door"
// that the browser can call.

// Here is this file summarized by Grok:
// This file is the one home for friendship SQL. Pages and route handlers both call it.
// Reads: areAcceptedFriends, getProfileFriendship, countIncomingFriendRequests,
// getFriendsPageData, and getFriendListVisibleToViewer. These serve the bookshelf gate,
// the public profile, the sidebar count, `/friends`, and a mutual friend's profile list.
// Writes: sendFriendRequest, acceptFriendRequest, declineFriendRequest,
// cancelFriendRequest, and unfriendUser. sendFriendRequest runs in a transaction, locks
// the unordered pair, and asks decideFriendRequest() whether to insert, auto-accept,
// refuse quietly, or reuse a rejected row.
// Helpers stay private: username lookup, pair locking, and loading a row the session user owns.

import { pool } from '@/lib/db';
import {
  GENERIC_FRIEND_REQUEST_ERROR,
  GENERIC_FRIENDSHIP_ERROR,
  decideFriendRequest,
  isUniqueViolation,
  relationshipFromFriendship,
} from '@/lib/friends';
import type {
  FriendshipListItem,
  FriendshipPerson,
  ProfileFriendshipState,
} from '@/lib/types';

type FriendshipRow = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: string;
  created_at: string | Date;
  responded_at: string | Date | null;
};

function toIso(value: string | Date | null | undefined) {
  if (!value) return '';
  return value instanceof Date ? value.toISOString() : String(value);
}

function toPerson(row: {
  id: string;
  username: string;
  first_name: string | null;
  profile_image_url: string | null;
}): FriendshipPerson {
  return {
    id: row.id,
    username: row.username,
    first_name: row.first_name,
    profile_image_url: row.profile_image_url,
  };
}

async function findUserByUsername(username: string) {
  const cleanUsername = username.trim();
  if (!cleanUsername) return null;

  const res = await pool.query({
    text: `
      SELECT id, username, first_name, profile_image_url
      FROM "User"
      WHERE LOWER(username) = LOWER($1)
      LIMIT 1
    `,
    values: [cleanUsername],
  });

  return res.rows[0] ?? null;
}

async function lockFriendshipPair(
  client: { query: typeof pool.query },
  userIdA: string,
  userIdB: string
): Promise<FriendshipRow | null> {
  const res = await client.query({
    text: `
      SELECT id, requester_id, addressee_id, status, created_at, responded_at
      FROM "Friendship"
      WHERE LEAST(requester_id, addressee_id) = LEAST($1, $2)
        AND GREATEST(requester_id, addressee_id) = GREATEST($1, $2)
      FOR UPDATE
    `,
    values: [userIdA, userIdB],
  });

  return res.rows[0] ?? null;
}

export async function areAcceptedFriends(userIdA: string, userIdB: string) {
  if (!userIdA || !userIdB || userIdA === userIdB) return false;

  const res = await pool.query({
    text: `
      SELECT 1
      FROM "Friendship"
      WHERE status = 'accepted'
        AND LEAST(requester_id, addressee_id) = LEAST($1, $2)
        AND GREATEST(requester_id, addressee_id) = GREATEST($1, $2)
      LIMIT 1
    `,
    values: [userIdA, userIdB],
  });

  return (res.rowCount ?? 0) > 0;
}

export async function getProfileFriendship(
  sessionUserId: string | null,
  profileUserId: string
): Promise<{ state: ProfileFriendshipState; friendshipId: string | null }> {
  if (!sessionUserId || sessionUserId === profileUserId) {
    return { state: 'none', friendshipId: null };
  }

  const res = await pool.query({
    text: `
      SELECT id, requester_id, addressee_id, status
      FROM "Friendship"
      WHERE LEAST(requester_id, addressee_id) = LEAST($1, $2)
        AND GREATEST(requester_id, addressee_id) = GREATEST($1, $2)
      LIMIT 1
    `,
    values: [sessionUserId, profileUserId],
  });

  const row = res.rows[0];
  const state = relationshipFromFriendship({
    sessionUserId,
    profileUserId,
    requesterId: row?.requester_id,
    addresseeId: row?.addressee_id,
    status: row?.status,
  });

  return {
    state,
    friendshipId: state === 'none' ? null : (row?.id ?? null),
  };
}

export async function getProfileFriendshipState(
  sessionUserId: string | null,
  profileUserId: string
): Promise<ProfileFriendshipState> {
  const friendship = await getProfileFriendship(sessionUserId, profileUserId);
  return friendship.state;
}

export async function countIncomingFriendRequests(userId: string) {
  const res = await pool.query({
    text: `
      SELECT COUNT(*)::int AS count
      FROM "Friendship"
      WHERE addressee_id = $1
        AND status = 'pending'
    `,
    values: [userId],
  });

  return res.rows[0]?.count ?? 0;
}

export async function getFriendsPageData(userId: string): Promise<{
  incoming: FriendshipListItem[];
  outgoing: FriendshipListItem[];
  friends: FriendshipListItem[];
}> {
  const res = await pool.query({
    text: `
      SELECT
        f.id AS friendship_id,
        f.requester_id,
        f.addressee_id,
        f.status,
        f.created_at,
        u.id,
        u.username,
        u.first_name,
        u.profile_image_url
      FROM "Friendship" f
      JOIN "User" u
        ON u.id = CASE
          WHEN f.requester_id = $1 THEN f.addressee_id
          ELSE f.requester_id
        END
      WHERE (f.requester_id = $1 OR f.addressee_id = $1)
        AND f.status IN ('pending', 'accepted')
      ORDER BY f.created_at DESC
    `,
    values: [userId],
  });

  const incoming: FriendshipListItem[] = [];
  const outgoing: FriendshipListItem[] = [];
  const friends: FriendshipListItem[] = [];

  for (const row of res.rows) {
    const item: FriendshipListItem = {
      friendship_id: row.friendship_id,
      person: toPerson(row),
      created_at: toIso(row.created_at),
    };

    if (row.status === 'accepted') {
      friends.push(item);
    } else if (row.addressee_id === userId) {
      incoming.push(item);
    } else if (row.requester_id === userId) {
      outgoing.push(item);
    }
  }

  return { incoming, outgoing, friends };
}

export async function getAcceptedFriendsForUser(userId: string): Promise<FriendshipPerson[]> {
  const res = await pool.query({
    text: `
      SELECT
        u.id,
        u.username,
        u.first_name,
        u.profile_image_url
      FROM "Friendship" f
      JOIN "User" u
        ON u.id = CASE
          WHEN f.requester_id = $1 THEN f.addressee_id
          ELSE f.requester_id
        END
      WHERE (f.requester_id = $1 OR f.addressee_id = $1)
        AND f.status = 'accepted'
      ORDER BY LOWER(COALESCE(u.first_name, u.username)), LOWER(u.username)
    `,
    values: [userId],
  });

  return res.rows.map((row) => toPerson(row));
}

// Returns the profile owner's accepted friends only when the viewer is one of them.
// The viewer is left out of the list so the modal shows who else is already in the garden.
export async function getFriendListVisibleToViewer(
  viewerId: string | null,
  ownerId: string
): Promise<FriendshipPerson[] | null> {
  const { canViewFriendList } = await import('@/lib/publicProfile');
  const areFriends = viewerId ? await areAcceptedFriends(viewerId, ownerId) : false;
  if (!canViewFriendList({ viewerId, ownerId, areFriends })) return null;

  const friends = await getAcceptedFriendsForUser(ownerId);
  return friends.filter((person) => person.id !== viewerId);
}

async function applyFriendRequest(
  client: { query: typeof pool.query },
  sessionUserId: string,
  addresseeId: string
) {
  const existing = await lockFriendshipPair(client, sessionUserId, addresseeId);
  const action = decideFriendRequest({
    sessionUserId,
    existing,
  });

  if (action === 'insert') {
    const friendshipId = crypto.randomUUID();
    await client.query({
      text: `
        INSERT INTO "Friendship" (id, requester_id, addressee_id, status)
        VALUES ($1, $2, $3, 'pending')
      `,
      values: [friendshipId, sessionUserId, addresseeId],
    });
    return { ok: true as const, state: 'outgoing' as const, friendshipId };
  }

  if (action === 'already_friends') {
    return { ok: true as const, state: 'friends' as const, friendshipId: existing?.id ?? null };
  }

  if (action === 'already_outgoing') {
    return { ok: true as const, state: 'outgoing' as const, friendshipId: existing?.id ?? null };
  }

  if (action === 'auto_accept' && existing) {
    await client.query({
      text: `
        UPDATE "Friendship"
        SET status = 'accepted', responded_at = NOW()
        WHERE id = $1
      `,
      values: [existing.id],
    });
    return { ok: true as const, state: 'friends' as const, friendshipId: existing.id };
  }

  if (action === 'reuse' && existing) {
    await client.query({
      text: `
        UPDATE "Friendship"
        SET requester_id = $1,
            addressee_id = $2,
            status = 'pending',
            created_at = NOW(),
            responded_at = NULL
        WHERE id = $3
      `,
      values: [sessionUserId, addresseeId, existing.id],
    });
    return { ok: true as const, state: 'outgoing' as const, friendshipId: existing.id };
  }

  return { ok: false as const, error: GENERIC_FRIEND_REQUEST_ERROR };
}

export async function sendFriendRequest(sessionUserId: string, username: string) {
  const addressee = await findUserByUsername(username);
  if (!addressee || addressee.id === sessionUserId) {
    return { ok: false as const, error: GENERIC_FRIEND_REQUEST_ERROR };
  }

  const run = async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await applyFriendRequest(client, sessionUserId, addressee.id);
      if (!result.ok) {
        await client.query('ROLLBACK');
        return result;
      }
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  };

  try {
    return await run();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    return run();
  }
}

async function loadOwnedFriendship(
  client: { query: typeof pool.query },
  sessionUserId: string,
  friendshipId: string
) {
  const res = await client.query({
    text: `
      SELECT id, requester_id, addressee_id, status, created_at, responded_at
      FROM "Friendship"
      WHERE id = $1
        AND (requester_id = $2 OR addressee_id = $2)
      FOR UPDATE
    `,
    values: [friendshipId, sessionUserId],
  });

  return (res.rows[0] as FriendshipRow | undefined) ?? null;
}

export async function acceptFriendRequest(sessionUserId: string, friendshipId: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const friendship = await loadOwnedFriendship(client, sessionUserId, friendshipId);
    if (!friendship || friendship.status !== 'pending' || friendship.addressee_id !== sessionUserId) {
      await client.query('ROLLBACK');
      return { ok: false as const, error: GENERIC_FRIENDSHIP_ERROR };
    }

    await client.query({
      text: `
        UPDATE "Friendship"
        SET status = 'accepted', responded_at = NOW()
        WHERE id = $1
      `,
      values: [friendship.id],
    });
    await client.query('COMMIT');
    return { ok: true as const };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function declineFriendRequest(sessionUserId: string, friendshipId: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const friendship = await loadOwnedFriendship(client, sessionUserId, friendshipId);
    if (!friendship || friendship.status !== 'pending' || friendship.addressee_id !== sessionUserId) {
      await client.query('ROLLBACK');
      return { ok: false as const, error: GENERIC_FRIENDSHIP_ERROR };
    }

    await client.query({
      text: `
        UPDATE "Friendship"
        SET status = 'rejected', responded_at = NOW()
        WHERE id = $1
      `,
      values: [friendship.id],
    });
    await client.query('COMMIT');
    return { ok: true as const };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function cancelFriendRequest(sessionUserId: string, friendshipId: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const friendship = await loadOwnedFriendship(client, sessionUserId, friendshipId);
    if (!friendship || friendship.status !== 'pending' || friendship.requester_id !== sessionUserId) {
      await client.query('ROLLBACK');
      return { ok: false as const, error: GENERIC_FRIENDSHIP_ERROR };
    }

    await client.query({
      text: 'DELETE FROM "Friendship" WHERE id = $1',
      values: [friendship.id],
    });
    await client.query('COMMIT');
    return { ok: true as const };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function unfriendUser(sessionUserId: string, username: string) {
  const other = await findUserByUsername(username);
  if (!other || other.id === sessionUserId) {
    return { ok: false as const, error: GENERIC_FRIENDSHIP_ERROR };
  }

  const res = await pool.query({
    text: `
      DELETE FROM "Friendship"
      WHERE status = 'accepted'
        AND LEAST(requester_id, addressee_id) = LEAST($1, $2)
        AND GREATEST(requester_id, addressee_id) = GREATEST($1, $2)
    `,
    values: [sessionUserId, other.id],
  });

  if ((res.rowCount ?? 0) === 0) {
    return { ok: false as const, error: GENERIC_FRIENDSHIP_ERROR };
  }

  return { ok: true as const };
}
