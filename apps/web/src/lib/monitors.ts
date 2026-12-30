import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export type MonitorState = 'PENDING' | 'HEALTHY' | 'SLOW' | 'DOWN' | 'PAUSED';

export type Monitor = {
  id: string;
  name: string;
  url: string;
  method: 'GET' | 'HEAD';
  expectedStatus: number;
  intervalSeconds: number;
  timeoutMs: number;
  limitMs: number;
  state: MonitorState;
  isPaused: boolean;
  isPublic: boolean;
};

/** The part of a monitor that the form can change. */
export type MonitorInput = Omit<Monitor, 'id' | 'state' | 'isPaused'>;

export function useMonitors() {
  return useQuery({ queryKey: ['monitors'], queryFn: () => api<Monitor[]>('/monitors') });
}

export function useMonitor(id: string) {
  return useQuery({ queryKey: ['monitors', id], queryFn: () => api<Monitor>(`/monitors/${id}`) });
}
