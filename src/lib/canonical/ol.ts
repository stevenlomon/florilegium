import { fetchWithRetry } from '@/lib/api';
import { EDITIONS_FETCH_FOR_ALIAS_MATCH } from '@/lib/constants';
import type { WorkMatchRecord } from '@/lib/canonical/match';

const BASE_URL = 'https://openlibrary.org';
const OL_ID = /^OL\d+[WM]$/i;
const MAX_WORK_REDIRECTS = 5;
const olWorkIdCache = new Map<string, string>();
const olEditionIdsCache = new Map<string, string[]>();
const EDITION_ID_PAGE_SIZE = 100;
const EDITION_ID_PAGE_CAP = 50;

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

export function isOlIdentifier(value: string): boolean {
  return OL_ID.test(value);
}

async function followOlWorkRedirect(olWorkId: string): Promise<string> {
  const cached = olWorkIdCache.get(olWorkId);
  if (cached) return cached;

  let current = olWorkId;
  const seen = new Set<string>();
  let resolvedCleanly = false;

  for (let hop = 0; hop < MAX_WORK_REDIRECTS; hop += 1) {
    if (seen.has(current)) break;
    seen.add(current);

    try {
      const res = await fetchWithRetry(`${BASE_URL}/works/${current}.json`, {
        headers: headers(),
      });
      if (!res.ok) break;

      const data = await res.json();
      if (data?.type?.key === '/type/redirect') {
        const nextId = workIdFromKey(data.location);
        if (!nextId || nextId === current) break;
        current = nextId;
        continue;
      }

      const keyId = workIdFromKey(data?.key);
      if (keyId) current = keyId;
      resolvedCleanly = true;
      break;
    } catch {
      break;
    }
  }

  if (resolvedCleanly) olWorkIdCache.set(olWorkId, current);
  return current;
}

export async function resolveOlWorkId(identifier: string): Promise<string> {
  const cached = olWorkIdCache.get(identifier);
  if (cached) return cached;

  let olWorkId = identifier;

  if (identifier.toUpperCase().endsWith('M')) {
    const bookRes = await fetchWithRetry(`${BASE_URL}/books/${identifier}.json`, {
      headers: headers(),
    });
    if (!bookRes.ok) {
      throw new Error(`Open Library API returned status: ${bookRes.status}`);
    }

    const bookData = await bookRes.json();
    if (bookData.works && bookData.works.length > 0 && bookData.works[0].key) {
      olWorkId = bookData.works[0].key.split('/').pop();
    } else {
      throw new Error(`Could not resolve edition ${identifier} to a parent work`);
    }
  }

  const resolved = await followOlWorkRedirect(olWorkId);
  if (resolved !== olWorkId || olWorkIdCache.has(olWorkId)) {
    olWorkIdCache.set(identifier, resolved);
  }
  return resolved;
}

// All Open Library edition id:s for one work, including coverless printings.
// The already-on-shelf check needs the full list; the Edition Switcher fetch drops editions without covers.
export async function listEditionIdsForOlWork(olWorkId: string): Promise<string[]> {
  const cached = olEditionIdsCache.get(olWorkId);
  if (cached) return cached;

  const editionIds: string[] = [];
  let offset = 0;

  for (let page = 0; page < EDITION_ID_PAGE_CAP; page += 1) {
    const params = new URLSearchParams({
      limit: String(EDITION_ID_PAGE_SIZE),
      offset: String(offset),
    });
    const res = await fetchWithRetry(
      `${BASE_URL}/works/${olWorkId}/editions.json?${params.toString()}`,
      {
        headers: headers(),
        next: { revalidate: 3600 },
      }
    );
    if (!res.ok) {
      throw new Error(`Open Library API returned status: ${res.status}`);
    }

    const data = await res.json();
    const entries = Array.isArray(data.entries) ? data.entries : [];
    for (const edition of entries) {
      const editionId = typeof edition?.key === 'string' ? edition.key.split('/').pop() : null;
      if (editionId) editionIds.push(editionId);
    }

    if (entries.length < EDITION_ID_PAGE_SIZE) break;
    offset += EDITION_ID_PAGE_SIZE;
  }

  olEditionIdsCache.set(olWorkId, editionIds);
  return editionIds;
}

type SearchDoc = {
  key?: string;
  title?: string;
  subtitle?: string;
  author_name?: string[];
  edition_count?: number;
  subject?: string[];
};

function candidateFromDoc(doc: SearchDoc): WorkMatchRecord | null {
  const olWorkId = workIdFromKey(doc.key);
  if (!olWorkId || !doc.title) return null;
  return {
    olWorkId,
    title: doc.title,
    subtitle: doc.subtitle || null,
    authors: doc.author_name || [],
    editionCount: doc.edition_count || 0,
    subjects: doc.subject || [],
  };
}

async function fetchSearchDocs(params: URLSearchParams): Promise<WorkMatchRecord[]> {
  const res = await fetchWithRetry(`${BASE_URL}/search.json?${params.toString()}`, {
    headers: headers(),
    next: { revalidate: 3600 },
  });
  if (!res.ok) {
    throw new Error(`Open Library API returned status: ${res.status}`);
  }

  const data = await res.json();
  return (data.docs || [])
    .map((doc: SearchDoc) => candidateFromDoc(doc))
    .filter((doc: WorkMatchRecord | null): doc is WorkMatchRecord => doc !== null);
}

export async function fetchOlWorkSummary(olWorkId: string): Promise<WorkMatchRecord | null> {
  const params = new URLSearchParams({
    q: `key:/works/${olWorkId}`,
    fields: 'key,title,subtitle,author_name,edition_count,subject',
    limit: '1',
  });
  const docs = await fetchSearchDocs(params);
  return docs[0] ?? null;
}

export async function searchTitleCandidates(title: string, limit: number): Promise<WorkMatchRecord[]> {
  const fields = 'key,title,subtitle,author_name,edition_count,subject';
  // Title search alone misses romanization splits such as Dogra magra vs Dogura magura.
  // A general q search sees those siblings so alias / ISBN matching can still join them.
  const [byTitle, byQuery] = await Promise.all([
    fetchSearchDocs(new URLSearchParams({
      title,
      fields,
      limit: String(limit),
      sort: 'editions',
    })),
    fetchSearchDocs(new URLSearchParams({
      q: title,
      fields,
      limit: String(limit),
    })),
  ]);

  const unique = new Map<string, WorkMatchRecord>();
  for (const doc of [...byTitle, ...byQuery]) unique.set(doc.olWorkId, doc);
  return [...unique.values()];
}

export async function enrichWorkAliases(work: WorkMatchRecord): Promise<WorkMatchRecord> {
  if (work.aliases && work.identifiers) return work;

  const aliases = new Set<string>(work.aliases ?? []);
  const identifiers = new Set<string>(work.identifiers ?? []);
  aliases.add(work.title);
  if (work.subtitle) aliases.add(work.subtitle);

  try {
    const res = await fetchWithRetry(
      `${BASE_URL}/works/${work.olWorkId}/editions.json?limit=${EDITIONS_FETCH_FOR_ALIAS_MATCH}`,
      {
        headers: headers(),
        next: { revalidate: 3600 },
      }
    );
    if (res.ok) {
      const data = await res.json();
      for (const edition of data.entries || []) {
        if (edition.title) aliases.add(edition.title);
        if (edition.subtitle) aliases.add(edition.subtitle);
        for (const workTitle of edition.work_titles || []) aliases.add(workTitle);
        for (const isbn of [...(edition.isbn_13 || []), ...(edition.isbn_10 || [])]) {
          identifiers.add(isbn);
        }
        const extraIds = edition.identifiers && typeof edition.identifiers === 'object'
          ? Object.values(edition.identifiers).flat()
          : [];
        for (const extraId of extraIds) {
          if (typeof extraId === 'string' && extraId.trim()) identifiers.add(extraId.trim());
        }
        const notes = typeof edition.notes === 'string' ? edition.notes : edition.notes?.value;
        if (typeof notes === 'string') {
          const translated = notes.match(/Translation of:\s*(.+)$/im);
          if (translated?.[1]) aliases.add(translated[1]);
          const sourceTitle = notes.match(/Source title:\s*(.+)$/im);
          if (sourceTitle?.[1]) aliases.add(sourceTitle[1]);
        }
      }
    }
  } catch (error) {
    console.warn(`[canonical] could not load edition aliases for ${work.olWorkId}:`, error);
  }

  return {
    ...work,
    aliases: [...aliases],
    identifiers: [...identifiers],
  };
}

export async function mapPool<T, R>(items: T[], limit: number, mapper: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}
