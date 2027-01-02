import { shelfRowMatchesBookIdentity, shelfRowMatchesCanonicalSibling } from './shelf-identity';

const dograCanonicalId = 'canon-dogra';
const dograMembers = ['OL9049118W', 'OL20978231W', 'OL10356903W'];

describe('shelfRowMatchesCanonicalSibling', () => {
  test('matches an unbackfilled shelf row through a sibling Open Library id', () => {
    expect(shelfRowMatchesCanonicalSibling(
      { canonicalWorkId: null, externalId: 'OL9049118W' },
      dograCanonicalId,
      dograMembers
    )).toBe(true);
  });

  test('matches a shelf row that already stores the canonical work id', () => {
    expect(shelfRowMatchesCanonicalSibling(
      { canonicalWorkId: dograCanonicalId, externalId: 'OL99999999W' },
      dograCanonicalId,
      dograMembers
    )).toBe(true);
  });

  test('does not treat The Odyssey as the shelved Iliad', () => {
    expect(shelfRowMatchesCanonicalSibling(
      { canonicalWorkId: null, externalId: 'OL36997893W' },
      'canon-iliad',
      ['OL61981W', 'OL36997893W']
    )).toBe(true);

    expect(shelfRowMatchesCanonicalSibling(
      { canonicalWorkId: null, externalId: 'OL36997893W' },
      'canon-odyssey',
      ['OL61982W']
    )).toBe(false);
  });
});

describe('shelfRowMatchesBookIdentity', () => {
  const eastOfEdenIdentity = {
    identifier: 'OL23166W',
    workIds: ['OL23166W', 'OL17811975W'],
    editionIds: ['OL27900620M', 'OL58817945M'],
    canonicalId: 'canon-east-of-eden',
  };

  test('matches a shelf row stored as an edition of the same work', () => {
    expect(shelfRowMatchesBookIdentity(
      { canonicalWorkId: null, externalId: 'OL27900620M' },
      eastOfEdenIdentity
    )).toBe(true);
  });

  test('matches the work id itself when that is what the shelf stored', () => {
    expect(shelfRowMatchesBookIdentity(
      { canonicalWorkId: null, externalId: 'OL23166W' },
      eastOfEdenIdentity
    )).toBe(true);
  });

  test('does not treat a different book as already shelved', () => {
    expect(shelfRowMatchesBookIdentity(
      { canonicalWorkId: null, externalId: 'OL23204W' },
      eastOfEdenIdentity
    )).toBe(false);
  });
});
