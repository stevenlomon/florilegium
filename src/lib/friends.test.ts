import {
  FRIEND_REQUEST_COOLDOWN_MS,
  GENERIC_FRIEND_REQUEST_ERROR,
  canReuseRejectedFriendship,
  decideFriendRequest,
  isDeclinedSenderRetry,
  isFriendRequestCooldownActive,
  isUniqueViolation,
  orderedFriendshipPair,
  relationshipFromFriendship,
} from './friends';
import { canViewBookshelf } from './publicProfile';

const NOW = Date.parse('2027-01-01T12:00:00.000Z');
const RECENT_DECLINE = new Date(NOW - 60 * 60 * 1000).toISOString();
const EXPIRED_DECLINE = new Date(NOW - FRIEND_REQUEST_COOLDOWN_MS - 1000).toISOString();

describe('orderedFriendshipPair', () => {
  test('keeps one unordered pair for either direction', () => {
    expect(orderedFriendshipPair('b', 'a')).toEqual(['a', 'b']);
    expect(orderedFriendshipPair('a', 'b')).toEqual(['a', 'b']);
  });
});

describe('relationshipFromFriendship', () => {
  test('maps pending and accepted rows without revealing a decline', () => {
    expect(relationshipFromFriendship({
      sessionUserId: 'a',
      profileUserId: 'b',
      requesterId: 'a',
      addresseeId: 'b',
      status: 'pending',
    })).toBe('outgoing');

    expect(relationshipFromFriendship({
      sessionUserId: 'b',
      profileUserId: 'a',
      requesterId: 'a',
      addresseeId: 'b',
      status: 'pending',
    })).toBe('incoming');

    expect(relationshipFromFriendship({
      sessionUserId: 'a',
      profileUserId: 'b',
      requesterId: 'a',
      addresseeId: 'b',
      status: 'accepted',
    })).toBe('friends');

    expect(relationshipFromFriendship({
      sessionUserId: 'a',
      profileUserId: 'b',
      requesterId: 'a',
      addresseeId: 'b',
      status: 'rejected',
    })).toBe('none');
  });
});

describe('friend request cooldown', () => {
  test('keeps a decline quiet for 24 hours', () => {
    expect(isFriendRequestCooldownActive(RECENT_DECLINE, NOW)).toBe(true);
    expect(isFriendRequestCooldownActive(EXPIRED_DECLINE, NOW)).toBe(false);
    expect(isDeclinedSenderRetry('rejected', 'a', 'a', RECENT_DECLINE, NOW)).toBe(true);
    expect(canReuseRejectedFriendship('rejected', RECENT_DECLINE, NOW)).toBe(false);
    expect(canReuseRejectedFriendship('rejected', EXPIRED_DECLINE, NOW)).toBe(true);
  });

  test('returns only a generic retry error during the quiet cooldown', () => {
    expect(GENERIC_FRIEND_REQUEST_ERROR).toBe('Could not send friend request.');
    expect(GENERIC_FRIEND_REQUEST_ERROR.toLowerCase()).not.toContain('cooldown');
    expect(GENERIC_FRIEND_REQUEST_ERROR.toLowerCase()).not.toContain('rejected');
    expect(GENERIC_FRIEND_REQUEST_ERROR.toLowerCase()).not.toContain('declin');
  });
});

describe('decideFriendRequest', () => {
  test('inserts when no pair exists and auto-accepts a reverse pending request', () => {
    expect(decideFriendRequest({ sessionUserId: 'a', existing: null })).toBe('insert');
    expect(decideFriendRequest({
      sessionUserId: 'b',
      existing: {
        requester_id: 'a',
        addressee_id: 'b',
        status: 'pending',
        responded_at: null,
      },
    })).toBe('auto_accept');
  });

  test('refuses a declined sender quietly during cooldown and reuses the same row after', () => {
    const rejected = {
      requester_id: 'a',
      addressee_id: 'b',
      status: 'rejected',
      responded_at: RECENT_DECLINE,
    };

    expect(decideFriendRequest({
      sessionUserId: 'a',
      existing: rejected,
      now: NOW,
    })).toBe('refuse_quietly');

    expect(decideFriendRequest({
      sessionUserId: 'a',
      existing: { ...rejected, responded_at: EXPIRED_DECLINE },
      now: NOW,
    })).toBe('reuse');

    expect(decideFriendRequest({
      sessionUserId: 'b',
      existing: { ...rejected, responded_at: EXPIRED_DECLINE },
      now: NOW,
    })).toBe('reuse');
  });

  test('treats a unique-violation retry as an auto-accept when the reverse request landed first', () => {
    expect(isUniqueViolation({ code: '23505' })).toBe(true);
    expect(isUniqueViolation({ code: '23503' })).toBe(false);
    expect(decideFriendRequest({
      sessionUserId: 'b',
      existing: {
        requester_id: 'a',
        addressee_id: 'b',
        status: 'pending',
        responded_at: null,
      },
    })).toBe('auto_accept');
  });
});

describe('canViewBookshelf', () => {
  test('opens public shelves, friends-only shelves for accepted friends, and the owner preview', () => {
    expect(canViewBookshelf({
      visibility: 'public',
      ownerId: 'owner',
    })).toBe(true);

    expect(canViewBookshelf({
      visibility: 'private',
      ownerId: 'owner',
      viewerId: 'visitor',
    })).toBe(false);

    expect(canViewBookshelf({
      visibility: 'friends',
      ownerId: 'owner',
      viewerId: 'friend',
      areFriends: true,
    })).toBe(true);

    expect(canViewBookshelf({
      visibility: 'friends',
      ownerId: 'owner',
      viewerId: 'stranger',
      areFriends: false,
    })).toBe(false);

    expect(canViewBookshelf({
      visibility: 'friends',
      ownerId: 'owner',
    })).toBe(false);

    expect(canViewBookshelf({
      visibility: 'private',
      ownerId: 'owner',
      viewerId: 'owner',
    })).toBe(true);
  });
});
