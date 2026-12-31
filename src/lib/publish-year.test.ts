import {
  earliestEditionYear,
  parseEditionPublishYear,
  resolveWorkPublishYear,
} from './publish-year';

describe('parseEditionPublishYear', () => {
  test('reads a four-digit year from an Open Library publish_date', () => {
    expect(parseEditionPublishYear('1898')).toBe(1898);
    expect(parseEditionPublishYear('November 6, 2003')).toBe(2003);
  });

  test('returns null when no year is present', () => {
    expect(parseEditionPublishYear(undefined)).toBeNull();
    expect(parseEditionPublishYear('n.d.')).toBeNull();
  });
});

describe('earliestEditionYear', () => {
  test('uses the earliest year inside the fetched edition window', () => {
    expect(
      earliestEditionYear([
        { publish_date: '2020' },
        { publish_date: '2016' },
        { publish_date: '2018' },
      ])
    ).toBe(2016);
  });
});

describe('resolveWorkPublishYear', () => {
  test('prefers the Open Library work search year over a recent edition window', () => {
    expect(resolveWorkPublishYear(1898, 2016)).toBe(1898);
  });

  test('keeps a negative work year so BCE titles stay intact', () => {
    expect(resolveWorkPublishYear(-750, 2016)).toBe(-750);
  });

  test('falls back to the edition-window year when search has no work year', () => {
    expect(resolveWorkPublishYear(null, 2016)).toBe(2016);
    expect(resolveWorkPublishYear(undefined, null)).toBeNull();
  });
});
