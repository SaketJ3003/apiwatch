import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api';

export type User = { id: string; name: string; email: string; isDemo: boolean };

/** The user who is logged in, or null. */
export function useUser() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () =>
      api<User>('/auth/me').catch((error) => {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }),
    staleTime: 5 * 60_000,
  });
}

/** Call after login or logout. Clears saved data, so nothing from another account stays on screen. */
export function useSetUser() {
  const queryClient = useQueryClient();
  return (user: User | null) => {
    queryClient.setQueryData(['me'], user);
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
  };
}
