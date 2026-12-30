import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Button, ButtonLink, Card, LoadError, Loading, PageTitle } from '../components/ui';
import { api } from '../lib/api';
import { useMonitors } from '../lib/monitors';
import { useSetUser, useUser } from '../lib/user';

export function MonitorsPage() {
  const { data: user } = useUser();
  const { data: monitors, error, refetch } = useMonitors();
  const setUser = useSetUser();
  const logout = useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => setUser(null),
  });

  return (
    <main className="mx-auto flex max-w-295 flex-col gap-5 p-4">
      <PageTitle
        title="Monitors"
        actions={
          <>
            <Button onClick={() => logout.mutate()}>Log out</Button>
            <ButtonLink to="/monitors/new" kind="primary">
              Add monitor
            </ButtonLink>
          </>
        }
      >
        Logged in as {user?.name}
      </PageTitle>
      {error && !monitors && <LoadError what="your monitors" error={error} retry={refetch} />}
      {!error && !monitors && <Loading what="your monitors" />}
      {monitors?.length === 0 && (
        <Card>
          <h2 className="text-lg font-semibold">No monitors yet</h2>
          <p className="mt-1 text-quiet">Add the first API you want to keep an eye on.</p>
        </Card>
      )}
      {monitors && monitors.length > 0 && (
        <Card>
          <ul>
            {monitors.map((monitor) => (
              <li key={monitor.id}>
                <Link to={`/monitors/${monitor.id}/edit`} className="flex min-h-13 items-center justify-between gap-4">
                  <span className="min-w-0 truncate font-medium">{monitor.name}</span>
                  <span className="text-quiet">Edit</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </main>
  );
}
