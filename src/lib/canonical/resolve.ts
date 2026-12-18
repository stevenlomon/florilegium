// Resolve an OL work / edition / canonical id onto the Canonical Work edition pool.
// See comment at the top of canonical.ts and editions.ts; I'm thinking the same for this file

import { findCanonicalByMemberOlWorkId, getCanonicalWork, listMembers } from '@/lib/db/canonical';
import { resolveOlWorkId } from '@/lib/api';
import { findClassicSeedByOlWorkId } from '@/lib/canonical/seed-classics';

const OL_ID = /^OL\d+[WM]$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type EditionPoolResolution = {
  canonicalWorkId: string | null;
  requestedOlWorkId: string | null;
  olWorkIds: string[];
};

export async function resolveEditionPool(identifier: string): Promise<EditionPoolResolution> {
  if (UUID.test(identifier)) {
    const canonical = await getCanonicalWork(identifier);
    if (!canonical) {
      throw new Error(`Canonical work ${identifier} was not found`);
    }
    const members = await listMembers(canonical.id);
    return {
      canonicalWorkId: canonical.id,
      requestedOlWorkId: members.find((member) => member.is_anchor)?.ol_work_id ?? members[0]?.ol_work_id ?? null,
      olWorkIds: members.map((member) => member.ol_work_id),
    };
  }

  if (!OL_ID.test(identifier)) {
    throw new Error(`Unrecognized edition-pool identifier: ${identifier}`);
  }

  const olWorkId = await resolveOlWorkId(identifier);
  const fromDb = await findCanonicalByMemberOlWorkId(olWorkId);
  if (fromDb) {
    const members = await listMembers(fromDb.id);
    return {
      canonicalWorkId: fromDb.id,
      requestedOlWorkId: olWorkId,
      olWorkIds: members.map((member) => member.ol_work_id),
    };
  }

  // Seed list is the Slice B source of truth even if the importer has not been re-run.
  const seed = findClassicSeedByOlWorkId(olWorkId);
  if (seed) {
    return {
      canonicalWorkId: null,
      requestedOlWorkId: olWorkId,
      olWorkIds: [...seed.member_ol_work_ids],
    };
  }

  return {
    canonicalWorkId: null,
    requestedOlWorkId: olWorkId,
    olWorkIds: [olWorkId],
  };
}

export async function resolveCanonicalWorkIdForIdentifier(identifier: string | null | undefined): Promise<string | null> {
  if (!identifier) return null;

  if (UUID.test(identifier)) {
    const canonical = await getCanonicalWork(identifier);
    return canonical?.id ?? null;
  }

  if (!OL_ID.test(identifier)) return null;

  const olWorkId = await resolveOlWorkId(identifier);
  const canonical = await findCanonicalByMemberOlWorkId(olWorkId);
  return canonical?.id ?? null;
}
