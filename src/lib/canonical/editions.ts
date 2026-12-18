// Cross-work edition pool!! (#342).
// Canonical Work Members stay OL works despite the Edition Switcher presenting their printings together.

// Just like canonical.ts, I see this as dirty data cleaning. I am okay not fully understanding everything 
// that happens here as long as I take full responsibility on refining and polishing on the final
// result that makes its way to the end user's eyes

import {
  fetchEditionsForOlWork,
  readEditionsCache,
  writeEditionsCache,
} from '@/lib/api';
import { ensureCanonicalForIdentifier } from '@/lib/canonical/cluster';
import { resolveEditionPool } from '@/lib/canonical/resolve';
import { CACHE_HIT_LATENCY_MS, MEMBER_FETCH_CONCURRENCY, TARGET_LATENCY_MS } from '@/lib/constants';
import type { Edition } from '@/lib/types';

export function mergeEditions(lists: Edition[][]): Edition[] {
  const seen = new Set<string>();
  const merged: Edition[] = [];

  for (const list of lists) {
    for (const edition of list) {
      if (!edition.id || seen.has(edition.id)) continue;
      seen.add(edition.id);
      merged.push(edition);
    }
  }

  return merged;
}

async function mapPool<T, R>(items: T[], limit: number, mapper: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index]);
    }
  }

  const workerCount = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

export async function getEditionsForCanonicalWork(identifier: string): Promise<Edition[]> {
  const cached = readEditionsCache(identifier);
  if (cached) {
    await new Promise((resolve) => setTimeout(resolve, CACHE_HIT_LATENCY_MS));
    return cached;
  }

  const startTime = Date.now();
  try {
    await ensureCanonicalForIdentifier(identifier);
  } catch (error) {
    console.warn(`[canonical] clustering skipped for ${identifier}:`, error);
  }
  const pool = await resolveEditionPool(identifier);

  if (pool.canonicalWorkId) {
    const canonicalCached = readEditionsCache(pool.canonicalWorkId);
    if (canonicalCached) {
      writeEditionsCache(identifier, canonicalCached);
      await new Promise((resolve) => setTimeout(resolve, CACHE_HIT_LATENCY_MS));
      return canonicalCached;
    }
  }

  const settled = await mapPool(pool.olWorkIds, MEMBER_FETCH_CONCURRENCY, async (olWorkId) => {
    try {
      return { olWorkId, editions: await fetchEditionsForOlWork(olWorkId), error: null as Error | null };
    } catch (error) {
      return {
        olWorkId,
        editions: [] as Edition[],
        error: error instanceof Error ? error : new Error('Failed to fetch editions'),
      };
    }
  });

  if (settled.length > 0 && settled.every((result) => result.error)) {
    throw settled[0].error ?? new Error('Failed to fetch editions');
  }

  for (const result of settled) {
    if (result.error) {
      console.warn(`Skipping editions for member ${result.olWorkId}:`, result.error);
    }
  }

  const merged = mergeEditions(settled.map((result) => result.editions));

  const elapsed = Date.now() - startTime;
  if (elapsed < TARGET_LATENCY_MS) {
    await new Promise((resolve) => setTimeout(resolve, TARGET_LATENCY_MS - elapsed));
  }

  writeEditionsCache(identifier, merged);
  if (pool.canonicalWorkId) {
    writeEditionsCache(pool.canonicalWorkId, merged);
  }
  for (const olWorkId of pool.olWorkIds) {
    writeEditionsCache(olWorkId, merged);
  }

  return merged;
}
