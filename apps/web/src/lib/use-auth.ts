import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { api, ApiError } from './api';
import { currentUserQuery } from './auth';
import { contributorRoutesKey } from './contributor-routes';
import { savedRoutesKey } from './saved-routes';

/**
 * The signed-in rider, or null for an anonymous one. Read from the TanStack
 * Query cache, so every caller shares one `GET /auth/me`.
 */
export function useAuth() {
  const { data, isPending } = useQuery(currentUserQuery);
  return { user: data ?? null, isPending };
}

/**
 * Signs out: the API clears the session cookie, the rider is taken to the map
 * (or left on it), and what the client knew about them is dropped.
 */
export function useSignOut() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async () => {
      const response = await api.auth.logout();
      if (response.status !== 200) throw new ApiError(response.status);
    },
    onSuccess: async () => {
      // Leave first, so a signed-in page isn't left rendering for nobody. A
      // rider already on the map stays put, at the view they were looking at.
      if (router.state.location.pathname !== '/') await router.navigate({ to: '/' });
      queryClient.setQueryData(currentUserQuery.queryKey, null);
      queryClient.removeQueries({ queryKey: savedRoutesKey });
      if (user) {
        queryClient.removeQueries({ queryKey: contributorRoutesKey(user.id) });
      }
    },
  });
}
