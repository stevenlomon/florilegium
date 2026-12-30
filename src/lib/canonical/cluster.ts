import {
  CLUSTER_FETCH_CONCURRENCY,
  CLUSTER_SEARCH_LIMIT,
} from '@/lib/constants';
import { canJoinWorks, needsAliasLookup, type WorkMatchRecord } from '@/lib/canonical/match';
import {
  enrichWorkAliases,
  fetchOlWorkSummary,
  isOlIdentifier,
  mapPool,
  resolveOlWorkId,
  searchTitleCandidates,
} from '@/lib/canonical/ol';
import { preferredLatinLabel, isSeparateWorkRecord } from '@/lib/canonical/normalize';
import { findClassicSeedByOlWorkId } from '@/lib/canonical/seed-classics';
import {
  absorbCanonicalWork,
  attachMember,
  createCanonicalWork,
  findCanonicalByMemberOlWorkId,
  getCanonicalWork,
  listMembers,
  setCanonicalAnchor,
  updateCanonicalLabels,
} from '@/lib/db/canonical';
import type { CanonicalWork } from '@/lib/types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let clusterLock: Promise<void> = Promise.resolve();

async function withClusterLock<T>(fn: () => Promise<T>): Promise<T> {
  let release: () => void = () => undefined;
  const previous = clusterLock;
  clusterLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

async function ensureSeedCluster(olWorkId: string): Promise<CanonicalWork | null> {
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
      for (const seedMember of seed.member_ol_work_ids) {
        await attachMember({
          canonicalWorkId: existing.id,
          olWorkId: seedMember,
          isAnchor: seedMember === seed.anchor_ol_work_id,
        });
      }
      await setCanonicalAnchor({
        canonicalWorkId: existing.id,
        anchorOlWorkId: seed.anchor_ol_work_id,
      });
      await updateCanonicalLabels(existing.id, {
        display_title: seed.display_title,
        display_author: seed.display_author,
        original_year: seed.original_year,
      });
      return (await getCanonicalWork(existing.id)) ?? existing;
    }
  }

  const created = await createCanonicalWork({
    display_title: seed.display_title,
    display_author: seed.display_author,
    original_year: seed.original_year,
    anchor_ol_work_id: seed.anchor_ol_work_id,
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

async function createSingleton(work: WorkMatchRecord): Promise<CanonicalWork> {
  const created = await createCanonicalWork({
    display_title: preferredLatinLabel([work.title]) ?? work.title,
    display_author: preferredLatinLabel(work.authors),
    anchor_ol_work_id: work.olWorkId,
  });
  const member = await attachMember({
    canonicalWorkId: created.id,
    olWorkId: work.olWorkId,
    isAnchor: true,
    editionCount: work.editionCount ?? null,
  });

  if (member.canonical_work_id !== created.id) {
    const existing = await getCanonicalWork(member.canonical_work_id);
    if (existing) return existing;
  }

  return created;
}

async function maybeEnrich(left: WorkMatchRecord, right: WorkMatchRecord): Promise<[WorkMatchRecord, WorkMatchRecord]> {
  if (!needsAliasLookup(left, right) && !needsAliasLookup(right, left)) {
    return [left, right];
  }
  const [enrichedLeft, enrichedRight] = await Promise.all([
    enrichWorkAliases(left),
    enrichWorkAliases(right),
  ]);
  return [enrichedLeft, enrichedRight];
}

async function collectJoinableMembers(work: WorkMatchRecord): Promise<WorkMatchRecord[]> {
  let candidates: WorkMatchRecord[] = [];
  try {
    candidates = await searchTitleCandidates(work.title, CLUSTER_SEARCH_LIMIT);
  } catch (error) {
    console.warn(`[canonical] title search failed for ${work.olWorkId}:`, error);
    return [work];
  }

  const joinable: WorkMatchRecord[] = [work];
  for (const candidate of candidates) {
    if (candidate.olWorkId === work.olWorkId) continue;
    if (isSeparateWorkRecord(candidate.title, candidate.subjects, candidate.subtitle)) continue;

    const [left, right] = await maybeEnrich(work, candidate);
    if (canJoinWorks(left, right)) {
      joinable.push(right);
    }
  }

  const unique = new Map<string, WorkMatchRecord>();
  for (const member of joinable) unique.set(member.olWorkId, member);
  return [...unique.values()];
}

function pickAnchor(members: WorkMatchRecord[]): WorkMatchRecord {
  return [...members].sort((a, b) => (b.editionCount ?? 0) - (a.editionCount ?? 0))[0];
}

async function attachJoinableToCanonical(
  canonical: CanonicalWork,
  members: WorkMatchRecord[]
): Promise<CanonicalWork> {
  const joinableIds = new Set(members.map((member) => member.olWorkId));

  for (const member of members) {
    const existing = await findCanonicalByMemberOlWorkId(member.olWorkId);
    if (existing && existing.id !== canonical.id) {
      const otherMembers = await listMembers(existing.id);
      const canAbsorb = otherMembers.every((other) => joinableIds.has(other.ol_work_id));
      if (!canAbsorb) continue;
      await absorbCanonicalWork(canonical.id, existing.id);
    }

    await attachMember({
      canonicalWorkId: canonical.id,
      olWorkId: member.olWorkId,
      editionCount: member.editionCount ?? null,
    });
  }

  const stored = await listMembers(canonical.id);
  const ranked = [...members].sort((a, b) => (b.editionCount ?? 0) - (a.editionCount ?? 0));
  const nextAnchor = ranked[0]?.olWorkId
    ?? stored.find((member) => member.is_anchor)?.ol_work_id
    ?? canonical.anchor_ol_work_id;

  if (nextAnchor !== canonical.anchor_ol_work_id) {
    await setCanonicalAnchor({ canonicalWorkId: canonical.id, anchorOlWorkId: nextAnchor });
  } else {
    await setCanonicalAnchor({ canonicalWorkId: canonical.id, anchorOlWorkId: canonical.anchor_ol_work_id });
  }

  return (await getCanonicalWork(canonical.id)) ?? canonical;
}

async function completeSeedClusterIfNeeded(
  olWorkId: string,
  existing: CanonicalWork
): Promise<CanonicalWork> {
  const seed = findClassicSeedByOlWorkId(olWorkId);
  if (!seed) return existing;

  const members = await listMembers(existing.id);
  const memberIds = new Set(members.map((member) => member.ol_work_id));
  const complete = seed.member_ol_work_ids.every((memberId) => memberIds.has(memberId))
    && existing.anchor_ol_work_id === seed.anchor_ol_work_id;
  if (complete) return existing;

  return (await ensureSeedCluster(olWorkId)) ?? existing;
}

export async function findExistingCanonicalForIdentifier(identifier: string): Promise<CanonicalWork | null> {
  if (UUID.test(identifier)) {
    return getCanonicalWork(identifier);
  }
  if (!isOlIdentifier(identifier)) return null;

  const direct = await findCanonicalByMemberOlWorkId(identifier);
  if (direct) return direct;

  if (!identifier.toUpperCase().endsWith('M')) return null;

  const olWorkId = await resolveOlWorkId(identifier);
  return findCanonicalByMemberOlWorkId(olWorkId);
}

export async function ensureCanonicalForOlWorkId(olWorkId: string): Promise<CanonicalWork | null> {
  return withClusterLock(() => ensureCanonicalForOlWorkIdUnlocked(olWorkId));
}

async function ensureCanonicalForOlWorkIdUnlocked(olWorkId: string): Promise<CanonicalWork | null> {
  const existingMember = await findCanonicalByMemberOlWorkId(olWorkId);
  if (existingMember) {
    return completeSeedClusterIfNeeded(olWorkId, existingMember);
  }

  const resolvedId = await resolveOlWorkId(olWorkId);
  const existing = resolvedId !== olWorkId
    ? await findCanonicalByMemberOlWorkId(resolvedId)
    : null;
  if (existing) {
    return completeSeedClusterIfNeeded(resolvedId, existing);
  }

  const seeded = await ensureSeedCluster(resolvedId);
  if (seeded) return seeded;

  let work: WorkMatchRecord | null = null;
  try {
    work = await fetchOlWorkSummary(resolvedId);
  } catch (error) {
    console.warn(`[canonical] could not load OL work ${resolvedId}:`, error);
  }
  if (!work) return existing;

  if (isSeparateWorkRecord(work.title, work.subjects, work.subtitle)) {
    return existing ?? createSingleton(work);
  }

  const joinable = await collectJoinableMembers(work);

  for (const member of joinable) {
    const existingCluster = await findCanonicalByMemberOlWorkId(member.olWorkId);
    if (existingCluster) {
      return attachJoinableToCanonical(existingCluster, joinable);
    }
  }

  if (existing) {
    return attachJoinableToCanonical(existing, joinable);
  }

  const anchor = pickAnchor(joinable);
  const created = await createCanonicalWork({
    display_title: preferredLatinLabel(joinable.map((member) => member.title)) ?? anchor.title,
    display_author: preferredLatinLabel(anchor.authors) ?? preferredLatinLabel(work.authors),
    anchor_ol_work_id: anchor.olWorkId,
  });

  return attachJoinableToCanonical(created, joinable);
}

export async function ensureCanonicalForIdentifier(identifier: string): Promise<CanonicalWork | null> {
  if (UUID.test(identifier)) {
    return getCanonicalWork(identifier);
  }
  if (!isOlIdentifier(identifier)) return null;

  if (!identifier.toUpperCase().endsWith('M')) {
    const existing = await findCanonicalByMemberOlWorkId(identifier);
    if (existing) {
      return withClusterLock(() => completeSeedClusterIfNeeded(identifier, existing));
    }
  }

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

function findRoot(parent: Map<string, string>, id: string): string {
  const current = parent.get(id) ?? id;
  if (current === id) return id;
  const root = findRoot(parent, current);
  parent.set(id, root);
  return root;
}

async function applySeedIfPresent(canonical: CanonicalWork, members: WorkMatchRecord[]): Promise<void> {
  const stored = await listMembers(canonical.id);
  const seedMember = stored.find((member) => findClassicSeedByOlWorkId(member.ol_work_id))
    ?? members.find((member) => findClassicSeedByOlWorkId(member.olWorkId));
  if (!seedMember) return;

  const seedId = 'ol_work_id' in seedMember ? seedMember.ol_work_id : seedMember.olWorkId;
  const seed = findClassicSeedByOlWorkId(seedId);
  const seeded = await ensureSeedCluster(seedId);
  if (!seeded || !seed) return;

  const joinable = members.filter((candidate) =>
    !isSeparateWorkRecord(candidate.title, candidate.subjects, candidate.subtitle)
  );
  await attachJoinableToCanonical(seeded, joinable);
  await setCanonicalAnchor({
    canonicalWorkId: seeded.id,
    anchorOlWorkId: seed.anchor_ol_work_id,
  });
}

async function persistWindowGroup(members: WorkMatchRecord[]): Promise<void> {
  if (members.length === 0) return;

  for (const member of members) {
    const existing = await findCanonicalByMemberOlWorkId(member.olWorkId);
    if (!existing) continue;
    const updated = await attachJoinableToCanonical(existing, members);
    await applySeedIfPresent(updated, members);
    return;
  }

  if (members.length === 1) {
    const created = await createSingleton(members[0]);
    await applySeedIfPresent(created, members);
    return;
  }

  const anchor = pickAnchor(members);
  const created = await createCanonicalWork({
    display_title: preferredLatinLabel(members.map((member) => member.title)) ?? anchor.title,
    display_author: preferredLatinLabel(anchor.authors),
    anchor_ol_work_id: anchor.olWorkId,
  });
  const updated = await attachJoinableToCanonical(created, members);
  await applySeedIfPresent(updated, members);
}

export async function clusterSearchWindow(records: WorkMatchRecord[]): Promise<void> {
  const unique = new Map<string, WorkMatchRecord>();
  for (const record of records) {
    if (record.olWorkId) unique.set(record.olWorkId, record);
  }
  const works = [...unique.values()];
  if (works.length === 0) return;

  await withClusterLock(async () => {
    const parent = new Map<string, string>();
    for (const work of works) parent.set(work.olWorkId, work.olWorkId);

    const enriched = new Map<string, WorkMatchRecord>();
    async function enrichCached(work: WorkMatchRecord): Promise<WorkMatchRecord> {
      const cached = enriched.get(work.olWorkId);
      if (cached) return cached;
      const next = await enrichWorkAliases(work);
      enriched.set(work.olWorkId, next);
      unique.set(work.olWorkId, next);
      return next;
    }

    for (const work of works) {
      const seed = findClassicSeedByOlWorkId(work.olWorkId);
      if (!seed) continue;
      for (const memberId of seed.member_ol_work_ids) {
        if (!parent.has(memberId)) continue;
        parent.set(findRoot(parent, memberId), findRoot(parent, work.olWorkId));
      }
    }

    const aliasCandidates = works.filter((work, index) =>
      works.some((other, otherIndex) =>
        otherIndex !== index && (needsAliasLookup(work, other) || needsAliasLookup(other, work))
      )
    );
    await mapPool(aliasCandidates, CLUSTER_FETCH_CONCURRENCY, async (work) => {
      await enrichCached(work);
    });

    for (let i = 0; i < works.length; i += 1) {
      for (let j = i + 1; j < works.length; j += 1) {
        const left = unique.get(works[i].olWorkId) ?? works[i];
        const right = unique.get(works[j].olWorkId) ?? works[j];
        if (isSeparateWorkRecord(left.title, left.subjects, left.subtitle)) continue;
        if (isSeparateWorkRecord(right.title, right.subjects, right.subtitle)) continue;
        if (!canJoinWorks(left, right)) continue;
        parent.set(findRoot(parent, right.olWorkId), findRoot(parent, left.olWorkId));
      }
    }

    const groups = new Map<string, WorkMatchRecord[]>();
    for (const work of works) {
      const root = findRoot(parent, work.olWorkId);
      const list = groups.get(root) ?? [];
      list.push(unique.get(work.olWorkId) ?? work);
      groups.set(root, list);
    }

    for (const members of groups.values()) {
      try {
        await persistWindowGroup(members);
      } catch (error) {
        console.warn('[canonical] search-window persist skipped:', error);
      }
    }
  });
}
