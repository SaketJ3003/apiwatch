import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { MonitorForm, newMonitor } from '../components/MonitorForm';
import { Button, ButtonLink, LoadError, Loading, PageTitle } from '../components/ui';
import { api } from '../lib/api';
import { type Monitor, type MonitorInput, useMonitor } from '../lib/monitors';

/** Saves or deletes, then goes back to the list with fresh data. */
function useChangeMonitors<Input>(change: (input: Input) => Promise<unknown>) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: change,
    onSuccess: async () => {
      await navigate('/monitors');
      await queryClient.invalidateQueries({ queryKey: ['monitors'] });
    },
  });
}

export function AddMonitorPage() {
  const save = useChangeMonitors((input: MonitorInput) => api('/monitors', { method: 'POST', body: input }));
  return (
    <main className="mx-auto flex max-w-295 flex-col gap-5 p-4">
      <PageTitle title="Add monitor" />
      <MonitorForm start={newMonitor} error={save.error} onSave={save.mutate}>
        <Button type="submit" kind="primary" disabled={save.isPending}>
          Add monitor
        </Button>
        <ButtonLink to="/monitors">Cancel</ButtonLink>
      </MonitorForm>
    </main>
  );
}

export function EditMonitorPage() {
  const { id = '' } = useParams();
  const { data: monitor, error, refetch } = useMonitor(id);
  if (monitor) return <EditForm monitor={monitor} />;
  if (error) return <LoadError what="this monitor" error={error} retry={refetch} />;
  return <Loading what="this monitor" />;
}

function EditForm({ monitor }: { monitor: Monitor }) {
  const path = `/monitors/${monitor.id}`;
  const save = useChangeMonitors((input: MonitorInput) => api(path, { method: 'PATCH', body: input }));
  const remove = useChangeMonitors(() => api(path, { method: 'DELETE' }));

  function confirmDelete() {
    if (window.confirm(`Delete ${monitor.name}? Its results and incidents are deleted too.`)) remove.mutate(undefined);
  }

  return (
    <main className="mx-auto flex max-w-295 flex-col gap-5 p-4">
      <PageTitle title={`Edit ${monitor.name}`} />
      <MonitorForm start={monitor} error={save.error ?? remove.error} onSave={save.mutate}>
        <Button type="submit" kind="primary" disabled={save.isPending}>
          Save changes
        </Button>
        <ButtonLink to="/monitors">Cancel</ButtonLink>
        <Button kind="danger" className="sm:ml-auto" onClick={confirmDelete} disabled={remove.isPending}>
          Delete monitor
        </Button>
      </MonitorForm>
    </main>
  );
}
