import { cleanBookSummary, countSummaryWords, hasDisplayableSummary } from './bookSummary';

describe('hasDisplayableSummary', () => {
  test('treats The Pearl stub as no summary', () => {
    expect(hasDisplayableSummary('A novel.')).toBe(false);
  });

  test('treats missing or blank summaries as no summary', () => {
    expect(hasDisplayableSummary(null)).toBe(false);
    expect(hasDisplayableSummary('')).toBe(false);
    expect(hasDisplayableSummary('   ')).toBe(false);
  });

  test('hides a cleaned summary with fewer than 10 words', () => {
    expect(hasDisplayableSummary('One two three four five six seven eight nine.')).toBe(false);
  });

  test('keeps a summary with 10 words', () => {
    expect(hasDisplayableSummary('One two three four five six seven eight nine ten.')).toBe(true);
  });

  test('counts words after stripping HTML and a trailing source note', () => {
    expect(hasDisplayableSummary('<p>A novel.</p>\n---\nSource: Wikipedia')).toBe(false);
    expect(cleanBookSummary('<p>A novel.</p>\n---\nSource: Wikipedia')).toBe('A novel.');
    expect(countSummaryWords('A novel.')).toBe(2);
  });
});
