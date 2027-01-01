import type { FriendshipStatus, ProfileFriendshipState } from '@/lib/types';

// 24h cooldown after a declined friend request. Will experiment with this value
export const FRIEND_REQUEST_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export const GENERIC_FRIEND_REQUEST_ERROR = 'Could not send friend request.';
export const GENERIC_FRIENDSHIP_ERROR = 'Could not update friendship.';

// The JavaScript equivalent of the unique index in our SQL migration file!
export function orderedFriendshipPair(userIdA: string, userIdB: string) {
  return userIdA < userIdB ? [userIdA, userIdB] as const : [userIdB, userIdA] as const;
}

export function isFriendRequestCooldownActive(
  respondedAt: string | Date | null | undefined,
  now = Date.now()
) {
  if (!respondedAt) return false;
  const respondedMs = new Date(respondedAt).getTime();
  if (Number.isNaN(respondedMs)) return false;
  return now - respondedMs < FRIEND_REQUEST_COOLDOWN_MS;
}

// Once the 24h cooldown has passed, a new request reopens the same rejected pair row instead of inserting another.
export function canReuseRejectedFriendship(
  status: FriendshipStatus | string | null | undefined,
  respondedAt: string | Date | null | undefined,
  now = Date.now()
) {
  return status === 'rejected' && !isFriendRequestCooldownActive(respondedAt, now);
}

// Declines stay silent: a retry from the declined sender during cooldown is refused with no declined-status hint.
export function isDeclinedSenderRetry(
  status: FriendshipStatus | string | null | undefined,
  requesterId: string,
  sessionUserId: string,
  respondedAt: string | Date | null | undefined,
  now = Date.now()
) {
  return (
    status === 'rejected' &&
    requesterId === sessionUserId &&
    isFriendRequestCooldownActive(respondedAt, now)
  );
}

// Maps a pair row to the profile/Friends UI state. A rejected row looks like no relationship to the sender.
export function relationshipFromFriendship(params: {
  sessionUserId: string | null;
  profileUserId: string;
  requesterId?: string | null;
  addresseeId?: string | null;
  status?: FriendshipStatus | string | null;
}): ProfileFriendshipState {
  const { sessionUserId, profileUserId, requesterId, addresseeId, status } = params;
  if (!sessionUserId || sessionUserId === profileUserId) return 'none';
  if (status === 'accepted') return 'friends';
  if (status === 'pending' && requesterId === sessionUserId && addresseeId === profileUserId) {
    return 'outgoing';
  }
  if (status === 'pending' && requesterId === profileUserId && addresseeId === sessionUserId) {
    return 'incoming';
  }
  return 'none';
}

// If A and B request each other at the same moment, the unique pair index raises 23505 (Postgres unique_violation error code) and 
// the later request retries as auto-accept.
export function isUniqueViolation(error: unknown) {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === '23505'
  );
}

export type FriendRequestAction =
  | 'insert'
  | 'already_friends'
  | 'already_outgoing'
  | 'auto_accept'
  | 'refuse_quietly'
  | 'reuse';

// This is by far the chonkiest and most intimidating looking haha
// POST /api/friends/request (upcoming commit) asks this function what to do with the pair of users:
// - no row yet -> insert a new pending request
// - already accepted -> they are already friends, leave the row alone
// - pending and I sent it -> my outgoing request is already waiting, leave it alone
// - pending and they sent it -> they already asked me, so sending back accepts and we become friends
// - rejected and I was the declined sender, still inside 24 hours -> refuse quietly, with no declined hint
// - rejected otherwise -> the cooldown is over, or the other person is requesting, so reuse that same row as pending
// - anything else unexpected -> refuse quietly rather than invent a new state
export function decideFriendRequest(params: {
  sessionUserId: string;
  existing?: {
    requester_id: string;
    addressee_id: string;
    status: string;
    responded_at: string | Date | null;
  } | null;
  now?: number;
}): FriendRequestAction {
  const { sessionUserId, existing, now = Date.now() } = params;
  if (!existing) return 'insert';
  if (existing.status === 'accepted') return 'already_friends';
  if (existing.status === 'pending' && existing.requester_id === sessionUserId) {
    return 'already_outgoing';
  }
  if (existing.status === 'pending' && existing.addressee_id === sessionUserId) {
    return 'auto_accept';
  }
  if (
    isDeclinedSenderRetry(
      existing.status,
      existing.requester_id,
      sessionUserId,
      existing.responded_at,
      now
    )
  ) {
    return 'refuse_quietly';
  }
  if (existing.status === 'rejected') return 'reuse';
  return 'refuse_quietly';
}
