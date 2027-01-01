import {
  editionTitleLooksLikeFallback,
  goodreadsTitleVariants,
  importAuthorsCompatible,
  isRejectedImportRecord,
  mainTitle,
  seriesNumberFromTitle,
  sharedTitlePhrase,
  titlesCompatibleForImport,
} from './resolveGoodreadsBook';

describe('goodreads title cleaning', () => {
  test('strips series parentheses and edition suffixes', () => {
    expect(goodreadsTitleVariants('Harry Potter and the Chamber of Secrets: Slytherin Edition')).toContain(
      'Harry Potter and the Chamber of Secrets',
    );
    expect(goodreadsTitleVariants('The Concise Mastery (The Robert Greene Collection Book 1)')).toContain(
      'The Concise Mastery',
    );
    expect(goodreadsTitleVariants('The Concise Mastery (The Robert Greene Collection Book 1)')).toContain(
      'Concise Mastery',
    );
    expect(goodreadsTitleVariants('The Tiny Book of Tiny Stories, Vol. 1')).toContain(
      'The Tiny Book of Tiny Stories',
    );
    expect(goodreadsTitleVariants('Pool Boy (Readers Circle)')).toContain('Pool Boy');
  });

  test('keeps the main title before a subtitle', () => {
    expect(mainTitle('Atomic Habits: An Easy & Proven Way to Build Good Habits & Break Bad Ones')).toBe('Atomic Habits');
    expect(mainTitle('Blood Meridian, or, the Evening Redness in the West')).toBe('Blood Meridian');
    expect(mainTitle('The Untethered Soul: The Journey Beyond Yourself')).toBe('The Untethered Soul');
  });
});

describe('titlesCompatibleForImport', () => {
  test('accepts a Goodreads subtitle against the shorter Open Library title', () => {
    expect(titlesCompatibleForImport(
      'Atomic Habits: An Easy & Proven Way to Build Good Habits & Break Bad Ones',
      'Atomic Habits',
    )).toBe(true);
    expect(titlesCompatibleForImport(
      'Harry Potter and the Chamber of Secrets: Slytherin Edition',
      'Harry Potter and the Chamber of Secrets',
    )).toBe(true);
  });

  test('does not treat Mastery as a match for Concise Mastery', () => {
    expect(titlesCompatibleForImport('The Concise Mastery', 'Mastery')).toBe(false);
  });
});

describe('importAuthorsCompatible', () => {
  test('matches reversed Last, First Open Library names', () => {
    expect(importAuthorsCompatible('Susan Scott', ['Scott, Susan'])).toBe(true);
  });

  test('still rejects a different author with the same last name only', () => {
    expect(importAuthorsCompatible('Stephen King', ['Owen King'])).toBe(false);
  });
});

describe('closest-edition fallback helpers', () => {
  test('finds a shared title phrase across language editions', () => {
    expect(sharedTitlePhrase('Chain mail - skicka vidare', 'Chain Mail Addicted To You')).toBe('chain mail');
    expect(sharedTitlePhrase('Känslofällan', 'Emotion Trap')).toBeNull();
  });

  test('treats a nearby translation title as a fallback edition', () => {
    expect(editionTitleLooksLikeFallback('O Pequeno Preocupossauro', 'Preocupasaure')).toBe(true);
    expect(editionTitleLooksLikeFallback('O Pequeno Preocupossauro', 'Worrysaurus')).toBe(false);
  });

  test('reads a Goodreads series number', () => {
    expect(seriesNumberFromTitle('Väktarens lärling  (Väktaren, #1)')).toBe('1');
  });
});

describe('isRejectedImportRecord', () => {
  test('rejects summaries and study guides', () => {
    expect(isRejectedImportRecord('Summary')).toBe(true);
    expect(isRejectedImportRecord('Summary of Educated by Tara Westover')).toBe(true);
    expect(isRejectedImportRecord('Educated')).toBe(false);
    expect(isRejectedImportRecord('Winnie-the-Pooh: The Complete Collection of Stories and Poems')).toBe(false);
  });
});
