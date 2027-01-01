// The shape of only the essntial core data we get from Open Library that makes the app functional and we store in our Book table
export interface Author {
  name: string;
}

// NEW: The shape of a specific Edition
export interface Edition {
  id: string;
  title: string;
  cover_image_url: string | null;
  page_count: number | null; // This is okay for us to keep as just `page_count`! An Edition doesn't have an "estimate"
  publish_date?: string | null;
  isbn?: string | null; // For the Edition Switcher modal
}

export interface Book {
  id: string; // Gutenberg used number but in switching to Open Library, we're back to string haha!
  title: string;
  authors: Author[];
  subjects: string[];
  summary: string;
  cover_image: string;
  page_count_estimate: number | null; // Our old page_count column..
  page_count_exact?: number | null;   // .. now split into two distinct columns
  default_edition_id?: string | null; // Won't always be available, not even the key. `string`, `null` or `undefined`
  edition_count?: number; // Used when collapsing sibling Open Library works
  editions?: Edition[]; // The array of specific editions we map out
  isbn?: string | null; // ISBN is now brought to the Work level too for the default edition
  first_publish_year?: number | null; // Needed here for the Detailed View page. Can be undefined, hence the `?`
  
  // These three new additions are explained in the related SQL migration file
  original_year?: number | null;
  display_title?: string | null;
  display_author?: string | null;
}

export interface TrackBook {
  track_id: number; // Now number instead of string, see comment at the TRACKS array
  slot_id: number;
  book_id: string;
  bookshelf_item_id: string; // Needed for the onHover enlarging and the Celebration modal
  external_id: string | null;
  title: string;
  author: string;
  cover_image_url: string | null;
  custom_cover_url: string | null;
  custom_page_count?: number | null; // The new user entered custom page count!
  page_count_estimate: number | null; // Our old page_count column..
  page_count_exact?: number | null;   // .. now split into two distinct columns
  current_page?: number | null; // From the Reading_Journey table
  horizon_slot: number | null; // Needed for Horizon recognition!
}

export interface CanonicalWork {
  id: string;
  display_title: string | null;
  display_author: string | null;
  original_year: number | null;
  anchor_ol_work_id: string;
  created_at: string;
  updated_at: string;
}

export interface CanonicalWorkMember {
  canonical_work_id: string;
  ol_work_id: string;
  is_anchor: boolean;
  edition_count: number | null;
}

export interface BookshelfItem {
  bookshelf_item_id: string;
  status_id: number;
  user_rating: number | null;
  book_id: number; // It's an integer in our Postgres db!
  canonical_work_id: string | null; // Phase 2 (#365); null until backfill
  external_id: string | null;
  title: string;
  author: string;
  cover_image_url: string | null;
  custom_cover_url: string | null;
  horizon_slot: number | null;
  page_count_estimate: number | null; // Our old page_count column..
  page_count_exact?: number | null;   // .. now split into two distinct columns
  recommendation_context: Recommendation[];
  review: string | null;
  journeys: ReadingJourney[];
  has_shelved_journey?: boolean; // Part of the fallback query. Not needed but kept as fallback!
  stored_current_page?: number;
  custom_page_count?: number | null;
  added_at: string;
  first_publish_year: number | null; // Needed here for the BookshelfClient sorting. Will be the integer or null, hence no `?`
  original_year: number | null; 
  display_title: string | null;
  display_author: string | null;
  tags: Tag[];
}

export interface Recommendation {
  id: string;
  bookshelf_item_id: string;
  recommended_by: string;
  link?: string | null;
  notes?: string | null;
}

export interface ReadingJourney {
  id: string;
  started_at: string;
  finished_at: string | null;
  current_page: number;
  iteration: number;
  notes?: string | null;
  log_post_id?: string | null;
  rekindled?: boolean;
  note_type?: string | null;
  pages_read?: number | null;
  log_post_created_at?: string | null;
}

export interface Tag {
  id: number;
  name: string;
  // created_at exists in the database for internal reference but is not used in the UI for now
}

export type BookshelfVisibility = 'private' | 'friends' | 'public';

export type FriendshipStatus = 'pending' | 'accepted' | 'rejected';

export type ProfileFriendshipState = 'none' | 'outgoing' | 'incoming' | 'friends';

// The other user on a friendship row in `/friends`
export interface FriendshipPerson {
  id: string;
  username: string;
  first_name: string | null;
  profile_image_url: string | null;
}

// One `/friends` row: the friendship id, the other person, and when the row was created
export interface FriendshipListItem {
  friendship_id: string;
  person: FriendshipPerson;
  created_at: string;
}

export interface User {
  id: string;
  username: string;
  first_name: string | null;
  bio: string | null;
  profile_image_url: string | null;
  favorite_quote: string | null; // Attribution not demanded. Those curious enough will look up where it's from 🌿
  joined_at: string;
  default_session_minutes: number; // Never null. User preference first hand, fallback to default 10
  bookshelf_visibility: BookshelfVisibility; // Private until the owner opens the gate.
}

export interface PublicProfile {
  id: string;
  username: string;
  first_name: string | null;
  bio: string | null;
  profile_image_url: string | null;
  favorite_quote: string | null;
  joined_at: string;
}

export type ProfileFavoriteCategory = 'reading_experience' | 'author' | 'content_creator';

export interface ProfileFavorite {
  id: number;
  category: ProfileFavoriteCategory;
  display_order: number;
  label: string;
  subtitle: string | null;
  bookshelf_item_id: string | null;
  external_id: string | null;
  cover_image_url: string | null;
  custom_cover_url: string | null;
}