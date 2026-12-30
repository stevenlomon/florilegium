const LATIN_LETTER = /[A-Za-z]/;
const NON_LATIN_LETTER = /[^\u0000-\u007F]/;

const SEPARATE_WORK_LABEL =
  /\b(adaptation|adaptations|graphic novel|graphic novels|comic books|comics|cartoons|retelling|abridged|abridgment|abridgement|criticism|critical essays|interpretations of|complete works|collected works|complete novels|selected works|omnibus|sequel|companion)\b/i;
const CRITICISM_SUBJECT = /\bcriticism\b/i;
const COMIC_CALL_NUMBER = /\b741\.5\b/;

export function normalizeTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\b(the|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function bigrams(value: string): string[] {
  if (value.length < 2) return value ? [value] : [];
  const grams: string[] = [];
  for (let i = 0; i < value.length - 1; i += 1) {
    grams.push(value.slice(i, i + 2));
  }
  return grams;
}

export function titleSimilarity(a: string, b: string): number {
  const left = normalizeTitle(a);
  const right = normalizeTitle(b);
  if (!left || !right) return 0;
  if (left === right) return 1;

  const leftGrams = bigrams(left);
  const rightGrams = bigrams(right);
  if (leftGrams.length === 0 || rightGrams.length === 0) return 0;

  const rightCounts = new Map<string, number>();
  for (const gram of rightGrams) {
    rightCounts.set(gram, (rightCounts.get(gram) ?? 0) + 1);
  }

  let overlap = 0;
  for (const gram of leftGrams) {
    const count = rightCounts.get(gram) ?? 0;
    if (count > 0) {
      overlap += 1;
      rightCounts.set(gram, count - 1);
    }
  }

  return (2 * overlap) / (leftGrams.length + rightGrams.length);
}

function recordLabel(title: string, subtitle?: string | null): string {
  return subtitle ? `${title} ${subtitle}` : title;
}

function isFictionSubject(subject: string): boolean {
  if (/\bgraphic novels?\b/i.test(subject) && !/\bfiction\b/i.test(subject)) return false;
  return /\b(fiction|novels?|novela|romans?|nouvelles)\b/i.test(subject);
}

export function isSeparateWorkRecord(
  title: string,
  subjects: string[] = [],
  subtitle?: string | null
): boolean {
  if (SEPARATE_WORK_LABEL.test(recordLabel(title, subtitle))) return true;
  if (subjects.some((subject) => COMIC_CALL_NUMBER.test(subject))) return true;

  const adaptationSubjects = subjects.filter((subject) =>
    /\b(adaptation|adaptations|graphic novels?|comic books|comics|cartoons|retelling|abridged|abridgment)\b/i.test(subject)
  ).length;
  const fictionCount = subjects.filter(isFictionSubject).length;

  if (adaptationSubjects > 0) {
    if (fictionCount > 0) return adaptationSubjects >= fictionCount;
    return adaptationSubjects * 2 >= subjects.length;
  }

  if (subjects.some((subject) => CRITICISM_SUBJECT.test(subject)) && fictionCount === 0) {
    return true;
  }

  return false;
}

function normalizeAuthor(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function latinAuthors(names: string[]): string[] {
  return names
    .map(normalizeAuthor)
    .filter((name) => name && LATIN_LETTER.test(name) && !NON_LATIN_LETTER.test(name));
}

export function latinAuthorsOverlap(left: string[] = [], right: string[] = []): boolean {
  const leftLatin = latinAuthors(left);
  const rightLatin = latinAuthors(right);
  if (leftLatin.length === 0 || rightLatin.length === 0) return false;
  const rightSet = new Set(rightLatin);
  return leftLatin.some((name) => rightSet.has(name));
}

export function authorsCompatible(left: string[] = [], right: string[] = []): boolean {
  if (latinAuthorsOverlap(left, right)) return true;

  const leftLatin = latinAuthors(left);
  const rightLatin = latinAuthors(right);
  if (leftLatin.length > 0 && rightLatin.length > 0) return false;

  const leftHasNonLatin = left.some((name) => NON_LATIN_LETTER.test(name));
  const rightHasNonLatin = right.some((name) => NON_LATIN_LETTER.test(name));
  if (leftLatin.length === 0 && leftHasNonLatin) return true;
  if (rightLatin.length === 0 && rightHasNonLatin) return true;

  return false;
}

export function preferredLatinLabel(values: string[] = []): string | null {
  return values.find((value) => LATIN_LETTER.test(value) && !NON_LATIN_LETTER.test(value)) ?? values[0] ?? null;
}

export function aliasSet(values: Array<string | null | undefined>): Set<string> {
  const aliases = new Set<string>();
  for (const value of values) {
    if (!value) continue;
    const normalized = normalizeTitle(value.replace(/\.$/, ''));
    if (normalized) aliases.add(normalized);
  }
  return aliases;
}

export function aliasesOverlap(left: Set<string>, right: Set<string>): boolean {
  for (const alias of left) {
    if (right.has(alias)) return true;
  }
  return false;
}

function isbnKeys(value: string): string[] {
  const compact = value.replace(/[^0-9Xx]/g, '').toUpperCase();
  if (!compact) return [];
  const keys = [compact];
  if (compact.length === 13 && compact.startsWith('978')) keys.push(compact.slice(3, 12));
  if (compact.length === 10) keys.push(compact.slice(0, 9));
  return keys;
}

export function sharedIdentifier(left: string[] = [], right: string[] = []): boolean {
  if (left.length === 0 || right.length === 0) return false;
  const rightSet = new Set(right.flatMap(isbnKeys));
  return left.flatMap(isbnKeys).some((value) => rightSet.has(value));
}
