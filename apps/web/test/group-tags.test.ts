import { describe, expect, it } from 'vitest';
import type { RouteTag, TagCategory } from '@apex/contracts';
import { groupTagsByCategory } from '@/lib/group-tags';

const TAXONOMY: TagCategory[] = [
  {
    id: '00000000-0000-4000-8000-0000000000c1',
    name: 'Road type',
    slug: 'road-type',
    values: [{ id: '00000000-0000-4000-8000-0000000000a1', label: 'Ghat road', slug: 'ghat-road' }],
  },
  {
    id: '00000000-0000-4000-8000-0000000000c2',
    name: 'Surface',
    slug: 'surface',
    values: [{ id: '00000000-0000-4000-8000-0000000000a2', label: 'Patchy', slug: 'patchy' }],
  },
  {
    id: '00000000-0000-4000-8000-0000000000c3',
    name: 'Scenery',
    slug: 'scenery',
    values: [
      { id: '00000000-0000-4000-8000-0000000000a3', label: 'Forest', slug: 'forest' },
      { id: '00000000-0000-4000-8000-0000000000a4', label: 'Waterfalls', slug: 'waterfalls' },
    ],
  },
];

const tag = (id: string, label: string, slug: string, categorySlug: string): RouteTag => ({
  id,
  label,
  slug,
  categorySlug,
});

describe('groupTagsByCategory', () => {
  it('groups tags under their category name, in taxonomy order, skipping empty categories', () => {
    const tags = [
      tag('00000000-0000-4000-8000-0000000000a3', 'Forest', 'forest', 'scenery'),
      tag('00000000-0000-4000-8000-0000000000a1', 'Ghat road', 'ghat-road', 'road-type'),
      tag('00000000-0000-4000-8000-0000000000a4', 'Waterfalls', 'waterfalls', 'scenery'),
    ];

    const groups = groupTagsByCategory(tags, TAXONOMY).map((group) => ({
      name: group.name,
      labels: group.tags.map((t) => t.label),
    }));

    expect(groups).toEqual([
      { name: 'Road type', labels: ['Ghat road'] },
      { name: 'Scenery', labels: ['Forest', 'Waterfalls'] },
    ]);
  });
});
