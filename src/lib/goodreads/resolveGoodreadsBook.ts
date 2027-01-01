// This.. is a big file haha. I see this as robotic data cleaning and I'm getting more and more used to leave it 
// at that. I don't need to understand every single line of code here. The agents code better and faster than me, 
// that's a given. I wrote this in my Obsidian today:
// Our job as *human* developers is to harness the *inhuman* computation and execution power of AI agents. 
// Our job is to use our *bodily discernment* to get a crystal clear understanding of *the finished state* and  *the why*, 
// and then be the manager of everything that happens, delegating the agents from start to finish, end to end.

// Here is this file, summarized by Grok:
// This file takes one cleaned Goodreads row and finds the Open Library work Florilegium should import.
// It tries ISBN-13, then ISBN-10, then title plus author, then the author's editions. Titles are cleaned
// of series parentheses, edition suffixes, and subtitles. Authors match across "Last, First" order.
// Summary and study-guide records are rejected, so an ISBN cannot land on a SparkNotes-style stub.
// If no exact record exists, a closest-edition fallback may join one unique shared title phrase, one
// nearby edition title, or one unique series number. If Open Library has no connectable record, the
// row stays unmatched rather than guessed. The import then stores that work, not the Goodreads edition.

import { fetchWithRetry, getBookById } from '@/lib/api';
import { TITLE_SIMILARITY_MIN } from '@/lib/constants';
import { authorsCompatible, normalizeTitle, titleSimilarity } from '@/lib/canonical/normalize';
import { resolveOlWorkId } from '@/lib/canonical/ol';
import type { Book } from '@/lib/types';
import type { ParsedGoodreadsRow } from './parseGoodreadsCsv';

const BASE_URL = 'https://openlibrary.org';
const REJECTED_IMPORT_LABEL =
  /\b(summary|summaries|study guide|workbook|analysis of|calendar|cliffsnotes|sparknotes|notes from)\b/i;
const NON_LATIN_LETTER = /[^\u0000-\u007F]/;
const FALLBACK_EDITION_SIMILARITY_MIN = 0.5;
const FALLBACK_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'your', 'book', 'vol',
]);

export type GoodreadsResolvedMatch = {
  workId: string;
  title: string;
  fallback: boolean;
};

type SearchDoc = {
  key?: string;
  title?: string;
  author_name?: string[];
  subject?: string[];
};

type WorkRecord = {
  workId: string;
  title: string;
  authors: string[];
  subjects: string[];
};

function headers() {
  return {
    'Content-Type': 'application/json',
    'User-Agent': 'Florilegium/1.0 (steven.lennartsson@gmail.com)',
  };
}

function workIdFromKey(key: string | undefined): string | null {
  if (!key) return null;
  const match = key.match(/OL\d+W/i);
  return match ? match[0] : null;
}

export function searchTitle(title: string): string {
  return title
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .replace(/:\s*[^:]*\bedition\b.*$/i, '')
    .replace(/,?\s*vol\.?\s*\d+\s*$/i, '')
    .trim() || title;
}

export function mainTitle(title: string): string {
  return searchTitle(title)
    .split(/\s+or,\s+/i)[0]
    .split(':')[0]
    .replace(/[,\s]+$/g, '')
    .trim() || title;
}

export function goodreadsTitleVariants(title: string): string[] {
  const variants = [title, searchTitle(title), mainTitle(title)];
  for (const variant of [...variants]) {
    variants.push(variant.replace(/^(the|a|an)\s+/i, '').trim());
  }
  return [...new Set(variants.map((value) => value.trim()).filter(Boolean))];
}

function normalizeAuthorName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function authorTokens(name: string): string[] {
  return normalizeAuthorName(name.replace(',', ' '))
    .split(' ')
    .filter((token) => token.length > 1 && token !== 'jr' && token !== 'sr');
}

function reversedCommaName(name: string): string {
  if (!name.includes(',')) return name;
  const [last, first] = name.split(',').map((part) => part.trim());
  return first && last ? `${first} ${last}` : name;
}

export function importAuthorsCompatible(author: string, olAuthors: string[] = []): boolean {
  if (!author || olAuthors.length === 0) return true;
  if (authorsCompatible([author], olAuthors)) return true;

  const wanted = new Set(authorTokens(author));
  if (wanted.size === 0) return authorsCompatible([author], olAuthors);

  return olAuthors.some((olAuthor) => {
    const candidates = [olAuthor, reversedCommaName(olAuthor)];
    return candidates.some((candidate) => {
      if (authorsCompatible([author], [candidate])) return true;
      const got = authorTokens(candidate);
      if (got.length === 0) return false;
      const overlap = got.filter((token) => wanted.has(token));
      return overlap.length >= Math.min(wanted.size, got.length);
    });
  });
}

export function isRejectedImportRecord(title: string): boolean {
  return REJECTED_IMPORT_LABEL.test(title);
}

export function seriesNumberFromTitle(title: string): string | null {
  const hash = title.match(/#\s*(\d+(?:\.\d+)?)/);
  if (hash) return hash[1];
  const book = title.match(/\bBook\s+(\d+(?:\.\d+)?)\b/i);
  return book ? book[1] : null;
}

function significantTokens(title: string): string[] {
  return normalizeTitle(title)
    .split(' ')
    .filter((token) => token.length >= 4 && !FALLBACK_STOPWORDS.has(token));
}

export function sharedTitlePhrase(goodreadsTitle: string, olTitle: string): string | null {
  const left = significantTokens(goodreadsTitle);
  const right = new Set(significantTokens(olTitle));
  for (let size = Math.min(3, left.length); size >= 2; size -= 1) {
    for (let index = 0; index <= left.length - size; index += 1) {
      const phrase = left.slice(index, index + size);
      if (phrase.every((token) => right.has(token))) {
        return phrase.join(' ');
      }
    }
  }
  return null;
}

export function editionTitleLooksLikeFallback(goodreadsTitle: string, editionTitle: string): boolean {
  if (titlesCompatibleForImport(goodreadsTitle, editionTitle)) return true;
  return goodreadsTitleVariants(goodreadsTitle).some(
    (variant) => titleSimilarity(variant, editionTitle) >= FALLBACK_EDITION_SIMILARITY_MIN,
  );
}

export function titlesCompatibleForImport(goodreadsTitle: string, olTitle: string): boolean {
  const variants = goodreadsTitleVariants(goodreadsTitle);
  if (variants.some((variant) => titleSimilarity(variant, olTitle) >= TITLE_SIMILARITY_MIN)) {
    return true;
  }

  const olNorm = normalizeTitle(olTitle);
  const mainNorm = normalizeTitle(mainTitle(goodreadsTitle));
  if (mainNorm && olNorm === mainNorm) return true;

  return false;
}

function candidateAcceptable(row: ParsedGoodreadsRow, work: WorkRecord, options?: { allowLooseTitle?: boolean; isbnMatch?: boolean }): boolean {
  if (isRejectedImportRecord(work.title)) return false;

  const authorsOk = importAuthorsCompatible(row.author, work.authors);
  const titlesOk = titlesCompatibleForImport(row.title, work.title);

  if (options?.isbnMatch) {
    return authorsOk || titlesOk;
  }

  if (!authorsOk) return false;
  if (titlesOk) return true;
  if (options?.allowLooseTitle && work.authors.length > 0) {
    if (NON_LATIN_LETTER.test(work.title) && !NON_LATIN_LETTER.test(row.title)) return true;
  }
  return false;
}

async function fetchJson(url: string): Promise<unknown | null> {
  const res = await fetchWithRetry(url, { headers: headers() });
  if (!res.ok) return null;
  return res.json();
}

async function workRecordFromId(workId: string): Promise<WorkRecord | null> {
  const params = new URLSearchParams({
    q: `key:/works/${workId}`,
    fields: 'key,title,author_name,subject',
    limit: '1',
  });
  const data = await fetchJson(`${BASE_URL}/search.json?${params.toString()}`) as { docs?: SearchDoc[] } | null;
  const doc = data?.docs?.[0];
  if (doc?.title) {
    return {
      workId,
      title: doc.title,
      authors: doc.author_name ?? [],
      subjects: doc.subject ?? [],
    };
  }

  const work = await fetchJson(`${BASE_URL}/works/${workId}.json`) as { title?: string; subjects?: string[] } | null;
  if (!work?.title) return null;
  return {
    workId,
    title: work.title,
    authors: [],
    subjects: work.subjects ?? [],
  };
}

async function safeResolveWorkId(identifier: string): Promise<string | null> {
  try {
    return await resolveOlWorkId(identifier);
  } catch (error) {
    console.warn(`[goodreads] could not resolve ${identifier}:`, error);
    return null;
  }
}

async function acceptWork(row: ParsedGoodreadsRow, workId: string, options?: { allowLooseTitle?: boolean; isbnMatch?: boolean }): Promise<string | null> {
  const record = await workRecordFromId(workId);
  if (!record) return null;
  return candidateAcceptable(row, record, options) ? workId : null;
}

async function workIdFromIsbn(row: ParsedGoodreadsRow, isbn: string): Promise<string | null> {
  try {
    const edition = await fetchJson(`${BASE_URL}/isbn/${isbn}.json`) as {
      key?: string;
      title?: string;
      works?: Array<{ key?: string }>;
    } | null;

    if (edition) {
      const workKey = edition.works?.[0]?.key;
      const fromWork = workIdFromKey(workKey);
      if (fromWork) {
        const accepted = await acceptWork(row, fromWork, { isbnMatch: true });
        if (accepted) return accepted;
      } else if (typeof edition.key === 'string') {
        const editionId = edition.key.split('/').pop();
        const resolved = editionId ? await safeResolveWorkId(editionId) : null;
        if (resolved) {
          const accepted = await acceptWork(row, resolved, { isbnMatch: true });
          if (accepted) return accepted;
        }
      }
    }
  } catch (error) {
    console.warn(`[goodreads] ISBN lookup failed for ${isbn}:`, error);
  }

  try {
    const params = new URLSearchParams({
      isbn,
      fields: 'key,title,author_name,subject',
      limit: '5',
    });
    const data = await fetchJson(`${BASE_URL}/search.json?${params.toString()}`) as { docs?: SearchDoc[] } | null;
    for (const doc of data?.docs ?? []) {
      const workId = workIdFromKey(doc.key);
      if (!workId || !doc.title) continue;
      const accepted = await acceptWork(row, workId, { isbnMatch: true });
      if (accepted) return accepted;
    }
  } catch (error) {
    console.warn(`[goodreads] ISBN search failed for ${isbn}:`, error);
  }

  return null;
}

async function searchDocs(params: URLSearchParams): Promise<SearchDoc[]> {
  const data = await fetchJson(`${BASE_URL}/search.json?${params.toString()}`) as { docs?: SearchDoc[] } | null;
  return data?.docs ?? [];
}

async function workIdFromSearch(row: ParsedGoodreadsRow, docs: SearchDoc[], allowLooseTitle: boolean): Promise<string | null> {
  const acceptable: WorkRecord[] = [];

  for (const doc of docs) {
    const workId = workIdFromKey(doc.key);
    if (!workId || !doc.title) continue;
    const record: WorkRecord = {
      workId,
      title: doc.title,
      authors: doc.author_name ?? [],
      subjects: doc.subject ?? [],
    };
    if (candidateAcceptable(row, record)) {
      return workId;
    }
    if (allowLooseTitle && candidateAcceptable(row, record, { allowLooseTitle: true })) {
      acceptable.push(record);
    }
  }

  return acceptable.length === 1 ? acceptable[0].workId : null;
}

async function workIdFromTitleAuthor(row: ParsedGoodreadsRow): Promise<string | null> {
  for (const title of goodreadsTitleVariants(row.title)) {
    const titled = await searchDocs(new URLSearchParams({
      title,
      author: row.author,
      fields: 'key,title,author_name,subject',
      limit: '8',
    }));
    const titledMatch = await workIdFromSearch(row, titled, true);
    if (titledMatch) return titledMatch;

    const queried = await searchDocs(new URLSearchParams({
      q: `${title} ${row.author}`,
      fields: 'key,title,author_name,subject',
      limit: '8',
    }));
    const queriedMatch = await workIdFromSearch(row, queried, true);
    if (queriedMatch) return queriedMatch;
  }

  return null;
}

function editionIsbns(edition: { isbn_13?: string[]; isbn_10?: string[] }): string[] {
  return [...(edition.isbn_13 ?? []), ...(edition.isbn_10 ?? [])]
    .map((isbn) => isbn.replace(/[^0-9Xx]/g, '').toUpperCase())
    .filter(Boolean);
}

async function workSeriesPosition(workId: string): Promise<string | null> {
  const work = await fetchJson(`${BASE_URL}/works/${workId}.json`) as {
    series?: Array<{ position?: string }>;
  } | null;
  const position = work?.series?.find((entry) => entry.position)?.position;
  return position ? String(position) : null;
}

async function workIdFromAuthorEditions(row: ParsedGoodreadsRow): Promise<string | null> {
  const docs = await searchDocs(new URLSearchParams({
    author: row.author,
    fields: 'key,title,author_name,subject',
    limit: '10',
  }));

  const isbnCandidates = [row.isbn13, row.isbn10]
    .filter((isbn): isbn is string => Boolean(isbn))
    .map((isbn) => isbn.replace(/[^0-9Xx]/g, '').toUpperCase());

  const authorWorks: Array<{ workId: string; title: string }> = [];

  for (const doc of docs) {
    const workId = workIdFromKey(doc.key);
    if (!workId || !doc.title) continue;
    if (isRejectedImportRecord(doc.title)) continue;
    if (!importAuthorsCompatible(row.author, doc.author_name ?? [])) continue;
    authorWorks.push({ workId, title: doc.title });
    if (titlesCompatibleForImport(row.title, doc.title)) {
      return workId;
    }
  }

  for (const work of authorWorks) {
    const editions = await fetchJson(`${BASE_URL}/works/${work.workId}/editions.json?limit=50`) as {
      entries?: Array<{ title?: string; isbn_13?: string[]; isbn_10?: string[] }>;
    } | null;

    for (const edition of editions?.entries ?? []) {
      if (isbnCandidates.some((isbn) => editionIsbns(edition).includes(isbn))) {
        return work.workId;
      }
      if (edition.title && titlesCompatibleForImport(row.title, edition.title)) {
        const titledWork = authorWorks.find((candidate) => titlesCompatibleForImport(edition.title!, candidate.title));
        return titledWork?.workId ?? work.workId;
      }
    }
  }

  return null;
}

async function fallbackMatchFromAuthorWorks(row: ParsedGoodreadsRow): Promise<GoodreadsResolvedMatch | null> {
  const docs = await searchDocs(new URLSearchParams({
    author: row.author,
    fields: 'key,title,author_name,subject',
    limit: '20',
  }));

  const authorWorks: Array<{ workId: string; title: string }> = [];
  for (const doc of docs) {
    const workId = workIdFromKey(doc.key);
    if (!workId || !doc.title) continue;
    if (isRejectedImportRecord(doc.title)) continue;
    if (!importAuthorsCompatible(row.author, doc.author_name ?? [])) continue;
    authorWorks.push({ workId, title: doc.title });
  }

  const phraseMatches = authorWorks.filter((work) => sharedTitlePhrase(row.title, work.title));
  if (phraseMatches.length === 1) {
    return { workId: phraseMatches[0].workId, title: phraseMatches[0].title, fallback: true };
  }

  for (const work of authorWorks) {
    const editions = await fetchJson(`${BASE_URL}/works/${work.workId}/editions.json?limit=50`) as {
      entries?: Array<{ title?: string }>;
    } | null;
    const editionHit = (editions?.entries ?? []).some(
      (edition) => edition.title && editionTitleLooksLikeFallback(row.title, edition.title),
    );
    if (editionHit) {
      return { workId: work.workId, title: work.title, fallback: true };
    }
  }

  const seriesNumber = seriesNumberFromTitle(row.title);
  if (!seriesNumber) return null;

  const seriesMatches: Array<{ workId: string; title: string }> = [];
  for (const work of authorWorks) {
    const position = await workSeriesPosition(work.workId);
    if (position === seriesNumber) {
      seriesMatches.push(work);
    }
  }

  if (seriesMatches.length === 1) {
    return { workId: seriesMatches[0].workId, title: seriesMatches[0].title, fallback: true };
  }

  return null;
}

export async function resolveGoodreadsMatch(row: ParsedGoodreadsRow): Promise<GoodreadsResolvedMatch | null> {
  const isbnCandidates = [row.isbn13, row.isbn10].filter((isbn): isbn is string => Boolean(isbn));

  for (const isbn of isbnCandidates) {
    const workId = await workIdFromIsbn(row, isbn);
    if (workId) {
      const record = await workRecordFromId(workId);
      return { workId, title: record?.title ?? row.title, fallback: false };
    }
  }

  if (!row.title || !row.author) return null;

  const titled = await workIdFromTitleAuthor(row);
  if (titled) {
    const record = await workRecordFromId(titled);
    return { workId: titled, title: record?.title ?? row.title, fallback: false };
  }

  const editionMatch = await workIdFromAuthorEditions(row);
  if (editionMatch) {
    const record = await workRecordFromId(editionMatch);
    return { workId: editionMatch, title: record?.title ?? row.title, fallback: false };
  }

  return fallbackMatchFromAuthorWorks(row);
}

export async function resolveGoodreadsWorkId(row: ParsedGoodreadsRow): Promise<string | null> {
  const match = await resolveGoodreadsMatch(row);
  return match?.workId ?? null;
}

export async function resolveGoodreadsBook(row: ParsedGoodreadsRow): Promise<Book | null> {
  const match = await resolveGoodreadsMatch(row);
  if (!match) return null;
  return getBookById(match.workId);
}
