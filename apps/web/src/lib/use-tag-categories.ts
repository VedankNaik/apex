import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from './api';

/** The tag taxonomy, in display order. Seeded and read-only, so cached for the session. */
export function useTagCategories() {
  return useQuery({
    queryKey: ['tags'],
    staleTime: Infinity,
    queryFn: async () => {
      const response = await api.tags.list();
      if (response.status !== 200) throw new ApiError(response.status);
      return response.body.data;
    },
  });
}
