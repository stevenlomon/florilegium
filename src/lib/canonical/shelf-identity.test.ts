import { shelfRowMatchesCanonicalSibling } from './shelf-identity';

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
