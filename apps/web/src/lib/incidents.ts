import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Suggestion } from './ai';
import { api } from './api';
import { duration } from './format';
import { type ChartPoint, LIVE, type Monitor } from './monitors';

export type IncidentType = 'DOWN' | 'SLOW';

export type Incident = {
  id: string;
  monitorId: string;
  type: IncidentType;
  startedAt: string;
  resolvedAt: string | null;
  normalMs: number | null;
  peakMs: number | null;
  monitor: { name: string };
  /** The newest AI suggestion that names a cause, if there is one. */
  suggestions: { cause: string | null }[];
};

export type IncidentDetails = Omit<Incident, 'suggestions'> & {
  suggestions: Suggestion[];
  isAiAvailable: boolean;
  monitor: Pick<Monitor, 'name' | 'state' | 'isPaused' | 'limitMs'>;
  events: { id: string; kind: string; message: string; happenedAt: string }[];
  related: { id: string; type: IncidentType }[];
  latestMs: number | null;
  points: ChartPoint[];
};

/** `filters` is the part of the address after "?", such as "status=open". */
export function useIncidents(filters = '') {
  return useQuery({ queryKey: ['incidents', filters], queryFn: () => api<Incident[]>(`/incidents?${filters}`), ...LIVE });
}

export function useIncident(id: string) {
  return useQuery({ queryKey: ['incidents', 'one', id], queryFn: () => api<IncidentDetails>(`/incidents/${id}`), ...LIVE });
}

export function useAddNote(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (message: string) => api(`/incidents/${id}/events`, { method: 'POST', body: { message } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incidents', 'one', id] }),
  });
}

export function lasted({ startedAt, resolvedAt }: Pick<Incident, 'startedAt' | 'resolvedAt'>, now = Date.now()): string {
  return duration((resolvedAt ? Date.parse(resolvedAt) : now) - Date.parse(startedAt));
}

/** "Payments API is 2.6x slower than usual", "Orders API was down" and so on. */
export function incidentTitle({ monitor, type, resolvedAt, normalMs, latestMs }: IncidentDetails): string {
  if (type === 'DOWN') return `${monitor.name} ${resolvedAt ? 'was' : 'is'} down`;
  if (resolvedAt || !normalMs || !latestMs) return `${monitor.name} was slow`;
  return `${monitor.name} is ${(latestMs / normalMs).toFixed(1)}x slower than usual`;
}
