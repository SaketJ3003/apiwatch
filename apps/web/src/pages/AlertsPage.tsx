import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Card, LoadError, Loading, PageTitle } from '../components/ui';
import { api } from '../lib/api';
import { dayAndTime } from '../lib/format';
import type { IncidentType } from '../lib/incidents';
import { LIVE } from '../lib/monitors';

type Alert = {
  id: string;
  createdAt: string;
  incidentId: string;
  type: IncidentType | 'RECOVERED';
  recipient: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  attempts: number;
  sentAt: string | null;
  incident: { monitor: { name: string } };
};

const what = { DOWN: 'is down', SLOW: 'is slowing down', RECOVERED: 'has recovered' };

function describeStatus({ status, attempts, sentAt }: Alert): string {
  if (status === 'SENT' && sentAt) return `Sent ${dayAndTime(sentAt)}`;
  if (status === 'FAILED') return `Failed after ${attempts} tries`;
  return attempts > 0 ? `Trying again (${attempts} failed)` : 'Sending';
}

export function AlertsPage() {
  const { data: alerts, error, refetch } = useQuery({ queryKey: ['alerts'], queryFn: () => api<Alert[]>('/alerts'), ...LIVE });

  return (
    <>
      <PageTitle title="Alerts">Emails about your APIs</PageTitle>
      {error && !alerts && <LoadError what="alerts" error={error} retry={refetch} />}
      {!error && !alerts && <Loading what="alerts" />}
      {alerts?.length === 0 && (
        <Card>
          <h2 className="text-lg font-semibold">No emails yet</h2>
          <p className="mt-1 text-quiet">We email you when an API goes down, slows down or recovers.</p>
        </Card>
      )}
      {alerts && alerts.length > 0 && (
        <ul className="rounded-card bg-card p-3">
          {alerts.map((alert) => (
            <li key={alert.id}>
              <Link
                to={`/incidents/${alert.incidentId}`}
                className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-0.5 rounded-button px-3 py-2 hover:bg-selected sm:px-4"
              >
                <span className="min-w-0">
                  <span className="block font-medium">
                    {alert.incident.monitor.name} {what[alert.type]}
                  </span>
                  <span className="block truncate text-sm text-quiet">To {alert.recipient}</span>
                </span>
                <span className={alert.status === 'FAILED' ? 'font-semibold' : 'text-quiet'}>{describeStatus(alert)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
