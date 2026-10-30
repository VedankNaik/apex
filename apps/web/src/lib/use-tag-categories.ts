import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from './api';
import { replaceTagCategories, storedTagCategories } from './tag-categories-collection';
import { tagCategoriesCollection } from './tag-categories-store';

/**
 * The tag taxonomy, in display order. Seeded and read-only, so fetched once a
 * session. The taxonomy stored on an earlier visit shows while it's fetched,
 * and stands in when there's no network.
 */
export function useTagCategories() {
  return useQuery({
    queryKey: ['tags'],
    // Stored data is dated 0 (below), and `Infinity` from 0 would never go
    // stale; only fetched data is fresh for the session.
    staleTime: (query) => (query.state.dataUpdatedAt === 0 ? 0 : Infinity),
    queryFn: async () => {
      const response = await api.tags.list();
      if (response.status !== 200) throw new ApiError(response.status);
      void replaceTagCategories(tagCategoriesCollection, response.body.data);
      return response.body.data;
    },
    initialData: () => {
      const stored = storedTagCategories(tagCategoriesCollection);
      return stored.length > 0 ? stored : undefined;
    },
    // Stored data is shown, but counts as stale so it's fetched at once.
    initialDataUpdatedAt: 0,
  });
}
