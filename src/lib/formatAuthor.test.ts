import {
  formatAuthorName,
  formatAuthors,
  formatFirstLastAuthors,
  formatStoredAuthors,
  primaryAuthorName,
  primaryFirstLastAuthor,
  toFirstLastName,
} from './formatAuthor';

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

  test('lowercase de stays with the given names', () => {
    expect(formatAuthorName('Charles de Gaulle')).toBe('Gaulle, Charles de');
  });

  test('du and van stay with the surname', () => {
    expect(formatAuthorName('Daphne du Maurier')).toBe('du Maurier, Daphne');
    expect(formatAuthorName('Maurier, Daphne du')).toBe('du Maurier, Daphne');
    expect(formatAuthorName('du Maurier, Daphne')).toBe('du Maurier, Daphne');
    expect(formatAuthorName('Vincent van Gogh')).toBe('van Gogh, Vincent');
    expect(formatAuthorName('Gogh, Vincent van')).toBe('van Gogh, Vincent');
    expect(formatAuthorName('van Gogh, Vincent')).toBe('van Gogh, Vincent');
    expect(formatAuthorName('Shelby Van Pelt')).toBe('Van Pelt, Shelby');
  });

  test('multi-word van prefixes stay with the surname', () => {
    expect(formatAuthorName('Bessel van der Kolk')).toBe('van der Kolk, Bessel');
    expect(formatAuthorName('Kolk, Bessel van der')).toBe('van der Kolk, Bessel');
    expect(formatAuthorName('van der Kolk, Bessel')).toBe('van der Kolk, Bessel');
    expect(formatAuthorName('Jan van den Berg')).toBe('van den Berg, Jan');
    expect(formatAuthorName('Piet van de Kamp')).toBe('van de Kamp, Piet');
  });

  test('hyphenated surnames invert as one token', () => {
    expect(formatAuthorName('Jon Kabat-Zinn')).toBe('Kabat-Zinn, Jon');
    expect(formatAuthorName('Kabat-Zinn, Jon')).toBe('Kabat-Zinn, Jon');
  });

  test('names already in Surname, Given form are left unchanged', () => {
    expect(formatAuthorName('Austen, Jane')).toBe('Austen, Jane');
    expect(formatAuthorName('Ursula K. Le Guin')).toBe('Le Guin, Ursula K.');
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
    // First casing wins — a later "jane austen" must not overwrite "Austen, Jane"
    expect(
      formatAuthors([
        { name: 'Jane Austen' },
        { name: 'jane austen' },
        { name: 'Fyodor Dostoevsky' },
      ])
    ).toBe('Austen, Jane; Dostoevsky, Fyodor');
  });

  test('returns Unknown Author when every entry is filtered out', () => {
    expect(formatAuthors([{ name: 'SparkNotes' }])).toBe('Unknown Author');
  });
});

describe('formatStoredAuthors', () => {
  test('inverts a raw canonical label and repairs a stored du filing', () => {
    expect(formatStoredAuthors('Jon Kabat-Zinn')).toBe('Kabat-Zinn, Jon');
    expect(formatStoredAuthors('Maurier, Daphne du')).toBe('du Maurier, Daphne');
    expect(formatStoredAuthors('Gogh, Vincent van')).toBe('van Gogh, Vincent');
    expect(formatStoredAuthors('Kolk, Bessel van der')).toBe('van der Kolk, Bessel');
    expect(formatStoredAuthors('Kōtarō Isaka')).toBe('Isaka, Kōtarō');
  });

  test('formats each semicolon-separated author', () => {
    expect(formatStoredAuthors('Jane Austen; Daphne du Maurier')).toBe(
      'Austen, Jane; du Maurier, Daphne'
    );
  });
});

describe('primaryAuthorName', () => {
  test('returns the formatted first author', () => {
    expect(primaryAuthorName('Jon Kabat-Zinn; Someone Else')).toBe('Kabat-Zinn, Jon');
  });
});

describe('toFirstLastName', () => {
  test('turns a stored Last, First name back into reading order', () => {
    expect(toFirstLastName('Zweig, Stefan')).toBe('Stefan Zweig');
    expect(toFirstLastName('du Maurier, Daphne')).toBe('Daphne du Maurier');
    expect(toFirstLastName('Maurier, Daphne du')).toBe('Daphne du Maurier');
    expect(toFirstLastName('van der Kolk, Bessel')).toBe('Bessel van der Kolk');
    expect(toFirstLastName('Gaulle, Charles de')).toBe('Charles de Gaulle');
    expect(toFirstLastName('Kabat-Zinn, Jon')).toBe('Jon Kabat-Zinn');
    expect(toFirstLastName('Le Guin, Ursula K.')).toBe('Ursula K. Le Guin');
  });

  test('keeps single-token, CJK, and of-names unchanged', () => {
    expect(toFirstLastName('Homer')).toBe('Homer');
    expect(toFirstLastName('Rumi')).toBe('Rumi');
    expect(toFirstLastName('曹雪芹')).toBe('曹雪芹');
    expect(toFirstLastName('Joan of Arc')).toBe('Joan of Arc');
  });

  test('puts Jr. back after the surname in reading order', () => {
    expect(toFirstLastName('Smith Jr., John')).toBe('John Smith Jr.');
  });
});

describe('formatFirstLastAuthors', () => {
  test('rewrites each stored author for a single-book surface', () => {
    expect(formatFirstLastAuthors('Gaiman, Neil; Pratchett, Terry')).toBe(
      'Neil Gaiman; Terry Pratchett'
    );
  });
});

describe('primaryFirstLastAuthor', () => {
  test('returns the first author in reading order', () => {
    expect(primaryFirstLastAuthor('Ishiguro, Kazuo')).toBe('Kazuo Ishiguro');
  });
});
