import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { api, ApiError } from './api';
import { currentUserQuery } from './auth';
import { contributorRoutesRequest } from './contributor-routes';

/**
 * The signed-in rider, or null for an anonymous one. Read from the TanStack
 * Query cache, so every caller shares one `GET /auth/me`.
 */
export function useAuth() {
  const { data, isPending } = useQuery(currentUserQuery);
  return { user: data ?? null, isPending };
}

/**
 * Signs out: the API clears the session cookie, the rider is taken to the map,
 * and what the client knew about them is dropped.
 */
export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async () => {
      const response = await api.auth.logout();
      if (response.status !== 200) throw new ApiError(response.status);
    },
    onSuccess: async () => {
      // Leave first, so a signed-in page isn't left rendering for nobody.
      await navigate({ to: '/' });
      queryClient.setQueryData(currentUserQuery.queryKey, null);
      if (user) {
        queryClient.removeQueries({ queryKey: contributorRoutesRequest(user.id, 0).queryKey });
      }
    },
  });
}
