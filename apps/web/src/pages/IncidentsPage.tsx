import { useSearchParams } from 'react-router';
import { IncidentList } from '../components/IncidentList';
import { Card, LoadError, Loading, PageTitle } from '../components/ui';
import { useIncidents } from '../lib/incidents';

const selectStyle = 'min-h-11 rounded-button border border-line bg-card px-3';

export function IncidentsPage() {
  // The filters live in the address, so a filtered list can be bookmarked or shared.
  const [params, setParams] = useSearchParams();
  const { data: incidents, error, refetch } = useIncidents(params.toString());

  function setFilter(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  return (
    <>
      <PageTitle title="Incidents">Each time an API went down or slowed down</PageTitle>
      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Status"
          className={selectStyle}
          value={params.get('status') ?? ''}
          onChange={(event) => setFilter('status', event.target.value)}
        >
          <option value="">Open and resolved</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
        </select>
        <select
          aria-label="Type"
          className={selectStyle}
          value={params.get('type') ?? ''}
          onChange={(event) => setFilter('type', event.target.value)}
        >
          <option value="">Down and slowing</option>
          <option value="DOWN">Down</option>
          <option value="SLOW">Slowing</option>
        </select>
      </div>
      {error && !incidents && <LoadError what="incidents" error={error} retry={refetch} />}
      {!error && !incidents && <Loading what="incidents" />}
      {incidents?.length === 0 && (
        <Card>
          <h2 className="text-lg font-semibold">{params.size > 0 ? 'Nothing matches these filters' : 'No incidents yet'}</h2>
          <p className="mt-1 text-quiet">When an API goes down or slows down, it appears here.</p>
        </Card>
      )}
      {incidents && incidents.length > 0 && (
        <section className="rounded-card bg-card p-3">
          <IncidentList incidents={incidents} />
        </section>
      )}
    </>
  );
}
