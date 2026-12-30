import { canJoinWorks, type WorkMatchRecord } from '@/lib/canonical/match';
import { isSeparateWorkRecord } from '@/lib/canonical/normalize';
import { findClassicSeedByOlWorkId } from '@/lib/canonical/seed-classics';

function findRoot(parent: Map<string, string>, id: string): string {
  const current = parent.get(id) ?? id;
  if (current === id) return id;
  const root = findRoot(parent, current);
  parent.set(id, root);
  return root;
}

// In-memory grouping for one search window. Seed members unite even when titles differ.
// Alias / ISBN joins use whatever aliases the caller already attached.
export function groupSearchWindowRecords(works: WorkMatchRecord[]): WorkMatchRecord[][] {
  const parent = new Map<string, string>();
  for (const work of works) parent.set(work.olWorkId, work.olWorkId);

  for (const work of works) {
    const seed = findClassicSeedByOlWorkId(work.olWorkId);
    if (!seed) continue;
    for (const memberId of seed.member_ol_work_ids) {
      if (!parent.has(memberId)) continue;
      parent.set(findRoot(parent, memberId), findRoot(parent, work.olWorkId));
    }
  }

  for (let i = 0; i < works.length; i += 1) {
    for (let j = i + 1; j < works.length; j += 1) {
      const left = works[i];
      const right = works[j];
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
    list.push(work);
    groups.set(root, list);
  }

  return [...groups.values()];
}
