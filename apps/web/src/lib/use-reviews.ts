import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReviewInput } from '@apex/contracts';
import { api, ApiError } from './api';
import { reviewErrorMessage, reviewsKey } from './reviews';
import { routeKey } from './routes-query';

/** A route's written reviews, newest first. Readable without signing in. */
export function useReviews(routeId: string) {
  return useQuery({
    queryKey: reviewsKey(routeId),
    queryFn: async () => {
      const response = await api.reviews.list({ params: { id: routeId } });
      if (response.status !== 200) throw new ApiError(response.status);
      return response.body.data;
    },
  });
}

/** Writes or edits the signed-in Member's review. Rejects with a message fit to show as is. */
export function useSaveReview(routeId: string) {
  const refresh = useRefreshAfterWrite(routeId);

  return useMutation({
    mutationFn: async (input: ReviewInput) => {
      let response;
      try {
        response = await api.reviews.save({ params: { id: routeId }, body: input });
      } catch {
        throw new Error(reviewErrorMessage(null));
      }
      if (response.status !== 200) throw new Error(reviewErrorMessage(response.status));
    },
    onSuccess: refresh,
  });
}

/** Deletes the signed-in Member's review. Rejects with a message fit to show as is. */
export function useDeleteReview(routeId: string) {
  const refresh = useRefreshAfterWrite(routeId);

  return useMutation({
    mutationFn: async () => {
      let response;
      try {
        response = await api.reviews.delete({ params: { id: routeId } });
      } catch {
        throw new Error(reviewErrorMessage(null));
      }
      if (response.status !== 200) throw new Error(reviewErrorMessage(response.status));
    },
    onSuccess: refresh,
  });
}

/** The reviews and the route's average both changed, so both are fetched again. */
function useRefreshAfterWrite(routeId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: reviewsKey(routeId) }),
      queryClient.invalidateQueries({ queryKey: routeKey(routeId) }),
    ]);
}
