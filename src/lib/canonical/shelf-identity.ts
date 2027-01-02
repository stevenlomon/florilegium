// Ways Resting in Bookshelf and add-to-shelf treat two Open Library ids as one book:
// exact chosen external_id, a stored canonical_work_id, a sibling member work id,
// or an edition id that belongs to the same work. Existing shelf rows may still
// store an edition id and a null canonical_work_id.

export function shelfRowMatchesCanonicalSibling(
  row: { canonicalWorkId: string | null; externalId: string | null },
  canonicalId: string,
  memberOlWorkIds: string[]
): boolean {
  if (row.canonicalWorkId && row.canonicalWorkId === canonicalId) return true;
  if (row.externalId && memberOlWorkIds.includes(row.externalId)) return true;
  return false;
}

export function shelfRowMatchesBookIdentity(
  row: { canonicalWorkId: string | null; externalId: string | null },
  identity: {
    identifier: string;
    workIds: string[];
    editionIds: string[];
    canonicalId: string | null;
  }
): boolean {
  if (row.externalId && row.externalId === identity.identifier) return true;
  if (identity.canonicalId && shelfRowMatchesCanonicalSibling(row, identity.canonicalId, identity.workIds)) {
    return true;
  }
  if (row.externalId && identity.workIds.includes(row.externalId)) return true;
  if (row.externalId && identity.editionIds.includes(row.externalId)) return true;
  return false;
}
