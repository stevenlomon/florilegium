import { mergeEditions } from './editions';
import { findClassicSeedByOlWorkId } from './seed-classics';
import type { Edition } from '@/lib/types';

function edition(id: string): Edition {
  return {
    id,
    title: id,
    cover_image_url: `https://covers.example/${id}.jpg`,
    page_count: 300,
  };
}

describe('mergeEditions', () => {
  test('keeps first-seen order and drops duplicate edition ids', () => {
    const merged = mergeEditions([
      [edition('OL1M'), edition('OL2M')],
      [edition('OL2M'), edition('OL3M')],
    ]);

    expect(merged.map((item) => item.id)).toEqual(['OL1M', 'OL2M', 'OL3M']);
  });
});

describe('findClassicSeedByOlWorkId', () => {
  test('Wilson Iliad stub resolves to the Iliad seed, not the Odyssey', () => {
    const seed = findClassicSeedByOlWorkId('OL36997893W');
    expect(seed?.slug).toBe('iliad');
    expect(seed?.member_ol_work_ids).toContain('OL61981W');
    expect(seed?.member_ol_work_ids).not.toContain('OL61982W');
    expect(seed?.member_ol_work_ids).not.toContain('OL1417812W');
  });
});
