// Title / author helpers for the new auto-anchoring.
// Matching uses fuzzy titles, not author-string equality: OL author lists are original-script,
// Anonymous, or translator-polluted. Author checks only reject clearly different Latin names.

// formatAuthor.ts is similar but clears author names for *display*
// Otherwise we use a lot of `toLowerCase().trim()` and `title.toLowerCase().includes(term)`
// This is the first file that:
// * strips articles and punctuation so `The Iliad` and `Iliad` can match
// * scores title closeness with Dice bigrams (this is a whole rabbit hole of its own haha)
// * treats original-script authors as non-blocking (['Ὅμηρος'] and ['Homer'] should be compatible; ['Rosemary Sutcliff'] and ['Homer'] should not)
// * rejects adaptations, criticism, and omnibus titles

const LATIN_LETTER = /[A-Za-z]/;
const NON_LATIN_LETTER = /[^\u0000-\u007F]/;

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

export function isOmnibusTitle(title: string): boolean {
  return /\b(complete works|collected works|complete novels|selected works|omnibus)\b/i.test(title);
}

export function isAdaptationRecord(title: string, subjects: string[] = []): boolean {
  const haystack = `${title} ${subjects.join(' ')}`;
  return /\b(adaptation|adaptations|graphic novel|graphic novels|comic books|comics|cartoons|retelling|abridged|abridgment)\b/i.test(haystack);
}

export function isCriticismRecord(subjects: string[] = []): boolean {
  return subjects.some((subject) => /\bcriticism\b/i.test(subject));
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

export function authorsCompatible(left: string[] = [], right: string[] = []): boolean {
  const leftLatin = latinAuthors(left);
  const rightLatin = latinAuthors(right);

  if (leftLatin.length > 0 && rightLatin.length > 0) {
    const rightSet = new Set(rightLatin);
    return leftLatin.some((name) => rightSet.has(name));
  }

  // Original-script names cannot be compared as Latin strings, so they do not block a title match.
  const leftHasNonLatin = left.some((name) => NON_LATIN_LETTER.test(name));
  const rightHasNonLatin = right.some((name) => NON_LATIN_LETTER.test(name));
  if (leftLatin.length === 0 && leftHasNonLatin) return true;
  if (rightLatin.length === 0 && rightHasNonLatin) return true;

  // Missing authors are not a free pass onto someone else's cluster.
  return false;
}

export function preferredLatinAuthor(names: string[] = []): string | null {
  return names.find((name) => LATIN_LETTER.test(name) && !NON_LATIN_LETTER.test(name)) ?? names[0] ?? null;
}
