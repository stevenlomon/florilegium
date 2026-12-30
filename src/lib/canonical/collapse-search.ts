import { clusterSearchWindow } from '@/lib/canonical/cluster';
import type { WorkMatchRecord } from '@/lib/canonical/match';
import { findCanonicalsByMemberOlWorkIds } from '@/lib/db/canonical';
import type { CanonicalWork } from '@/lib/types';

function workIdFromHit(hit: { id?: string; key?: string }): string | null {
  if (hit.id) return hit.id;
  if (hit.key) return hit.key.replace('/works/', '');
  return null;
}

function pickRepresentativeIndex<T>(
  indexes: number[],
  hits: T[],
  canonical: CanonicalWork,
  getWorkId: (hit: T) => string | null
): number {
  const anchorIndex = indexes.find((index) => getWorkId(hits[index]) === canonical.anchor_ol_work_id);
  return anchorIndex ?? indexes[0];
}

function dropdownRecord(hit: {
  id: string;
  title: string;
  authors: { name: string }[];
  subjects?: string[];
  edition_count?: number;
}): WorkMatchRecord {
  return {
    olWorkId: hit.id,
    title: hit.title,
    authors: hit.authors.map((author) => author.name),
    subjects: hit.subjects ?? [],
    editionCount: hit.edition_count ?? 0,
  };
}

function archiveRecord(hit: Record<string, unknown>): WorkMatchRecord | null {
  const olWorkId = workIdFromHit(hit as { key?: string });
  if (!olWorkId || typeof hit.title !== 'string') return null;
  return {
    olWorkId,
    title: hit.title,
    subtitle: typeof hit.subtitle === 'string' ? hit.subtitle : null,
    authors: Array.isArray(hit.author_name) ? hit.author_name.filter((name): name is string => typeof name === 'string') : [],
    editionCount: typeof hit.edition_count === 'number' ? hit.edition_count : 0,
    subjects: Array.isArray(hit.subject) ? hit.subject.filter((subject): subject is string => typeof subject === 'string') : [],
  };
}

export async function collapseDropdownHits<T extends { id: string; title: string; authors: { name: string }[]; subjects?: string[]; edition_count?: number }>(
  hits: T[]
): Promise<T[]> {
  await clusterSearchWindow(hits.map(dropdownRecord));
  const workIds = hits.map((hit) => hit.id).filter(Boolean);
  const canonicals = await findCanonicalsByMemberOlWorkIds(workIds);

  const groups = new Map<string, number[]>();
  hits.forEach((hit, index) => {
    const canonical = canonicals.get(hit.id);
    const groupKey = canonical?.id ?? `singleton:${hit.id}`;
    const list = groups.get(groupKey) ?? [];
    list.push(index);
    groups.set(groupKey, list);
  });

  const collapsed: T[] = [];
  for (const indexes of groups.values()) {
    const firstCanonical = canonicals.get(hits[indexes[0]].id);
    const chosenIndex = firstCanonical
      ? pickRepresentativeIndex(indexes, hits, firstCanonical, (hit) => hit.id)
      : indexes[0];
    const chosen = hits[chosenIndex];
    if (!firstCanonical) {
      collapsed.push(chosen);
      continue;
    }

    const coverHit = indexes
      .map((index) => hits[index] as T & { cover_image?: string; default_edition_id?: string | null })
      .find((hit) => Boolean(hit.cover_image));
    const display = coverHit ?? chosen;

    collapsed.push({
      ...display,
      id: firstCanonical.anchor_ol_work_id,
      title: firstCanonical.display_title || display.title,
      authors: firstCanonical.display_author
        ? [{ name: firstCanonical.display_author }]
        : display.authors,
    });
  }

  return collapsed;
}

export async function collapseArchiveHits(
  hits: Record<string, unknown>[]
): Promise<Record<string, unknown>[]> {
  await clusterSearchWindow(
    hits.map(archiveRecord).filter((record): record is WorkMatchRecord => record !== null)
  );

  const workIds = hits
    .map((hit) => workIdFromHit(hit as { key?: string }))
    .filter((id): id is string => Boolean(id));

  const canonicals = await findCanonicalsByMemberOlWorkIds(workIds);

  const groups = new Map<string, number[]>();
  hits.forEach((hit, index) => {
    const workId = workIdFromHit(hit as { key?: string });
    const canonical = workId ? canonicals.get(workId) : undefined;
    const groupKey = canonical?.id ?? `singleton:${workId ?? index}`;
    const list = groups.get(groupKey) ?? [];
    list.push(index);
    groups.set(groupKey, list);
  });

  const collapsed: Record<string, unknown>[] = [];
  for (const indexes of groups.values()) {
    const firstId = workIdFromHit(hits[indexes[0]] as { key?: string });
    const canonical = firstId ? canonicals.get(firstId) : undefined;
    const chosenIndex = canonical
      ? pickRepresentativeIndex(indexes, hits, canonical, (hit) => workIdFromHit(hit as { key?: string }))
      : indexes[0];
    const coverIndex = indexes.find((index) => Boolean(hits[index].cover_i));
    const chosen = { ...(coverIndex != null ? hits[coverIndex] : hits[chosenIndex]) };

    if (canonical) {
      chosen.key = `/works/${canonical.anchor_ol_work_id}`;
      if (canonical.display_title) chosen.title = canonical.display_title;
      if (canonical.display_author) chosen.author_name = [canonical.display_author];
      if (canonical.original_year != null) chosen.first_publish_year = canonical.original_year;
    }

    collapsed.push(chosen);
  }

  return collapsed;
}
