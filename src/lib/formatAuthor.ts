const SURNAME_PARTICLES = ['van', 'von', 'de', 'di', 'del', 'le', 'la', 'el', 'dos', 'du'];

// English cataloguing keeps `du` and `van` with the surname:
// Daphne du Maurier → du Maurier, Daphne
// Vincent van Gogh → van Gogh, Vincent
// Multi-word Dutch prefixes are checked before single `van`:
// Bessel van der Kolk → van der Kolk, Bessel
// Other lowercase particles stay with the given names: Charles de Gaulle → Gaulle, Charles de.
const SURNAME_LEADING_PARTICLES = ['du', 'van'];
const MULTI_WORD_LEADING_PARTICLES = [
  ['van', 'der'],
  ['van', 'den'],
  ['van', 'de'],
  ['van', 'het'],
];

const FILTERED_AUTHORS = ['sparknotes', 'cliffsnotes', 'shmoop'];

const CJK_RANGE = /[　-鿿가-힯豈-﫿]/;

// This is all "data cleaning magic" haha
function isParticle(token: string): boolean {
  return SURNAME_PARTICLES.includes(token.toLowerCase());
}

function staysWithSurname(token: string): boolean {
  const lower = token.toLowerCase();
  const isCapitalized = token[0] === token[0].toUpperCase() && token[0] !== token[0].toLowerCase();
  return isCapitalized || SURNAME_LEADING_PARTICLES.includes(lower);
}

function matchesMultiWordPrefix(tokens: string[], start: number): boolean {
  if (start + 1 >= tokens.length) return false;
  const first = tokens[start].toLowerCase();
  const second = tokens[start + 1].toLowerCase();
  return MULTI_WORD_LEADING_PARTICLES.some(([left, right]) => left === first && right === second);
}

function leadingParticleLength(tokens: string[], start: number): number {
  // Leave at least one surname token after the prefix.
  if (start + 2 < tokens.length && matchesMultiWordPrefix(tokens, start)) return 2;
  if (start + 1 < tokens.length && isParticle(tokens[start]) && staysWithSurname(tokens[start])) return 1;
  return 0;
}

function trailingLeadingParticleLength(tokens: string[]): number {
  if (tokens.length >= 3 && matchesMultiWordPrefix(tokens, tokens.length - 2)) return 2;
  if (tokens.length >= 2 && SURNAME_LEADING_PARTICLES.includes(tokens[tokens.length - 1].toLowerCase())) {
    return 1;
  }
  return 0;
}

// Stored "Maurier, Daphne du" / "Gogh, Vincent van" / "Kolk, Bessel van der"
// are the old inversions. Move those trailing prefixes back onto the surname.
function repairLeadingParticleFiling(name: string): string {
  const comma = name.indexOf(',');
  if (comma === -1) return name;

  const surname = name.slice(0, comma).trim();
  const given = name.slice(comma + 1).trim();
  if (!surname || !given) return name;

  const surnameLower = surname.toLowerCase();
  if (SURNAME_LEADING_PARTICLES.some((particle) => surnameLower.startsWith(`${particle} `))) {
    return name;
  }

  const givenParts = given.split(/\s+/);
  const prefixLength = trailingLeadingParticleLength(givenParts);
  if (prefixLength === 0 || givenParts.length <= prefixLength) return name;

  const prefix = givenParts.splice(givenParts.length - prefixLength, prefixLength);
  return `${prefix.join(' ')} ${surname}, ${givenParts.join(' ')}`;
}

export function formatAuthorName(name: string): string {
  const cleaned = name.replace(/ʹ/g, '').trim();

  if (!cleaned) return 'Unknown Author';

  if (CJK_RANGE.test(cleaned)) return cleaned;

  const suffixMatch = cleaned.match(/,\s*(Jr\.?|Sr\.?|II|III|IV|V)\s*$/i);
  if (suffixMatch) {
    const withoutSuffix = cleaned.slice(0, suffixMatch.index!).trim();
    const suffix = suffixMatch[1];
    if (!withoutSuffix.includes(',')) {
      const formatted = formatAuthorName(withoutSuffix);
      return formatted.includes(',')
        ? formatted.replace(',', ' ' + suffix + ',')
        : formatted + ' ' + suffix;
    }
    return repairLeadingParticleFiling(cleaned);
  }

  if (cleaned.includes(',')) return repairLeadingParticleFiling(cleaned);

  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return cleaned;

  if (parts.some(p => p.toLowerCase() === 'of')) return cleaned;

  for (let i = 1; i < parts.length - 1; i++) {
    const leadingLength = leadingParticleLength(parts, i);
    if (leadingLength > 0) {
      const surname = parts.slice(i).join(' ');
      const given = parts.slice(0, i).join(' ');
      return `${surname}, ${given}`;
    }

    if (!isParticle(parts[i])) continue;

    let j = i;
    while (j < parts.length - 1 && isParticle(parts[j])) {
      j++;
    }
    const surname = parts.slice(j).join(' ');
    const given = parts.slice(0, j).join(' ');
    return `${surname}, ${given}`;
  }

  const surname = parts[parts.length - 1];
  const given = parts.slice(0, -1).join(' ');
  return `${surname}, ${given}`;
}

export function formatAuthors(authors: { name: string }[]): string {
  const formatted = authors
    .filter(a => !FILTERED_AUTHORS.includes(a.name.toLowerCase().trim()))
    .map(a => formatAuthorName(a.name));

  // First casing wins: later case-insensitive duplicates must not overwrite
  // a prettier earlier form (e.g. "Austen, Jane" then "jane austen")
  const deduped = new Map<string, string>();
  for (const name of formatted) {
    const key = name.toLowerCase();
    if (!deduped.has(key)) {
      deduped.set(key, name);
    }
  }

  return [...deduped.values()].join('; ') || 'Unknown Author';
}

// Book.author and display_author are stored as one string, not as the Open Library authors array that formatAuthors() expects. 
// A book with two authors looks like "Gaiman, Neil; Pratchett, Terry". Canonical Work labels can still be the raw Open Library form
// "Jon Kabat-Zinn", because clustering used to skip formatting.
// This helper splits that stored string, runs formatAuthorName on each person, and joins them again. Names already in 
// "Surname, Given" stay inverted, except the particle repairs such as "Maurier, Daphne du" → "du Maurier, Daphne".
export function formatStoredAuthors(authorString: string | null | undefined): string {
  if (!authorString?.trim()) return '';
  return authorString
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => formatAuthorName(part))
    .join('; ');
}

// Grid cards and compact Last, First rows show only the first author.
export function primaryAuthorName(authorString: string | null | undefined): string {
  return formatStoredAuthors(authorString).split(';')[0]?.trim() ?? '';
}

// Single-book surfaces speak the name in reading order: "Zweig, Stefan" → "Stefan Zweig".
// The stored Last, First form is repaired first so particles stay with the surname.
export function toFirstLastName(name: string): string {
  const inverted = formatAuthorName(name);
  const comma = inverted.indexOf(',');
  if (comma === -1) return inverted;
  const surname = inverted.slice(0, comma).trim();
  const given = inverted.slice(comma + 1).trim();
  if (!surname || !given) return inverted;
  return `${given} ${surname}`;
}

export function formatFirstLastAuthors(authorString: string | null | undefined): string {
  if (!authorString?.trim()) return '';
  return authorString
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => toFirstLastName(part))
    .join('; ');
}

export function primaryFirstLastAuthor(authorString: string | null | undefined): string {
  return formatFirstLastAuthors(authorString).split(';')[0]?.trim() ?? '';
}
