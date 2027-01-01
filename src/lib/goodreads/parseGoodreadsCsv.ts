// See my reflection in resolveGoodreadsBook.ts. This is that same robotic data cleaning that is the work
// for the robots so that we can focus on human tasks

// Here is this file, summarized by Grok:
// This file turns a Goodreads library CSV export into clean rows Florilegium can import.
// It parses quoted CSV, including reviews with commas and line breaks, and unwraps Excel ISBN
// formulas such as ="978...". Exclusive shelves become statuses: to-read and currently-reading
// land as Intend to Read, read lands as Read, and did-not-finish lands as Dropped. Custom shelves
// become tags. Ratings of 0 stay unrated. Dates become YYYY-MM-DD. Review <br/> tags become
// newlines. Private notes, spoilers, owned copies, Goodreads Book Id, and current page are ignored
// in v1. Number of Pages is parsed, but the importer does not carry that count onto the shelf.

const EXCLUSIVE_SHELVES = new Set([
  'to-read',
  'currently-reading',
  'read',
  'did-not-finish',
]);

export type GoodreadsStatusId = 1 | 3 | 4;

export type ParsedGoodreadsRow = {
  title: string;
  author: string;
  additionalAuthors: string;
  isbn10: string | null;
  isbn13: string | null;
  rating: number | null;
  exclusiveShelf: string;
  statusId: GoodreadsStatusId;
  customShelves: string[];
  review: string | null;
  dateRead: string | null;
  dateAdded: string | null;
  numberOfPages: number | null;
};

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((csvRow) => csvRow.some((value) => value.trim() !== ''));
}

export function unwrapGoodreadsIsbn(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const unwrapped = trimmed.startsWith('="') && trimmed.endsWith('"')
    ? trimmed.slice(2, -1)
    : trimmed;
  const compact = unwrapped.replace(/[^0-9Xx]/g, '').toUpperCase();
  return compact || null;
}

export function mapExclusiveShelfToStatus(shelf: string): GoodreadsStatusId {
  if (shelf === 'read') return 3;
  if (shelf === 'did-not-finish') return 4;
  // currently-reading and to-read both land as Intend to Read in v1
  return 1;
}

export function parseGoodreadsDate(value: string): string | null {
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{4})[/-](\d{2})[/-](\d{2})$/);
  if (!match) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function normalizeGoodreadsReview(value: string): string | null {
  const normalized = value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  return normalized || null;
}

function parseRating(value: string): number | null {
  const rating = Number(value);
  if (!Number.isFinite(rating) || rating < 0.5 || rating > 5) return null;
  return rating;
}

function parsePageCount(value: string): number | null {
  const pages = Number(value);
  if (!Number.isFinite(pages) || pages <= 0) return null;
  return Math.round(pages);
}

function customShelvesFrom(bookshelves: string): string[] {
  const seen = new Set<string>();
  const shelves: string[] = [];

  for (const raw of bookshelves.split(',')) {
    const name = raw.trim();
    if (!name || EXCLUSIVE_SHELVES.has(name) || seen.has(name)) continue;
    seen.add(name);
    shelves.push(name.slice(0, 50));
  }

  return shelves;
}

export function parseGoodreadsCsv(text: string): ParsedGoodreadsRow[] {
  const rows = parseCsv(text);
  if (rows.length === 0) {
    throw new Error('The Goodreads CSV is empty.');
  }

  const headers = rows[0].map((header) => header.trim());
  const required = ['Title', 'Author', 'Exclusive Shelf'];
  for (const column of required) {
    if (!headers.includes(column)) {
      throw new Error(`The Goodreads CSV is missing the ${column} column.`);
    }
  }

  const indexOf = (column: string) => headers.indexOf(column);
  const cell = (row: string[], column: string) => {
    const index = indexOf(column);
    return index === -1 ? '' : (row[index] ?? '');
  };

  return rows.slice(1).map((row) => {
    const exclusiveShelf = cell(row, 'Exclusive Shelf').trim();
    return {
      title: cell(row, 'Title').trim(),
      author: cell(row, 'Author').trim(),
      additionalAuthors: cell(row, 'Additional Authors').trim(),
      isbn10: unwrapGoodreadsIsbn(cell(row, 'ISBN')),
      isbn13: unwrapGoodreadsIsbn(cell(row, 'ISBN13')),
      rating: parseRating(cell(row, 'My Rating')),
      exclusiveShelf,
      statusId: mapExclusiveShelfToStatus(exclusiveShelf),
      customShelves: customShelvesFrom(cell(row, 'Bookshelves')),
      review: normalizeGoodreadsReview(cell(row, 'My Review')),
      dateRead: parseGoodreadsDate(cell(row, 'Date Read')),
      dateAdded: parseGoodreadsDate(cell(row, 'Date Added')),
      numberOfPages: parsePageCount(cell(row, 'Number of Pages')),
    };
  }).filter((row) => row.title);
}
