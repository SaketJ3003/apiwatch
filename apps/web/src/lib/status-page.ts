import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { LIVE, type MonitorState } from './monitors';

export type StatusPage = { title: string; slug: string };
export type PublicStatus = {
  title: string;
  monitors: { name: string; state: MonitorState; uptime30d: number | null }[];
};

export function useStatusPage() {
  return useQuery({ queryKey: ['status-page'], queryFn: () => api<StatusPage>('/status-page') });
}

export function useSaveStatusPage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (page: object) => api<StatusPage>('/status-page', { method: 'PUT', body: page }),
    onSuccess: (saved) => queryClient.setQueryData(['status-page'], saved),
  });
}

export function usePublicStatus(slug: string) {
  return useQuery({
    queryKey: ['public-status', slug],
    queryFn: () => api<PublicStatus>(`/public/status/${encodeURIComponent(slug)}`),
    ...LIVE,
  });
}
