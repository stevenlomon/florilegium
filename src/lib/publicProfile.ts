import type { BookshelfVisibility, PublicProfile } from '@/lib/types';

export const BOOKSHELF_VISIBILITY_VALUES = ['private', 'public'] as const;

export const BOOKSHELF_PUBLIC_VISITOR_NOTE =
  'Visitors will see your shelves, ratings, reviews, tags, and reading journey (read-only).';

export const BOOKSHELF_SHARE_SUBCOPY = 'A quiet link to your public bookshelf.';

export const PUBLIC_PROFILE_COLUMNS = [
  'id',
  'username',
  'first_name',
  'bio',
  'profile_image_url',
  'favorite_quote',
  'joined_at',
] as const;

// Takes a username and returns the public route. For `stevenlomon` that is `/u/stevenlomon`. `encodeURIComponent` 
// matters if a username ever contains a space or another character that is unsafe in a URL. `Bob The Reader` 
// becomes `/u/Bob%20The%20Reader`. I knew I had seen `encodeURIComponent` before!
// The share modal uses this helper, then prefixes `window.location.origin`, which is how localhost and production 
// both get a full link.
export function publicProfilePath(username: string) {
  return `/u/${encodeURIComponent(username)}`;
}

export function publicBookshelfPath(username: string) {
  return `${publicProfilePath(username)}/bookshelf`;
}

export function isBookshelfVisibility(value: unknown): value is BookshelfVisibility {
  return value === 'private' || value === 'public';
}

export function isBookshelfPubliclyViewable(visibility: unknown) {
  return visibility === 'public';
}

export function normalizeBookshelfVisibility(visibility: unknown): BookshelfVisibility {
  return visibility === 'public' ? 'public' : 'private';
}

// This is the "privacy gate". Postgres can hand back a whole user row, including email and session 
// preferences. This function copies only the public fields into a `PublicProfile`.
export function toPublicProfile(row: Record<string, unknown> | null | undefined): PublicProfile | null {
  if (!row || typeof row.id !== 'string' || typeof row.username !== 'string') {
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    first_name: typeof row.first_name === 'string' ? row.first_name : null,
    bio: typeof row.bio === 'string' ? row.bio : null,
    profile_image_url: typeof row.profile_image_url === 'string' ? row.profile_image_url : null,
    favorite_quote: typeof row.favorite_quote === 'string' ? row.favorite_quote : null,
    joined_at: typeof row.joined_at === 'string' ? row.joined_at : String(row.joined_at ?? ''), // needs that extra conversion because `pg` often returns a timestamp as a JavaScript `Date`, even though the rest of the app types `joined_at` as a string
  };
}
