import { CLASSIC_SEEDS } from './seed-classics';

describe('CLASSIC_SEEDS', () => {
  test('each seed includes its anchor among members', () => {
    for (const seed of CLASSIC_SEEDS) {
      expect(seed.member_ol_work_ids).toContain(seed.anchor_ol_work_id);
    }
  });

  test('an OL work id belongs to at most one seed', () => {
    const seen = new Map<string, string>();
    for (const seed of CLASSIC_SEEDS) {
      for (const olWorkId of seed.member_ol_work_ids) {
        const owner = seen.get(olWorkId);
        expect(owner, `${olWorkId} appears in ${seed.slug} and ${owner}`).toBeUndefined();
        seen.set(olWorkId, seed.slug);
      }
    }
  });

  test('Iliad seed keeps Wilson and excludes Black Ships and the Odyssey', () => {
    const iliad = CLASSIC_SEEDS.find((seed) => seed.slug === 'iliad');
    expect(iliad).toBeDefined();
    expect(iliad!.member_ol_work_ids).toContain('OL36997893W');
    expect(iliad!.member_ol_work_ids).not.toContain('OL1417812W');
    expect(iliad!.member_ol_work_ids).not.toContain('OL61982W');
  });

  test('every Seminal-work shelf OL work is a seed member', () => {
    const shelfWorkIds = [
      'OL1168083W', // 1984
      'OL240210W', // Ben-Hur
      'OL1810107W', // Beowulf (Heaney)
      'OL64365W', // Brave New World
      'OL1417717W', // Chronicles of Robin Hood
      'OL503666W', // Don Quixote
      'OL85892W', // Dracula
      'OL450063W', // Frankenstein
      'OL15202030W', // Notre-Dame de Paris
      'OL810991W', // Paradise Lost
      'OL66554W', // Pride and Prejudice
      'OL1865528W', // The Bell Jar
      'OL20804234W', // The Call of Cthulhu
      'OL93082W', // The Divine Comedy
      'OL36997893W', // The Iliad (Wilson)
      'OL41072W', // The Murders in the Rue Morgue
      'OL61982W', // The Odyssey
      'OL1833989W', // The Phantom of the Opera
      'OL8193416W', // The Picture of Dorian Gray
      'OL24156W', // Jekyll and Hyde
      'OL52267W', // The Time Machine
      'OL52114W', // The War of the Worlds
      'OL24034W', // Treasure Island
    ];
    const members = new Set(CLASSIC_SEEDS.flatMap((seed) => seed.member_ol_work_ids));
    for (const olWorkId of shelfWorkIds) {
      expect(members.has(olWorkId), `${olWorkId} is missing from CLASSIC_SEEDS`).toBe(true);
    }
  });

  test('Call of Cthulhu seed keeps the shelf stub and excludes story collections', () => {
    const cthulhu = CLASSIC_SEEDS.find((seed) => seed.slug === 'call-of-cthulhu');
    expect(cthulhu).toBeDefined();
    expect(cthulhu!.member_ol_work_ids).toContain('OL20804234W');
    expect(cthulhu!.member_ol_work_ids).not.toContain('OL15330916W');
  });
});
