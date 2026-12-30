import { TITLE_SIMILARITY_ALIAS_MIN, TITLE_SIMILARITY_MIN } from '@/lib/constants';
import {
  aliasesOverlap,
  aliasSet,
  authorsCompatible,
  isSeparateWorkRecord,
  latinAuthorsOverlap,
  sharedIdentifier,
  titleSimilarity,
} from '@/lib/canonical/normalize';

export type WorkMatchRecord = {
  olWorkId: string;
  title: string;
  subtitle?: string | null;
  authors: string[];
  subjects?: string[];
  editionCount?: number;
  aliases?: string[];
  identifiers?: string[];
};

export function needsAliasLookup(left: WorkMatchRecord, right: WorkMatchRecord): boolean {
  if (isSeparateWorkRecord(left.title, left.subjects, left.subtitle)) return false;
  if (isSeparateWorkRecord(right.title, right.subjects, right.subtitle)) return false;
  if (!authorsCompatible(left.authors, right.authors)) return false;
  const similarity = titleSimilarity(left.title, right.title);
  if (similarity >= TITLE_SIMILARITY_MIN) return false;
  if (similarity < TITLE_SIMILARITY_ALIAS_MIN) return false;
  return true;
}

export function canJoinWorks(left: WorkMatchRecord, right: WorkMatchRecord): boolean {
  if (left.olWorkId === right.olWorkId) return true;
  if (isSeparateWorkRecord(left.title, left.subjects, left.subtitle)) return false;
  if (isSeparateWorkRecord(right.title, right.subjects, right.subtitle)) return false;
  if (!authorsCompatible(left.authors, right.authors)) return false;

  if (titleSimilarity(left.title, right.title) >= TITLE_SIMILARITY_MIN) return true;

  // Alias / ISBN joins need overlapping Latin authors. Original-script names may
  // not block a clear title match, but they must not let an adaptation edition
  // titled "Iliad" swallow Homer.
  if (!latinAuthorsOverlap(left.authors, right.authors)) return false;

  const leftAliases = aliasSet([left.title, left.subtitle, ...(left.aliases ?? [])]);
  const rightAliases = aliasSet([right.title, right.subtitle, ...(right.aliases ?? [])]);
  if (aliasesOverlap(leftAliases, rightAliases)) return true;

  return sharedIdentifier(left.identifiers, right.identifiers);
}
