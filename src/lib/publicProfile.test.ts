import { PUBLIC_PROFILE_COLUMNS, publicProfilePath, toPublicProfile } from './publicProfile';

describe('publicProfilePath', () => {
  test('builds the /u/ share path and encodes the username', () => {
    expect(publicProfilePath('stevenlomon')).toBe('/u/stevenlomon');
    expect(publicProfilePath('Bob The Reader')).toBe('/u/Bob%20The%20Reader');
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
  });
});
