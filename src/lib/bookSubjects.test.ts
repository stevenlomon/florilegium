import { displaySubjects } from './bookSubjects';

describe('displaySubjects', () => {
  test('drops Open Library Staff Picks and keeps the next real subjects', () => {
    expect(displaySubjects([
      'American fiction (fictional works by one author)',
      'Open Library Staff Picks',
      'Avaricia',
      'Buceadores de perlas',
      'Family',
    ])).toEqual([
      'American fiction',
      'Avaricia',
      'Buceadores de perlas',
      'Family',
    ]);
  });

  test('drops any subject that mentions Open Library or Staff Picks', () => {
    expect(displaySubjects([
      'Open Library',
      'Staff Picks',
      'Fiction',
    ])).toEqual(['Fiction']);
  });

  test('keeps the existing nyt and literature filters', () => {
    expect(displaySubjects([
      'nyt:combined-print-and-e-book-fiction',
      'Literature',
      'Historical Fiction',
    ])).toEqual(['Historical Fiction']);
  });
});
