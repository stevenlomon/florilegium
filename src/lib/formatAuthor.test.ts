import { formatAuthorName, formatAuthors } from './formatAuthor';

describe('formatAuthorName', () => {
  test('empty or whitespace becomes Unknown Author', () => {
    expect(formatAuthorName('')).toBe('Unknown Author');
    expect(formatAuthorName('   ')).toBe('Unknown Author');
  });

  test('a single token is left unchanged', () => {
    expect(formatAuthorName('Homer')).toBe('Homer');
  });

  test('Given Surname becomes Surname, Given', () => {
    expect(formatAuthorName('Jane Austen')).toBe('Austen, Jane');
  });

  test('lowercase surname particles stay with the given names', () => {
    expect(formatAuthorName('Vincent van Gogh')).toBe('Gogh, Vincent van');
    expect(formatAuthorName('Charles de Gaulle')).toBe('Gaulle, Charles de');
  });

  test('names already in Surname, Given form are left unchanged', () => {
    expect(formatAuthorName('Austen, Jane')).toBe('Austen, Jane');
  });

  test('CJK names are left unchanged', () => {
    expect(formatAuthorName('曹雪芹')).toBe('曹雪芹');
  });

  test('Jr./Sr. suffixes are folded into the surname slot', () => {
    expect(formatAuthorName('John Smith, Jr.')).toBe('Smith Jr., John');
    expect(formatAuthorName('Martin Luther King, Jr.')).toBe(
      'King Jr., Martin Luther'
    );
  });

  test('names containing of are left unchanged', () => {
    expect(formatAuthorName('Joan of Arc')).toBe('Joan of Arc');
  });
});

describe('formatAuthors', () => {
  test('filters study-guide brands out of the author list', () => {
    expect(
      formatAuthors([
        { name: 'Jane Austen' },
        { name: 'SparkNotes' },
        { name: 'CliffsNotes' },
        { name: 'Shmoop' },
      ])
    ).toBe('Austen, Jane');
  });

  test('dedupes authors case-insensitively and joins with semicolons', () => {
    // Map keeps the last casing for a given lowercased key, so a later
    // "jane austen" overwrites the earlier "Austen, Jane" entry
    expect(
      formatAuthors([
        { name: 'Jane Austen' },
        { name: 'jane austen' },
        { name: 'Fyodor Dostoevsky' },
      ])
    ).toBe('austen, jane; Dostoevsky, Fyodor');

    expect(
      formatAuthors([
        { name: 'Jane Austen' },
        { name: 'Fyodor Dostoevsky' },
      ])
    ).toBe('Austen, Jane; Dostoevsky, Fyodor');
  });

  test('returns Unknown Author when every entry is filtered out', () => {
    expect(formatAuthors([{ name: 'SparkNotes' }])).toBe('Unknown Author');
  });
});
