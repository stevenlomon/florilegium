import {
  PUBLIC_PROFILE_COLUMNS,
  canViewFriendList,
  isBookshelfPubliclyViewable,
  isBookshelfVisibility,
  publicBookshelfPath,
  publicProfilePath,
  toPublicProfile,
} from './publicProfile';

describe('publicProfilePath', () => {
  test('builds the /u/ share path and encodes the username', () => {
    expect(publicProfilePath('stevenlomon')).toBe('/u/stevenlomon');
    expect(publicProfilePath('Bob The Reader')).toBe('/u/Bob%20The%20Reader');
  });
});

describe('publicBookshelfPath', () => {
  test('builds the /u/bookshelf share path and encodes the username', () => {
    expect(publicBookshelfPath('stevenlomon')).toBe('/u/stevenlomon/bookshelf');
    expect(publicBookshelfPath('Bob The Reader')).toBe('/u/Bob%20The%20Reader/bookshelf');
  });
});

describe('isBookshelfPubliclyViewable', () => {
  test('opens the gate only for public shelves', () => {
    expect(isBookshelfPubliclyViewable('public')).toBe(true);
    expect(isBookshelfPubliclyViewable('private')).toBe(false);
    expect(isBookshelfPubliclyViewable('friends')).toBe(false);
    expect(isBookshelfPubliclyViewable(null)).toBe(false);
  });
});

describe('isBookshelfVisibility', () => {
  test('accepts private, friends, and public states', () => {
    expect(isBookshelfVisibility('private')).toBe(true);
    expect(isBookshelfVisibility('friends')).toBe(true);
    expect(isBookshelfVisibility('public')).toBe(true);
  });
});

describe('toPublicProfile', () => {
  test('keeps only the public profile fields', () => {
    const profile = toPublicProfile({
      id: 'user-1',
      username: 'stevenlomon',
      first_name: 'Steven',
      bio: 'A reader',
      profile_image_url: 'https://example.com/avatar.png',
      favorite_quote: 'A quote',
      joined_at: '2026-07-01',
      email: 'secret@example.com',
      default_session_minutes: 25,
      email_verified: true,
    });

    expect(profile).toEqual({
      id: 'user-1',
      username: 'stevenlomon',
      first_name: 'Steven',
      bio: 'A reader',
      profile_image_url: 'https://example.com/avatar.png',
      favorite_quote: 'A quote',
      joined_at: '2026-07-01',
    });
    expect(profile).not.toHaveProperty('email');
    expect(profile).not.toHaveProperty('default_session_minutes');
  });

  test('returns null when the row is missing a username', () => {
    expect(toPublicProfile({ id: 'user-1' })).toBeNull();
    expect(toPublicProfile(null)).toBeNull();
  });
});

describe('canViewFriendList', () => {
  test('opens the list only for an accepted friend viewing the other profile', () => {
    expect(canViewFriendList({
      viewerId: 'friend-1',
      ownerId: 'owner-1',
      areFriends: true,
    })).toBe(true);
  });

  test('hides the list from logged-out visitors, strangers, and the owner', () => {
    expect(canViewFriendList({
      viewerId: null,
      ownerId: 'owner-1',
      areFriends: false,
    })).toBe(false);
    expect(canViewFriendList({
      viewerId: 'stranger-1',
      ownerId: 'owner-1',
      areFriends: false,
    })).toBe(false);
    expect(canViewFriendList({
      viewerId: 'owner-1',
      ownerId: 'owner-1',
      areFriends: false,
    })).toBe(false);
  });
});

describe('PUBLIC_PROFILE_COLUMNS', () => {
  test('does not include private account fields', () => {
    expect(PUBLIC_PROFILE_COLUMNS).toEqual([
      'id',
      'username',
      'first_name',
      'bio',
      'profile_image_url',
      'favorite_quote',
      'joined_at',
    ]);
    expect(PUBLIC_PROFILE_COLUMNS).not.toContain('email');
    expect(PUBLIC_PROFILE_COLUMNS).not.toContain('default_session_minutes');
    expect(PUBLIC_PROFILE_COLUMNS).not.toContain('bookshelf_visibility');
  });
});
