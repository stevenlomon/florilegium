import { GOODREADS_IMPORT_BOOK_LIMIT } from '@/lib/constants';
import {
  mapExclusiveShelfToStatus,
  parseGoodreadsCsv,
  unwrapGoodreadsIsbn,
} from './parseGoodreadsCsv';

const HEADER = 'Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies';

describe('unwrapGoodreadsIsbn', () => {
  test('strips the Excel formula wrapper Goodreads uses', () => {
    expect(unwrapGoodreadsIsbn('=""9781847496140""')).toBe('9781847496140');
    expect(unwrapGoodreadsIsbn('="1847496148"')).toBe('1847496148');
    expect(unwrapGoodreadsIsbn('=""')).toBeNull();
  });
});

describe('mapExclusiveShelfToStatus', () => {
  test('maps Goodreads exclusive shelves onto Florilegium statuses', () => {
    expect(mapExclusiveShelfToStatus('to-read')).toBe(1);
    expect(mapExclusiveShelfToStatus('currently-reading')).toBe(1);
    expect(mapExclusiveShelfToStatus('read')).toBe(3);
    expect(mapExclusiveShelfToStatus('did-not-finish')).toBe(4);
  });
});

describe('parseGoodreadsCsv', () => {
  test('parses a quoted review, custom shelves, and a wrapped ISBN', () => {
    const csv = [
      HEADER,
      '29081256,The Great Gatsby,F. Scott Fitzgerald,"Fitzgerald, F. Scott",,"=""1847496148""","=""9781847496140""",4.0,Alma Classics,Paperback,210,2016,1925,2026/07/09,2022/09/15,reading-in-my-30s,reading-in-my-30s (#4),read,"Would rate it 4.5 if I could<br/>I got so lost in the sauce.",,,1,0',
    ].join('\n');

    const [row] = parseGoodreadsCsv(csv);

    expect(row.title).toBe('The Great Gatsby');
    expect(row.isbn13).toBe('9781847496140');
    expect(row.isbn10).toBe('1847496148');
    expect(row.rating).toBe(4);
    expect(row.statusId).toBe(3);
    expect(row.customShelves).toEqual(['reading-in-my-30s']);
    expect(row.review).toBe('Would rate it 4.5 if I could\nI got so lost in the sauce.');
    expect(row.dateRead).toBe('2026-07-09');
    expect(row.dateAdded).toBe('2022-09-15');
  });

  test('keeps a missing-ISBN title and drops exclusive shelves from tags', () => {
    const csv = [
      HEADER,
      '22628,The Perks of Being a Wallflower,Stephen Chbosky,"Chbosky, Stephen",,"=""""","=""""",0,MTV Books/Pocket Books,Hardcover,240,1999,1999,,2026/06/30,"to-read, in-between-classics","to-read (#142), in-between-classics (#30)",to-read,,,,0,0',
    ].join('\n');

    const [row] = parseGoodreadsCsv(csv);

    expect(row.title).toBe('The Perks of Being a Wallflower');
    expect(row.isbn13).toBeNull();
    expect(row.isbn10).toBeNull();
    expect(row.rating).toBeNull();
    expect(row.statusId).toBe(1);
    expect(row.customShelves).toEqual(['in-between-classics']);
  });

  test('maps did-not-finish to Dropped and currently-reading to Intend to Read', () => {
    const csv = [
      HEADER,
      '1,On Writing,Stephen King,"King, Stephen",,"=""0340769963""","=""9780340769966""",0,Hodder,Paperback,0,,, ,2020/01/01,did-not-finish,did-not-finish (#1),did-not-finish,,,,0,0',
      '2,Harry Potter and the Goblet of Fire,J.K. Rowling,"Rowling, J.K.",,"=""""","=""""",0,,,,,2017,,2026/01/01,currently-reading,currently-reading (#1),currently-reading,,,,0,0',
    ].join('\n');

    const rows = parseGoodreadsCsv(csv);

    expect(rows[0].statusId).toBe(4);
    expect(rows[0].customShelves).toEqual([]);
    expect(rows[1].statusId).toBe(1);
    expect(rows[1].customShelves).toEqual([]);
  });

  test('rejects a file that is not a Goodreads library export', () => {
    expect(() => parseGoodreadsCsv('Title,Author\nDune,Frank Herbert')).toThrow(/Exclusive Shelf/);
  });

  test('counts a 200-book library as within the v1 import limit', () => {
    const rows = parseGoodreadsCsv(csvWithBookCount(GOODREADS_IMPORT_BOOK_LIMIT));
    expect(rows).toHaveLength(GOODREADS_IMPORT_BOOK_LIMIT);
    expect(rows.length > GOODREADS_IMPORT_BOOK_LIMIT).toBe(false);
  });

  test('counts a 201-book library as over the v1 import limit', () => {
    const rows = parseGoodreadsCsv(csvWithBookCount(GOODREADS_IMPORT_BOOK_LIMIT + 1));
    expect(rows).toHaveLength(GOODREADS_IMPORT_BOOK_LIMIT + 1);
    expect(rows.length > GOODREADS_IMPORT_BOOK_LIMIT).toBe(true);
  });
});

function csvWithBookCount(count: number): string {
  const rows = [HEADER];
  for (let index = 1; index <= count; index += 1) {
    rows.push(`${index},Limit Test Book ${index},Test Author,"Author, Test",,"=""""","=""""",0,,,,,2027/01/01,to-read,to-read,to-read,,,,0,0`);
  }
  return rows.join('\n');
}
