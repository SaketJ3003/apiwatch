import { Link, useParams } from 'react-router';
import { StatePill } from '../components/StatePill';
import { Card, LoadError, Loading, PageTitle } from '../components/ui';
import { ApiError } from '../lib/api';
import { percent } from '../lib/format';
import { usePublicStatus } from '../lib/status-page';
import { headline } from '../lib/states';
import { NotFoundPage } from './NotFoundPage';

/** What customers see. It works without logging in. */
export function PublicStatusPage() {
  const { slug = '' } = useParams();
  const { data: status, error, refetch } = usePublicStatus(slug);

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />;

  return (
    <main className="mx-auto flex min-h-screen max-w-190 flex-col gap-5 p-4 py-10">
      {!status && error && <LoadError what="this status page" error={error} retry={refetch} />}
      {!status && !error && <Loading what="status" />}
      {status && (
        <>
          <PageTitle title={status.monitors.length > 0 ? headline(status.monitors) : 'Nothing to show yet'}>
            {status.title}
          </PageTitle>
          {status.monitors.length > 0 && (
            <Card>
              <ul className="flex flex-col gap-4">
                {status.monitors.map((monitor, i) => (
                  <li key={i} className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-medium break-words">{monitor.name}</div>
                      <div className="text-sm text-quiet">Uptime, 30 days: {percent(monitor.uptime30d)}</div>
                    </div>
                    <StatePill state={monitor.state} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <p role="status" className="text-sm text-quiet">
            {error ? 'Connection lost. Showing the last known status.' : 'Updates by itself every 10 seconds.'}
          </p>
        </>
      )}
      <Link to="/" className="mt-auto flex min-h-11 items-center self-start text-sm text-quiet underline underline-offset-4">
        Watched by APIWatch
      </Link>
    </main>
  );
}
