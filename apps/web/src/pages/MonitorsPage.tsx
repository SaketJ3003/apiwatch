import { useState } from 'react';
import { AiCard } from '../components/AiCard';
import { DemoControls } from '../components/DemoControls';
import { HealthRing } from '../components/HealthRing';
import { MonitorChartCard } from '../components/MonitorChartCard';
import { MonitorList } from '../components/MonitorList';
import { StatusCard } from '../components/StatusCard';
import { ButtonLink, Card, LoadError, Loading, PageTitle } from '../components/ui';
import { since } from '../lib/format';
import { useIncidents } from '../lib/incidents';
import { type Monitor, useMonitors } from '../lib/monitors';
import { headline, mostUrgent } from '../lib/states';
import { useUser } from '../lib/user';

/** The dashboard. */
export function MonitorsPage() {
  const { data: user } = useUser();
  const { data: monitors, error, refetch } = useMonitors();
  const { data: openIncidents } = useIncidents('status=open');
  const [chosenId, setChosenId] = useState<string | null>(null);

  if (!monitors) {
    if (error) return <LoadError what="your monitors" error={error} retry={refetch} />;
    return <Loading what="your monitors" />;
  }

  // Until someone picks a monitor, show the one that needs attention most.
  const selected = monitors.find((monitor) => monitor.id === chosenId) ?? mostUrgent(monitors);
  if (!selected) return <NoMonitors />;

  const explained = openIncidents?.find(({ monitorId, suggestions }) => monitorId === selected.id && suggestions[0]?.cause);
  const cause = explained?.suggestions[0]?.cause;

  return (
    <>
      <PageTitle title={headline(monitors)} actions={!user?.isDemo && <AddMonitorLink />}>
        {error ? 'Connection lost. Showing the last known results.' : <LastCheck monitors={monitors} />}
      </PageTitle>
      <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
        <MonitorChartCard monitor={selected} linkToDetails />
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row xl:flex-col">
          <StatusCard monitor={selected} />
          <HealthRing monitors={monitors} />
        </div>
      </div>
      <div className={`grid gap-5 ${user?.isDemo || cause ? 'xl:grid-cols-[2fr_1fr]' : ''}`}>
        <MonitorList monitors={monitors} selectedId={selected.id} onSelect={setChosenId} />
        {user?.isDemo && <DemoControls />}
        {explained && cause && <AiCard incidentId={explained.id} cause={cause} />}
      </div>
    </>
  );
}

const AddMonitorLink = () => (
  <ButtonLink to="/monitors/new" kind="primary">
    Add monitor
  </ButtonLink>
);

function LastCheck({ monitors }: { monitors: Monitor[] }) {
  const times = monitors.flatMap((monitor) => monitor.lastCheckAt ?? []).sort();
  const latest = times.at(-1);
  return <>{latest ? `Checked ${since(latest)} ago` : 'No checks yet'}</>;
}

function NoMonitors() {
  return (
    <>
      <PageTitle title="Watch your first API" />
      <Card>
        <h2 className="text-lg font-semibold">No monitors yet</h2>
        <p className="mt-1 mb-5 text-quiet">
          Add the address of an API. APIWatch checks it every minute and emails you when it fails or slows down.
        </p>
        <AddMonitorLink />
      </Card>
    </>
  );
}
