import { groupSearchWindowRecords } from './search-window';
import type { WorkMatchRecord } from './match';

function searchWindowGroupIds(works: WorkMatchRecord[]): string[][] {
  return groupSearchWindowRecords(works).map((group) => group.map((work) => work.olWorkId).sort());
}

function work(partial: WorkMatchRecord): WorkMatchRecord {
  return partial;
}

function groupContaining(groups: string[][], olWorkId: string): string[] {
  const group = groups.find((ids) => ids.includes(olWorkId));
  if (!group) throw new Error(`No search-window group contained ${olWorkId}`);
  return group;
}

describe('groupSearchWindowRecords', () => {
  test('collapses Dogra Magra casing variants in one search window', () => {
    const groups = searchWindowGroupIds([
      work({ olWorkId: 'OL9049118W', title: 'Dogra magra', authors: ['Kyūsaku Yumeno'] }),
      work({ olWorkId: 'OL20978231W', title: 'Dogra Magra', authors: ['Kyūsaku Yumeno'] }),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0]).toEqual(['OL20978231W', 'OL9049118W']);
  });

  test('joins Dogura magura only after aliases or ISBNs are present', () => {
    const dogra = work({ olWorkId: 'OL9049118W', title: 'Dogra magra', authors: ['Kyūsaku Yumeno'] });
    const doguraBare = work({ olWorkId: 'OL10356903W', title: 'Dogura magura', authors: ['Kyūsaku Yumeno'] });
    const doguraEnriched = work({
      olWorkId: 'OL10356903W',
      title: 'Dogura magura',
      authors: ['Kyūsaku Yumeno'],
      aliases: ['Dogra magra', 'Dogura magura'],
      identifiers: ['2877306453'],
    });

    expect(searchWindowGroupIds([dogra, doguraBare])).toHaveLength(2);
    expect(searchWindowGroupIds([
      { ...dogra, identifiers: ['9782877306454'] },
      doguraEnriched,
    ])).toEqual([['OL10356903W', 'OL9049118W']]);
  });

  test('unites Iliad seed members whose titles would not join on their own', () => {
    const groups = searchWindowGroupIds([
      work({ olWorkId: 'OL61981W', title: 'Ἰλιάς', authors: ['Ὅμηρος'] }),
      work({ olWorkId: 'OL36997893W', title: 'The Iliad', authors: ['Homer', 'Emily Wilson'] }),
      work({ olWorkId: 'OL61982W', title: 'The Odyssey', authors: ['Homer'] }),
      work({ olWorkId: 'OL1417812W', title: 'Black Ships Before Troy', authors: ['Rosemary Sutcliff'] }),
    ]);

    expect(groupContaining(groups, 'OL61981W')).toEqual(['OL36997893W', 'OL61981W']);
    expect(groupContaining(groups, 'OL61982W')).toEqual(['OL61982W']);
    expect(groupContaining(groups, 'OL1417812W')).toEqual(['OL1417812W']);
  });

  test('keeps a graphic-novel Iliad and Baricco retelling out of the Homer group', () => {
    const groups = searchWindowGroupIds([
      work({ olWorkId: 'OL61981W', title: 'The Iliad', authors: ['Homer'] }),
      work({ olWorkId: 'OL20159156W', title: 'The Iliad: A Graphic Novel', authors: ['Gareth Hinds'] }),
      work({
        olWorkId: 'OL876482W',
        title: 'Omero, Iliade',
        authors: ['Alessandro Baricco'],
        aliases: ['Iliad'],
      }),
    ]);

    expect(groupContaining(groups, 'OL61981W')).toEqual(['OL61981W']);
    expect(groupContaining(groups, 'OL20159156W')).toEqual(['OL20159156W']);
    expect(groupContaining(groups, 'OL876482W')).toEqual(['OL876482W']);
  });

  test('returns one group per work when nothing joins', () => {
    const groups = groupSearchWindowRecords([
      work({ olWorkId: 'OL1W', title: 'Piranesi', authors: ['Susanna Clarke'] }),
      work({ olWorkId: 'OL2W', title: 'Piranesi as Designer', authors: ['John Wilton-Ely'] }),
    ]);

    expect(groups).toHaveLength(2);
  });
});
