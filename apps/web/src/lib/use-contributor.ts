import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from './api';

/** A 400 is a malformed id, which names no contributor any more than an unknown one. */
const isNotFound = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.status === 400);

/** A contributor's public profile, for their page. */
export function useContributor(id: string) {
  const query = useQuery({
    queryKey: ['contributors', id],
    queryFn: async () => {
      const response = await api.contributors.get({ params: { id } });
      if (response.status !== 200) throw new ApiError(response.status);
      return response.body.data;
    },
    // Retrying a 4xx gets the same answer, just later.
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status < 500) && failureCount < 3,
  });

  return { ...query, notFound: isNotFound(query.error) };
}
