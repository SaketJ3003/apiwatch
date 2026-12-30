import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './api';

export type Verdict = 'NONE' | 'RIGHT' | 'WRONG';

export type Suggestion = {
  id: string;
  /** Null when the AI said that there is not enough evidence. */
  cause: string | null;
  checkFirst: string;
  /** `used` marks the lines that the AI based its answer on. */
  evidence: { id: string; text: string; used: boolean }[];
  verdict: Verdict;
};

export type Release = { id: string; version: string; releasedAt: string; note: string };

/** Sends a change, then loads the incidents and monitors again so that the page shows it. */
function useChange<Input>(send: (input: Input) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: send, onSuccess: () => queryClient.invalidateQueries() });
}

/** Saves the logs, if there are any, and then asks the AI. */
export const useSuggestCause = (incidentId: string) =>
  useChange(async (logs: string) => {
    if (logs.trim()) await api(`/incidents/${incidentId}/logs`, { method: 'POST', body: { text: logs } });
    await api(`/incidents/${incidentId}/analyse`, { method: 'POST' });
  });

export const useSetVerdict = (suggestionId: string) =>
  useChange((verdict: Verdict) => api(`/ai-suggestions/${suggestionId}`, { method: 'PATCH', body: { verdict } }));

export const useAddRelease = (monitorId: string) =>
  useChange((release: Omit<Release, 'id'>) => api(`/monitors/${monitorId}/releases`, { method: 'POST', body: release }));

export const useWriteReport = (incidentId: string) =>
  useMutation({ mutationFn: () => api<{ text: string }>(`/incidents/${incidentId}/report`, { method: 'POST' }) });
