import {
  authorsCompatible,
  isAdaptationRecord,
  isCriticismRecord,
  isOmnibusTitle,
  normalizeTitle,
  titleSimilarity,
} from './normalize';
import {
  ANCHOR_MIN_EDITION_COUNT,
  ANCHOR_TOP_SECOND_RATIO,
  TITLE_SIMILARITY_MIN,
} from '@/lib/constants';
import { passesConfidenceGate } from './gate';

describe('normalizeTitle', () => {
  test('strips articles and punctuation so Iliad titles collapse', () => {
    expect(normalizeTitle('The Iliad')).toBe('iliad');
    expect(normalizeTitle('Iliad')).toBe('iliad');
  });
});

describe('titleSimilarity', () => {
  test('Iliad variants clear the 0.9 gate', () => {
    expect(titleSimilarity('The Iliad', 'Iliad')).toBeGreaterThanOrEqual(TITLE_SIMILARITY_MIN);
  });

  test('Odyssey and Black Ships stay well below the Iliad', () => {
    expect(titleSimilarity('The Iliad', 'The Odyssey')).toBeLessThan(TITLE_SIMILARITY_MIN);
    expect(titleSimilarity('The Iliad', 'Black Ships Before Troy')).toBeLessThan(TITLE_SIMILARITY_MIN);
  });
});

describe('authorsCompatible', () => {
  test('translator-polluted Homer lists still match Homer', () => {
    expect(authorsCompatible(['Homer', 'Emily Wilson'], ['Homer'])).toBe(true);
  });

  test('original-script Homer does not block a Latin Homer match', () => {
    expect(authorsCompatible(['Ὅμηρος'], ['Homer'])).toBe(true);
  });

  test('Sutcliff and Homer are treated as different works', () => {
    expect(authorsCompatible(['Rosemary Sutcliff'], ['Homer'])).toBe(false);
  });

  test('missing authors do not freely join a Latin-authored cluster', () => {
    expect(authorsCompatible([], ['Homer'])).toBe(false);
  });
});

describe('isOmnibusTitle', () => {
  test('flags Complete Works records', () => {
    expect(isOmnibusTitle('The Complete Works of Homer')).toBe(true);
    expect(isOmnibusTitle('The Iliad')).toBe(false);
  });
});

describe('isAdaptationRecord', () => {
  test('flags labeled comic and adaptation records', () => {
    expect(isAdaptationRecord('The Great Gatsby, A Graphic Adaptation', ['Adaptations', 'Graphic novels'])).toBe(true);
    expect(isAdaptationRecord('The Great Gatsby', ['Comic books, strips'], 'The Graphic Novel')).toBe(true);
    expect(isAdaptationRecord('The Iliad', ['Graphic novels', 'Adaptations'])).toBe(true);
    expect(isAdaptationRecord('The Hobbit', ['Fantasy fiction'])).toBe(false);
  });

  test('does not exile a novel because Open Library leaked comic subjects onto the work', () => {
    expect(isAdaptationRecord('The Great Gatsby', [
      'Fiction',
      'American fiction',
      'Fiction, psychological',
      'Modern fiction',
      'Comic books, strips',
      'Comics & Graphic Novels',
      'Classic Adaptation',
      'Criticism and interpretation',
    ])).toBe(false);
    expect(isAdaptationRecord('The Life-Changing Magic of Tidying Up', [
      'Home economics',
      'Housekeeping',
      'Orderliness',
      'Storage in the home',
      'House cleaning',
      'Graphic novels',
      'Comic books, strips',
      'Comics & graphic novels, manga, general',
    ])).toBe(false);
  });
});

describe('isCriticismRecord', () => {
  test('flags criticism records and leaves novels with leaked criticism tags alone', () => {
    expect(isCriticismRecord('The great Gatsby', [
      'Criticism and interpretation',
      'American Authors',
      'Great Gatsby (Fitzgerald, F. Scott)',
    ])).toBe(true);
    expect(isCriticismRecord('Twentieth Century Interpretations of the Great Gatsby', [
      'Criticism and interpretation',
    ])).toBe(true);
    expect(isCriticismRecord('Animal Farm', [
      'Fiction',
      'Fiction, satire',
      'English literature: literary criticism',
    ])).toBe(false);
  });
});

describe('passesConfidenceGate', () => {
  test('accepts a close title with a large edition cluster', () => {
    expect(passesConfidenceGate({
      titleSimilarity: 0.95,
      topEditionCount: ANCHOR_MIN_EDITION_COUNT,
      secondEditionCount: 40,
    })).toBe(true);
  });

  test('accepts a close title when the top cluster is 3x the runner-up', () => {
    expect(passesConfidenceGate({
      titleSimilarity: 1,
      topEditionCount: 12,
      secondEditionCount: 12 / ANCHOR_TOP_SECOND_RATIO,
    })).toBe(true);
  });

  test('rejects a weak title match even when editions are plentiful', () => {
    expect(passesConfidenceGate({
      titleSimilarity: 0.7,
      topEditionCount: 500,
      secondEditionCount: 10,
    })).toBe(false);
  });
});
