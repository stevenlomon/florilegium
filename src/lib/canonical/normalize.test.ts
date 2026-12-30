import {
  authorsCompatible,
  isSeparateWorkRecord,
  normalizeTitle,
  preferredLatinLabel,
  sharedIdentifier,
  titleSimilarity,
} from './normalize';
import { canJoinWorks, needsAliasLookup } from './match';
import { TITLE_SIMILARITY_ALIAS_MIN, TITLE_SIMILARITY_MIN } from '@/lib/constants';

describe('normalizeTitle', () => {
  test('strips articles and punctuation so Iliad and Dogra titles collapse', () => {
    expect(normalizeTitle('The Iliad')).toBe('iliad');
    expect(normalizeTitle('Dogra Magra')).toBe(normalizeTitle('Dogra magra'));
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

  test('Dogura magura is not a 0.9 title match for Dogra magra', () => {
    expect(titleSimilarity('Dogra magra', 'Dogura magura')).toBeLessThan(TITLE_SIMILARITY_MIN);
    expect(titleSimilarity('Dogra magra', 'Dogura magura')).toBeGreaterThanOrEqual(TITLE_SIMILARITY_ALIAS_MIN);
  });
});

describe('authorsCompatible', () => {
  test('translator-polluted Homer lists still match Homer', () => {
    expect(authorsCompatible(['Homer', 'Emily Wilson'], ['Homer'])).toBe(true);
  });

  test('original-script Homer does not block a Latin Homer match', () => {
    expect(authorsCompatible(['Ὅμηρος'], ['Homer'])).toBe(true);
  });

  test('Latin Baricco and Latin Homer stay incompatible', () => {
    expect(authorsCompatible(['Alessandro Baricco'], ['Homer'])).toBe(false);
  });

  test('Sutcliff and Homer are treated as different works', () => {
    expect(authorsCompatible(['Rosemary Sutcliff'], ['Homer'])).toBe(false);
  });
});

describe('isSeparateWorkRecord', () => {
  test('flags adaptations, study guides, omnibus records, and abridgments', () => {
    expect(isSeparateWorkRecord('Black Ships Before Troy', [], 'A retelling')).toBe(true);
    expect(isSeparateWorkRecord('The Iliad: A Graphic Novel')).toBe(true);
    expect(isSeparateWorkRecord('The Complete Works of Homer')).toBe(true);
    expect(isSeparateWorkRecord('The Iliad', [], 'Abridged')).toBe(true);
    expect(isSeparateWorkRecord('CliffsNotes on The Iliad', ['Criticism'])).toBe(true);
  });

  test('leaves the authored Iliad alone', () => {
    expect(isSeparateWorkRecord('The Iliad', ['Epic poetry', 'Fiction'])).toBe(false);
  });
});

describe('preferredLatinLabel', () => {
  test('prefers a Latin title over original-script labels', () => {
    expect(preferredLatinLabel(['Ἰλιάς', 'The Iliad'])).toBe('The Iliad');
    expect(preferredLatinLabel(['ドグラ・マグラ', 'Dogra magra'])).toBe('Dogra magra');
  });

  test('keeps the first Latin label, so Dogra magra wins over Dogura magura', () => {
    expect(preferredLatinLabel(['Dogra magra', 'Dogura magura'])).toBe('Dogra magra');
  });
});

describe('needsAliasLookup', () => {
  test('asks for aliases on Dogra romanization, not on Baricco', () => {
    const dogra = { olWorkId: 'OL9049118W', title: 'Dogra magra', authors: ['Kyūsaku Yumeno'] };
    const dogura = { olWorkId: 'OL10356903W', title: 'Dogura magura', authors: ['Kyūsaku Yumeno'] };
    const baricco = { olWorkId: 'OL876482W', title: 'Omero, Iliade', authors: ['Alessandro Baricco'] };
    const iliad = { olWorkId: 'OL61981W', title: 'The Iliad', authors: ['Homer'] };
    expect(needsAliasLookup(dogra, dogura)).toBe(true);
    expect(needsAliasLookup(iliad, baricco)).toBe(false);
  });
});

describe('canJoinWorks', () => {
  test('joins Dogra Magra casing variants by normalized title', () => {
    expect(canJoinWorks(
      { olWorkId: 'OL9049118W', title: 'Dogra magra', authors: ['Kyūsaku Yumeno'] },
      { olWorkId: 'OL20978231W', title: 'Dogra Magra', authors: ['Kyūsaku Yumeno'] }
    )).toBe(true);
  });

  test('joins Dogura magura when edition aliases or ISBNs overlap', () => {
    expect(canJoinWorks(
      {
        olWorkId: 'OL9049118W',
        title: 'Dogra magra',
        authors: ['Kyūsaku Yumeno'],
        identifiers: ['9782877306454'],
      },
      {
        olWorkId: 'OL10356903W',
        title: 'Dogura magura',
        authors: ['Kyūsaku Yumeno'],
        aliases: ['Dogra magra', 'Dogura magura'],
        identifiers: ['2877306453'],
      }
    )).toBe(true);
  });

  test('does not join Baricco to Homer through an edition alias titled Iliad', () => {
    expect(canJoinWorks(
      { olWorkId: 'OL61981W', title: 'Iliad', authors: ['Ὅμηρος'] },
      {
        olWorkId: 'OL876482W',
        title: 'Omero, Iliade',
        authors: ['Alessandro Baricco'],
        aliases: ['Iliad', 'An Iliad', 'Omero, Iliade'],
      }
    )).toBe(false);
  });

  test('does not join Dogura magura on raw titles alone', () => {
    expect(canJoinWorks(
      { olWorkId: 'OL9049118W', title: 'Dogra magra', authors: ['Kyūsaku Yumeno'] },
      { olWorkId: 'OL10356903W', title: 'Dogura magura', authors: ['Kyūsaku Yumeno'] }
    )).toBe(false);
  });

  test('treats ISBN-10 and ISBN-13 of the same printing as one identifier', () => {
    expect(sharedIdentifier(['2877306453'], ['9782877306454'])).toBe(true);
  });

  test('keeps Black Ships and the Odyssey off the Iliad', () => {
    const iliad = { olWorkId: 'OL61981W', title: 'The Iliad', authors: ['Homer'] };
    expect(canJoinWorks(iliad, { olWorkId: 'OL1417812W', title: 'Black Ships Before Troy', authors: ['Rosemary Sutcliff'] })).toBe(false);
    expect(canJoinWorks(iliad, { olWorkId: 'OL61982W', title: 'The Odyssey', authors: ['Homer'] })).toBe(false);
  });
});
