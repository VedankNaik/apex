import { describe, expect, it } from 'vitest';
import { untaggedCategories, type TagCategory } from '@/schemas';

const TAXONOMY: TagCategory[] = [
  {
    id: '00000000-0000-4000-8000-0000000000c1',
    name: 'Road type',
    slug: 'road-type',
    values: [{ id: '00000000-0000-4000-8000-0000000000a1', label: 'Ghat road', slug: 'ghat-road' }],
  },
  {
    id: '00000000-0000-4000-8000-0000000000c2',
    name: 'Traffic',
    slug: 'traffic',
    values: [{ id: '00000000-0000-4000-8000-0000000000a2', label: 'Moderate', slug: 'moderate' }],
  },
  {
    id: '00000000-0000-4000-8000-0000000000c3',
    name: 'Difficulty',
    slug: 'difficulty',
    values: [{ id: '00000000-0000-4000-8000-0000000000a3', label: 'Moderate', slug: 'moderate' }],
  },
];

describe('untaggedCategories', () => {
  it('names the categories the contributor has picked nothing in, in taxonomy order', () => {
    const untagged = untaggedCategories(TAXONOMY, ['traffic/moderate']);

    expect(untagged.map((category) => category.name)).toEqual(['Road type', 'Difficulty']);
  });

  it('is empty once every category carries a tag', () => {
    expect(
      untaggedCategories(TAXONOMY, [
        'road-type/ghat-road',
        'traffic/moderate',
        'difficulty/moderate',
      ]),
    ).toEqual([]);
  });
});
