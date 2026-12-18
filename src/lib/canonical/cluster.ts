// Grok:
// Lazy Canonical Work glue for Slice D (#342).
// Runs when a work first enters detail, shelf, add, search, or the Edition Switcher.
// Never blocks the page on an uncertain mapping: singleton fallback, provisional when the gate fails.

// This file... oh my lord. 
// Super high level:
// This comes after Open Library's own clustering. They do the first grouping. We are repairing the places where
// that grouping spilit one book into many. Mostly from translations being treated as their own work. 
// When a work shows up, all the code below asks three questions:
// 1. Do we already know this OL work as a Canonical Work member?
// 2. Is it on the curated classics seed list?
// 3. Otherwise, search Open Library for similar titles and auto-anchor

// I just wanna be happy with and quality ensuring the result of all of this right now haha

import { fetchWithRetry, resolveOlWorkId } from '@/lib/api';
import {
  CLUSTER_FETCH_CONCURRENCY,
  CLUSTER_SEARCH_LIMIT,
  TITLE_SIMILARITY_MIN,
} from '@/lib/constants';
import { passesConfidenceGate } from '@/lib/canonical/gate';
import {
  attachMember,
  createCanonicalWork,
  findCanonicalByMemberOlWorkId,
  getCanonicalWork,
} from '@/lib/db/canonical';
import { pool } from '@/lib/db';
import {
  authorsCompatible,
  isAdaptationRecord,
  isCriticismRecord,
  isOmnibusTitle,
  preferredLatinAuthor,
  titleSimilarity,
} from '@/lib/canonical/normalize';
import { findClassicSeedByOlWorkId } from '@/lib/canonical/seed-classics';
import type { CanonicalWork } from '@/lib/types';

const OL_ID = /^OL\d+[WM]$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE_URL = 'https://openlibrary.org';

type OlCandidate = {
  olWorkId: string;
  title: string;
  subtitle: string | null;
  authors: string[];
  editionCount: number;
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
  return key.replace('/works/', '');
}

async function fetchSearchDocs(params: URLSearchParams): Promise<OlCandidate[]> {
  const res = await fetchWithRetry(`${BASE_URL}/search.json?${params.toString()}`, {
    headers: headers(),
    signal: AbortSignal.timeout(10000),
    next: { revalidate: 3600 },
  });
  if (!res.ok) {
    throw new Error(`Open Library API returned status: ${res.status}`);
  }

  const data = await res.json();
  return (data.docs || [])
    .map((doc: { key?: string; title?: string; subtitle?: string; author_name?: string[]; edition_count?: number; subject?: string[] }) => {
      const olWorkId = workIdFromKey(doc.key);
      if (!olWorkId || !doc.title) return null;
      return {
        olWorkId,
        title: doc.title,
        subtitle: doc.subtitle || null,
        authors: doc.author_name || [],
        editionCount: doc.edition_count || 0,
        subjects: doc.subject || [],
      } satisfies OlCandidate;
    })
    .filter((doc: OlCandidate | null): doc is OlCandidate => doc !== null);
}

async function fetchOlWorkSummary(olWorkId: string): Promise<OlCandidate | null> {
  const params = new URLSearchParams({
    q: `key:/works/${olWorkId}`,
    fields: 'key,title,subtitle,author_name,edition_count,subject',
    limit: '1',
  });
  const docs = await fetchSearchDocs(params);
  return docs[0] ?? null;
}

async function searchTitleCandidates(title: string): Promise<OlCandidate[]> {
  const params = new URLSearchParams({
    title,
    fields: 'key,title,subtitle,author_name,edition_count,subject',
    limit: String(CLUSTER_SEARCH_LIMIT),
    sort: 'editions',
  });
  return fetchSearchDocs(params);
}

async function findCanonicalForSeed(olWorkId: string): Promise<CanonicalWork | null> {
  const seed = findClassicSeedByOlWorkId(olWorkId);
  if (!seed) return null;

  for (const memberId of seed.member_ol_work_ids) {
    const existing = await findCanonicalByMemberOlWorkId(memberId);
    if (existing) {
      await attachMember({
        canonicalWorkId: existing.id,
        olWorkId,
        isAnchor: olWorkId === seed.anchor_ol_work_id,
      });
      return existing;
    }
  }

  const created = await createCanonicalWork({
    display_title: seed.display_title,
    display_author: seed.display_author,
    original_year: seed.original_year,
    status: 'confirmed',
  });

  for (const memberId of seed.member_ol_work_ids) {
    await attachMember({
      canonicalWorkId: created.id,
      olWorkId: memberId,
      isAnchor: memberId === seed.anchor_ol_work_id,
    });
  }

  return created;
}

async function createSingleton(work: OlCandidate, status: CanonicalWork['status'] = 'confirmed'): Promise<CanonicalWork> {
  const created = await createCanonicalWork({
    display_title: work.title,
    display_author: preferredLatinAuthor(work.authors),
    status,
  });
  const member = await attachMember({
    canonicalWorkId: created.id,
    olWorkId: work.olWorkId,
    isAnchor: true,
  });

  if (member.canonical_work_id !== created.id) {
    const existing = await getCanonicalWork(member.canonical_work_id);
    if (existing) return existing;
  }

  return created;
}

async function findCanonicalAmongCandidates(candidates: OlCandidate[]): Promise<CanonicalWork | null> {
  for (const candidate of candidates) {
    const existing = await findCanonicalByMemberOlWorkId(candidate.olWorkId);
    if (existing) return existing;
  }
  return null;
}

async function mapPool<T>(items: T[], limit: number, mapper: (item: T) => Promise<void>): Promise<void> {
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      await mapper(items[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
}

export async function ensureCanonicalForOlWorkId(olWorkId: string): Promise<CanonicalWork | null> {
  const resolvedId = await resolveOlWorkId(olWorkId);
  const existing = await findCanonicalByMemberOlWorkId(resolvedId)
    ?? (resolvedId !== olWorkId ? await findCanonicalByMemberOlWorkId(olWorkId) : null);
  if (existing) return existing;

  const seeded = await findCanonicalForSeed(resolvedId);
  if (seeded) return seeded;

  let work: OlCandidate | null = null;
  try {
    work = await fetchOlWorkSummary(resolvedId);
  } catch (error) {
    console.warn(`[canonical] could not load OL work ${resolvedId}:`, error);
  }

  // A timeout or empty OL lookup must not persist a Canonical Work titled with the raw OL id.
  if (!work) return null;

  if (
    isOmnibusTitle(work.title)
    || isAdaptationRecord(work.title, work.subjects, work.subtitle)
    || isCriticismRecord(work.title, work.subjects, work.subtitle)
  ) {
    return createSingleton(work);
  }

  let candidates: OlCandidate[] = [];
  try {
    candidates = await searchTitleCandidates(work.title);
  } catch (error) {
    console.warn(`[canonical] title search failed for ${resolvedId}:`, error);
    return createSingleton(work, 'provisional');
  }

  const compatible = candidates.filter((candidate) => {
    if (
      isOmnibusTitle(candidate.title)
      || isAdaptationRecord(candidate.title, candidate.subjects, candidate.subtitle)
      || isCriticismRecord(candidate.title, candidate.subjects, candidate.subtitle)
    ) return false;
    if (titleSimilarity(work.title, candidate.title) < TITLE_SIMILARITY_MIN) return false;
    return authorsCompatible(work.authors, candidate.authors);
  });

  if (!compatible.some((candidate) => candidate.olWorkId === work.olWorkId)) {
    compatible.unshift(work);
  }

  compatible.sort((a, b) => b.editionCount - a.editionCount);
  const top = compatible[0] ?? work;
  const second = compatible[1];
  const similarity = titleSimilarity(work.title, top.title);
  const confirmed = passesConfidenceGate({
    titleSimilarity: similarity,
    topEditionCount: top.editionCount,
    secondEditionCount: second?.editionCount ?? 0,
  });

  const existingCluster = await findCanonicalAmongCandidates(compatible);
  const status = confirmed ? 'confirmed' : 'provisional';

  if (!confirmed) {
    console.warn('[canonical provisional]', {
      olWorkId: resolvedId,
      title: work.title,
      anchor: top.olWorkId,
      similarity,
      topEditionCount: top.editionCount,
      secondEditionCount: second?.editionCount ?? 0,
    });
  }

  if (existingCluster) {
    await attachMember({
      canonicalWorkId: existingCluster.id,
      olWorkId: resolvedId,
      isAnchor: resolvedId === top.olWorkId,
    });
    return existingCluster;
  }

  const created = await createCanonicalWork({
    display_title: top.title,
    display_author: preferredLatinAuthor(top.authors) ?? preferredLatinAuthor(work.authors),
    status,
  });

  await attachMember({
    canonicalWorkId: created.id,
    olWorkId: top.olWorkId,
    isAnchor: true,
  });

  if (work.olWorkId !== top.olWorkId) {
    const attached = await attachMember({
      canonicalWorkId: created.id,
      olWorkId: work.olWorkId,
      isAnchor: false,
    });
    if (attached.canonical_work_id !== created.id) {
      const raced = await getCanonicalWork(attached.canonical_work_id);
      if (raced) return raced;
    }
  }

  return created;
}

export async function ensureCanonicalForIdentifier(identifier: string): Promise<CanonicalWork | null> {
  if (UUID.test(identifier)) {
    return getCanonicalWork(identifier);
  }
  if (!OL_ID.test(identifier)) return null;

  const olWorkId = await resolveOlWorkId(identifier);
  return ensureCanonicalForOlWorkId(olWorkId);
}

export async function ensureCanonicalsForOlWorkIds(olWorkIds: string[]): Promise<void> {
  const unique = [...new Set(olWorkIds.filter(Boolean))];
  await mapPool(unique, CLUSTER_FETCH_CONCURRENCY, async (olWorkId) => {
    try {
      await ensureCanonicalForOlWorkId(olWorkId);
    } catch (error) {
      console.warn(`[canonical] clustering skipped for ${olWorkId}:`, error);
    }
  });
}

export async function attachCanonicalToBookshelfItem(params: {
  bookshelfItemId: string;
  userId: string;
  canonicalWorkId: string;
}): Promise<void> {
  await pool.query(
    `
      UPDATE "Bookshelf_Item"
      SET canonical_work_id = COALESCE(canonical_work_id, $1)
      WHERE id = $2 AND user_id = $3
    `,
    [params.canonicalWorkId, params.bookshelfItemId, params.userId]
  );
}
