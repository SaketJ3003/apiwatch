import { Link } from 'react-router';
import { dayAndTime } from '../lib/format';
import { type Incident, lasted } from '../lib/incidents';
import { states } from '../lib/states';
import { StateDot } from './StatePill';

export function IncidentList({ incidents, showName = true }: { incidents: Incident[]; showName?: boolean }) {
  return (
    <ul>
      {incidents.map((incident) => (
        <li key={incident.id}>
          <Link
            to={`/incidents/${incident.id}`}
            className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-0.5 rounded-button px-3 py-2 hover:bg-selected sm:px-4"
          >
            <StateDot state={incident.type} />
            <span className="min-w-0 flex-1 truncate font-medium">
              {showName && `${incident.monitor.name}: `}
              {showName ? states[incident.type].word.toLowerCase() : states[incident.type].word} for {lasted(incident)}
            </span>
            <span>{incident.resolvedAt ? 'Resolved' : <strong className="font-semibold">Open</strong>}</span>
            <span className="basis-full pl-6.5 text-sm text-quiet sm:basis-32 sm:pl-0 sm:text-right">
              {dayAndTime(incident.startedAt)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
