import { useState } from 'react';
import { useParams } from 'react-router';
import { IncidentList } from '../components/IncidentList';
import { MonitorChartCard, ranges } from '../components/MonitorChartCard';
import { ReleasesCard } from '../components/ReleasesCard';
import { StatusCard } from '../components/StatusCard';
import { Button, ButtonLink, Card, ErrorText, LoadError, Loading, PageTitle } from '../components/ui';
import { percent } from '../lib/format';
import { useIncidents } from '../lib/incidents';
import { type Range, useMonitor, useSetPaused, useUptime } from '../lib/monitors';
import { useUser } from '../lib/user';

const uptimeNames = { last24h: '24 hours', last7d: '7 days', last30d: '30 days', last90d: '90 days' } as const;

export function MonitorDetailsPage() {
  const { id = '' } = useParams();
  const { data: user } = useUser();
  const { data: monitor, error, refetch } = useMonitor(id);
  const { data: uptime } = useUptime(id);
  const { data: incidents } = useIncidents(`monitorId=${id}`);
  const setPaused = useSetPaused(id);
  const [range, setRange] = useState<Range>('24h');

  if (!monitor) {
    if (error) return <LoadError what="this monitor" error={error} retry={refetch} />;
    return <Loading what="this monitor" />;
  }

  return (
    <>
      <PageTitle
        title={monitor.name}
        actions={
          !user?.isDemo && (
            <>
              <Button onClick={() => setPaused.mutate(!monitor.isPaused)} disabled={setPaused.isPending}>
                {monitor.isPaused ? 'Resume checks' : 'Pause checks'}
              </Button>
              <ButtonLink to={`/monitors/${id}/edit`}>Edit</ButtonLink>
            </>
          )
        }
      >
        <span className="break-all">
          {monitor.method} {monitor.url}
        </span>
      </PageTitle>
      <ErrorText error={setPaused.error} />

      <div role="group" aria-label="Chart period" className="flex flex-wrap gap-2">
        {(Object.keys(ranges) as Range[]).map((key) => (
          <Button
            key={key}
            aria-pressed={range === key}
            onClick={() => setRange(key)}
            className="aria-pressed:border-ink aria-pressed:font-semibold"
          >
            {key}
          </Button>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
        <MonitorChartCard monitor={monitor} range={range} />
        <div className="flex min-w-0 flex-col gap-5">
          <StatusCard monitor={monitor} />
          <Card>
            <h2 className="mb-2 text-[19px] font-semibold tracking-[-0.02em]">Uptime</h2>
            <dl>
              {(Object.keys(uptimeNames) as (keyof typeof uptimeNames)[]).map((key) => (
                <div key={key} className="flex justify-between py-1.5">
                  <dt className="text-quiet">Last {uptimeNames[key]}</dt>
                  <dd className="font-medium">{uptime ? percent(uptime[key]) : '...'}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>

      <section aria-label="Incidents" className="rounded-card bg-card p-3">
        <h2 className="px-3 pt-3 pb-2 text-[19px] font-semibold tracking-[-0.02em] sm:px-4">Incidents</h2>
        {incidents?.length === 0 && <p className="px-3 pb-3 text-quiet sm:px-4">None so far.</p>}
        {incidents && <IncidentList incidents={incidents} showName={false} />}
      </section>

      <ReleasesCard monitorId={id} releases={monitor.releases} canEdit={!user?.isDemo} />
    </>
  );
}
