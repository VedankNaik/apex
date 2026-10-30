import { describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import type { TagCategory } from '@apex/contracts';
import {
  openTagCategoriesCollection,
  replaceTagCategories,
  storedTagCategories,
} from '@/lib/tag-categories-collection';

const ROAD_TYPE: TagCategory = {
  id: '00000000-0000-4000-8000-0000000000b1',
  name: 'Road type',
  slug: 'road-type',
  values: [{ id: '00000000-0000-4000-8000-0000000000a1', label: 'Ghat road', slug: 'ghat-road' }],
};

const TRAFFIC: TagCategory = {
  id: '00000000-0000-4000-8000-0000000000b2',
  name: 'Traffic',
  slug: 'traffic',
  values: [{ id: '00000000-0000-4000-8000-0000000000a2', label: 'Moderate', slug: 'moderate' }],
};

const SCENERY: TagCategory = {
  id: '00000000-0000-4000-8000-0000000000b3',
  name: 'Scenery',
  slug: 'scenery',
  values: [{ id: '00000000-0000-4000-8000-0000000000a3', label: 'Coastal', slug: 'coastal' }],
};

describe('tag categories stored in IndexedDB', () => {
  it('still has the taxonomy, in display order, after the app is reopened', async () => {
    const idbFactory = new IDBFactory();
    const before = await openTagCategoriesCollection({ idbFactory });
    await replaceTagCategories(before, [TRAFFIC, ROAD_TYPE]);

    const after = await openTagCategoriesCollection({ idbFactory });

    expect(storedTagCategories(after)).toEqual([TRAFFIC, ROAD_TYPE]);
  });

  it('keeps only the latest taxonomy, in its order', async () => {
    const collection = await openTagCategoriesCollection({ idbFactory: new IDBFactory() });
    await replaceTagCategories(collection, [ROAD_TYPE, SCENERY, TRAFFIC]);

    await replaceTagCategories(collection, [TRAFFIC, ROAD_TYPE]);

    expect(storedTagCategories(collection)).toEqual([TRAFFIC, ROAD_TYPE]);
  });
});
