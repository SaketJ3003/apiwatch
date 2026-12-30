import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { CauseCard } from '../components/CauseCard';
import { ReportCard } from '../components/ReportCard';
import { ResponseChart } from '../components/ResponseChart';
import { StatePill } from '../components/StatePill';
import { StatusCard } from '../components/StatusCard';
import { Button, Card, ErrorText, LoadError, Loading, PageTitle } from '../components/ui';
import { clock, dayAndTime } from '../lib/format';
import { type IncidentDetails, incidentTitle, lasted, useAddNote, useIncident } from '../lib/incidents';
import { useMonitor } from '../lib/monitors';
import { states } from '../lib/states';
import { useUser } from '../lib/user';

const heading = 'text-[19px] font-semibold tracking-[-0.02em]';

export function IncidentDetailsPage() {
  const { id = '' } = useParams();
  const { data: incident, error, refetch, dataUpdatedAt } = useIncident(id);
  if (incident) return <Details incident={incident} loadedAt={dataUpdatedAt} />;
  if (error) return <LoadError what="this incident" error={error} retry={refetch} />;
  return <Loading what="this incident" />;
}

function Details({ incident, loadedAt }: { incident: IncidentDetails; loadedAt: number }) {
  const { data: user } = useUser();
  const { data: monitor } = useMonitor(incident.monitorId);
  const { type, startedAt, resolvedAt, normalMs, peakMs, latestMs, points } = incident;
  const isOpen = resolvedAt === null;
  const isSlow = type === 'SLOW';
  const word = states[type].word;
  const speed = isOpen ? latestMs : peakMs;

  return (
    <>
      <PageTitle title={incidentTitle(incident)}>
        {isOpen
          ? `${word} for ${lasted(incident)}.${isSlow && monitor?.state === 'SLOW' ? ' It still answers, so nothing is offline yet.' : ''}`
          : `${word} for ${lasted(incident)}, from ${dayAndTime(startedAt)}. Now resolved.`}{' '}
        <Link to={`/monitors/${incident.monitorId}`} className="underline underline-offset-4">
          See the monitor
        </Link>
      </PageTitle>

      <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-medium">
                  {isSlow ? (isOpen ? 'Response time now' : 'Slowest response') : 'During the incident'}
                </h2>
                <div className="big-number">{isSlow ? (speed === null ? 'No data' : `${speed} ms`) : 'No reply'}</div>
                {normalMs !== null && <div className="text-quiet">usually {normalMs} ms</div>}
              </div>
              <StatePill state={type} />
            </div>
            <div className="mt-3">
              {points.length > 0 ? (
                <ResponseChart
                  points={points}
                  from={Date.parse(startedAt) - 30 * 60_000}
                  to={resolvedAt ? Date.parse(resolvedAt) : loadedAt}
                  normalMs={normalMs}
                  limitMs={incident.monitor.limitMs}
                  color={states[type].color}
                  label={`Response time from 30 minutes before the incident. It began at ${clock(startedAt)}.`}
                />
              ) : (
                <p className="text-quiet">Single results are kept for 14 days, so there is no chart for this incident.</p>
              )}
            </div>
          </Card>
          <CauseCard incident={incident} canEdit={!user?.isDemo} />
          <ReportCard incidentId={incident.id} />
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {isOpen && monitor && <StatusCard monitor={monitor} />}
          <Card>
            <h2 className={`${heading} mb-4`}>Timeline</h2>
            <ol className="flex flex-col gap-3.5">
              {incident.events.map((event) => (
                <li key={event.id} className="flex gap-4">
                  <time dateTime={event.happenedAt} title={dayAndTime(event.happenedAt)} className="w-11 flex-none font-semibold">
                    {clock(event.happenedAt)}
                  </time>
                  <span className="min-w-0 break-words">
                    {event.kind === 'NOTE' && <span className="text-quiet">Note: </span>}
                    {event.message}
                  </span>
                </li>
              ))}
            </ol>
            {incident.related.map((other) => (
              <Link key={other.id} to={`/incidents/${other.id}`} className="mt-4 block underline underline-offset-4">
                See the {other.type === 'DOWN' ? 'down' : 'slow'} incident from the same time
              </Link>
            ))}
          </Card>
          {!user?.isDemo && <NoteForm incidentId={incident.id} />}
        </div>
      </div>
    </>
  );
}

function NoteForm({ incidentId }: { incidentId: string }) {
  const addNote = useAddNote(incidentId);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    addNote.mutate(String(new FormData(form).get('message')), { onSuccess: () => form.reset() });
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label htmlFor="message" className={heading}>
          Add a note
        </label>
        <textarea
          id="message"
          name="message"
          required
          maxLength={500}
          rows={2}
          placeholder="Rolled back release v2.3"
          className="rounded-button border border-line bg-card px-3.5 py-2.5"
        />
        <ErrorText error={addNote.error} />
        <Button type="submit" className="self-start" disabled={addNote.isPending}>
          Save note
        </Button>
      </form>
    </Card>
  );
}
