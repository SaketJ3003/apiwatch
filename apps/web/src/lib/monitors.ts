import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Release } from './ai';
import { api } from './api';
import type { CheckError } from './checks';

export type MonitorState = 'PENDING' | 'HEALTHY' | 'SLOW' | 'DOWN' | 'PAUSED';

/** The part of a monitor that the form can change. */
export type MonitorInput = {
  name: string;
  url: string;
  method: 'GET' | 'HEAD';
  expectedStatus: number;
  intervalSeconds: number;
  timeoutMs: number;
  limitMs: number;
  isPublic: boolean;
};

export type Monitor = MonitorInput & {
  id: string;
  state: MonitorState;
  isPaused: boolean;
  /** The usual response time, or null while APIWatch is still learning it. */
  normalMs: number | null;
  latestMs: number | null;
  lastCheckAt: string | null;
  lastError: CheckError | null;
  uptime24h: number | null;
  failed24h: number;
  downSince: string | null;
  failedChecks: number;
  trend: (number | null)[];
  forecastMinutes: number | null;
};

export type MonitorDetails = Monitor & { releases: Release[] };

export type ChartPoint = { time: string; medianMs: number | null; total: number; failed: number };
export type Range = '1h' | '24h' | '7d' | '30d';
export type Uptime = Record<'last24h' | 'last7d' | 'last30d' | 'last90d', number | null>;

/** Asks again every 10 seconds while the page is open. */
export const LIVE = { refetchInterval: 10_000 };

export function useMonitors() {
  return useQuery({ queryKey: ['monitors'], queryFn: () => api<Monitor[]>('/monitors'), ...LIVE });
}

export function useMonitor(id: string) {
  return useQuery({ queryKey: ['monitors', id], queryFn: () => api<MonitorDetails>(`/monitors/${id}`), ...LIVE });
}

export function useResults(id: string, range: Range) {
  return useQuery({
    queryKey: ['monitors', id, 'results', range],
    queryFn: () => api<ChartPoint[]>(`/monitors/${id}/results?range=${range}`),
    ...LIVE,
  });
}

export function useUptime(id: string) {
  return useQuery({ queryKey: ['monitors', id, 'uptime'], queryFn: () => api<Uptime>(`/monitors/${id}/uptime`), ...LIVE });
}

export function useSetPaused(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (paused: boolean) => api(`/monitors/${id}/${paused ? 'pause' : 'resume'}`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
