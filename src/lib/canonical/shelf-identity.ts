// Same three ways Resting in Bookshelf and add-to-shelf treat two Open Library ids as one book:
// exact chosen external_id, a stored canonical_work_id, or a sibling member id.
// Existing shelf rows may still have a null canonical_work_id; member ids keep that case working.

export function shelfRowMatchesCanonicalSibling(
  row: { canonicalWorkId: string | null; externalId: string | null },
  canonicalId: string,
  memberOlWorkIds: string[]
): boolean {
  if (row.canonicalWorkId && row.canonicalWorkId === canonicalId) return true;
  if (row.externalId && memberOlWorkIds.includes(row.externalId)) return true;
  return false;
}
