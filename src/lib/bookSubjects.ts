const DISPLAY_SUBJECT_LIMIT = 4;

function cleanSubjectLabel(subject: string): string {
  return subject
    .split(' -- ')[0]
    .replace(/\s*\(fictional works by one author\)/gi, '')
    .trim();
}

function isCatalogNoiseSubject(subject: string): boolean {
  const normalized = subject.toLowerCase();
  if (!normalized) return true;
  if (normalized.startsWith('nyt:')) return true;
  if (normalized === 'literature') return true;
  
  // Open Library catalog labels such as "Open Library Staff Picks" do not belong on the detail page.
  if (normalized.includes('open library')) return true;
  if (normalized.includes('staff pick')) return true;
  return false;
}

export function displaySubjects(subjects: string[] | undefined): string[] {
  if (!subjects) return [];

  return subjects
    .map(cleanSubjectLabel)
    .filter((subject) => !isCatalogNoiseSubject(subject))
    .slice(0, DISPLAY_SUBJECT_LIMIT);
}
