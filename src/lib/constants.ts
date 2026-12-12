export const OPEN_LIBRARY_PAGE_SEARCH_RESULT_LIMIT = 20; // To match Open Library's standard pagination
export const SUMMARY_CHARACTER_LIMIT = 1000;
export const MAX_EDITIONS_FOR_PAGE_COUNT_ESTIMATE = 50; // Fast initial fetch for average page calculation
export const MAX_EDITIONS_FOR_EDITION_SWITCHER = 200;   // Deep dive when user explicitly opens the switcher
export const COLLAPSED_TAGS_LIMIT = 6; // Changed from 10 to 6 for now, let's see how it feels in production!
export const PROFILE_FAVORITE_SUBTITLE_MAX = 250;
export const SWIPE_THRESHOLD_PX = 60; // A swipe must travel ≥60px to count