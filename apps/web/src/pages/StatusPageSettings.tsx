import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { Button, Card, ErrorText, Field, LoadError, Loading, PageTitle } from '../components/ui';
import { useMonitors } from '../lib/monitors';
import { useSaveStatusPage, useStatusPage } from '../lib/status-page';
import { useUser } from '../lib/user';

export function StatusPageSettings() {
  const { data: user } = useUser();
  const { data: page, error, refetch } = useStatusPage();
  const { data: monitors } = useMonitors();
  const save = useSaveStatusPage();

  if (!page) {
    if (error) return <LoadError what="your status page" error={error} retry={refetch} />;
    return <Loading what="your status page" />;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  }

  const shown = monitors?.filter((monitor) => monitor.isPublic) ?? [];

  return (
    <>
      <PageTitle title="Status page">A public page that tells your customers how your APIs are doing</PageTitle>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card>
          <form onSubmit={handleSubmit}>
            <fieldset disabled={user?.isDemo} className="flex flex-col gap-4">
              <Field id="title" name="title" label="Title" defaultValue={page.title} required maxLength={80} />
              <Field
                id="slug"
                name="slug"
                label="Address"
                hint={`Your page will be at ${window.location.origin}/status/your-address`}
                defaultValue={page.slug}
                required
                minLength={3}
                maxLength={40}
              />
              <ErrorText error={save.error} />
              {!user?.isDemo && (
                <Button type="submit" kind="primary" className="self-start" disabled={save.isPending}>
                  Save
                </Button>
              )}
              {save.isSuccess && <p role="status">Saved.</p>}
            </fieldset>
          </form>
          {page.slug && (
            <Link to={`/status/${page.slug}`} className="mt-4 inline-flex min-h-11 items-center underline underline-offset-4">
              Open your public page
            </Link>
          )}
        </Card>
        <Card>
          <h2 className="text-[19px] font-semibold tracking-[-0.02em]">Monitors on the page</h2>
          <p className="mt-1 mb-3 text-quiet">
            Visitors see each name, state and uptime. They never see URLs or error details.
          </p>
          {shown.length === 0 && <p>None yet. Edit a monitor and choose to show it on your status page.</p>}
          <ul>
            {shown.map((monitor) => (
              <li key={monitor.id}>
                <Link to={`/monitors/${monitor.id}`} className="flex min-h-11 items-center underline underline-offset-4">
                  {monitor.name}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
