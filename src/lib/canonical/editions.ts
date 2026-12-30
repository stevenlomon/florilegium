import {
  fetchEditionsForOlWork,
  readEditionsCache,
  writeEditionsCache,
} from '@/lib/api';
import { ensureCanonicalForIdentifier } from '@/lib/canonical/cluster';
import { mapPool, resolveOlWorkId } from '@/lib/canonical/ol';
import { findClassicSeedByOlWorkId } from '@/lib/canonical/seed-classics';
import { MEMBER_FETCH_CONCURRENCY } from '@/lib/constants';
import { findCanonicalByMemberOlWorkId, listMembers } from '@/lib/db/canonical';
import type { Edition } from '@/lib/types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

async function resolveMemberWorkIds(identifier: string): Promise<{ cacheKeys: string[]; olWorkIds: string[] }> {
  if (UUID.test(identifier)) {
    const members = await listMembers(identifier);
    return {
      cacheKeys: [identifier, ...members.map((member) => member.ol_work_id)],
      olWorkIds: members.map((member) => member.ol_work_id),
    };
  }

  const directCanonical = await findCanonicalByMemberOlWorkId(identifier);
  if (directCanonical) {
    const members = await listMembers(directCanonical.id);
    return {
      cacheKeys: [identifier, directCanonical.id, directCanonical.anchor_ol_work_id],
      olWorkIds: members.map((member) => member.ol_work_id),
    };
  }

  const olWorkId = await resolveOlWorkId(identifier);
  const canonical = await findCanonicalByMemberOlWorkId(olWorkId);
  if (canonical) {
    const members = await listMembers(canonical.id);
    return {
      cacheKeys: [identifier, olWorkId, canonical.id, canonical.anchor_ol_work_id],
      olWorkIds: members.map((member) => member.ol_work_id),
    };
  }

  const seed = findClassicSeedByOlWorkId(olWorkId);
  if (seed) {
    return {
      cacheKeys: [identifier, olWorkId, seed.anchor_ol_work_id],
      olWorkIds: [...seed.member_ol_work_ids],
    };
  }

  return {
    cacheKeys: [identifier, olWorkId],
    olWorkIds: [olWorkId],
  };
}

export async function getEditionsForCanonicalWork(identifier: string): Promise<Edition[]> {
  const cached = readEditionsCache(identifier);
  if (cached) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return cached;
  }

  const startTime = Date.now();
  try {
    await ensureCanonicalForIdentifier(identifier);
  } catch (error) {
    console.warn(`[canonical] clustering skipped for ${identifier}:`, error);
  }

  const pool = await resolveMemberWorkIds(identifier);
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
  if (elapsed < 1400) {
    await new Promise((resolve) => setTimeout(resolve, 1400 - elapsed));
  }

  for (const key of [...pool.cacheKeys, ...pool.olWorkIds]) {
    writeEditionsCache(key, merged);
  }

  return merged;
}
