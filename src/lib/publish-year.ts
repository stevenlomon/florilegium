// Refactored out of api.ts and moved here
// Open Library editions.json returns newest printings first. A short edition
// window therefore misses the original year: The Turn of the Screw's first 50
// editions are 2016–2020, while search first_publish_year is 1898.

// Pulls a four-digit year out of an Open Library edition publish_date.
// Dates arrive as "1898", "November 6, 2003", or sometimes with no year at all.
export function parseEditionPublishYear(publishDate: unknown): number | null {
  if (!publishDate) return null;
  const match = String(publishDate).match(/\b(\d{4})\b/);
  if (!match) return null;
  const year = parseInt(match[1], 10);
  return year > 0 ? year : null;
}

// Returns the earliest parseable year in a fetched editions list.
// This is fallback only! editions.json is newest-first, so a short window
// can miss the original publication year.
export function earliestEditionYear(editions: Array<{ publish_date?: unknown }>): number | null {
  const years = editions
    .map((edition) => parseEditionPublishYear(edition.publish_date))
    .filter((year): year is number => year !== null);
  return years.length > 0 ? Math.min(...years) : null;
}

// Chooses the year the Detailed View Page should show.
// The work-level search first_publish_year takes priority, including negative BCE years.
// Use the edition-window year only when search has no work year as a fallback.
export function resolveWorkPublishYear(
  searchYear: number | null | undefined,
  editionYear: number | null | undefined
): number | null {
  if (typeof searchYear === 'number') return searchYear;
  if (typeof editionYear === 'number') return editionYear;
  return null;
}
