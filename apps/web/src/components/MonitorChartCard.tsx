import { Link } from 'react-router';
import { type Monitor, type Range, useResults } from '../lib/monitors';
import { states } from '../lib/states';
import { ResponseChart } from './ResponseChart';
import { StatePill } from './StatePill';
import { Card } from './ui';

const HOUR = 60 * 60_000;
export const ranges: Record<Range, { hours: number; name: string }> = {
  '1h': { hours: 1, name: 'past hour' },
  '24h': { hours: 24, name: 'past 24 hours' },
  '7d': { hours: 7 * 24, name: 'past 7 days' },
  '30d': { hours: 30 * 24, name: 'past 30 days' },
};

/** The big card: the latest speed, the usual speed and the chart. */
export function MonitorChartCard({ monitor, range = '1h', linkToDetails = false }: { monitor: Monitor; range?: Range; linkToDetails?: boolean }) {
  const { data: points, error, dataUpdatedAt } = useResults(monitor.id, range);
  const to = dataUpdatedAt; // the chart ends when its data was loaded
  const { hours, name } = ranges[range];
  const latest = monitor.state === 'DOWN' ? 'No reply' : monitor.latestMs === null ? 'No data' : `${monitor.latestMs} ms`;
  const usual = monitor.normalMs === null ? 'Learning normal speed' : `usually ${monitor.normalMs} ms`;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-medium break-words">{monitor.name}</h2>
          <div className="big-number">{latest}</div>
          <div className="text-quiet">{usual}</div>
        </div>
        <div className="flex items-center gap-4">
          {linkToDetails && (
            <Link to={`/monitors/${monitor.id}`} className="flex min-h-11 items-center underline underline-offset-4">
              Details
            </Link>
          )}
          <StatePill state={monitor.state} />
        </div>
      </div>
      <div className="mt-3 min-h-65">
        {error && !points && <p role="alert">Couldn't load the chart. {error.message}</p>}
        {!error && !points && <p className="text-quiet">Loading chart...</p>}
        {points?.length === 0 && <p className="text-quiet">No checks in the {name}.</p>}
        {points && points.length > 0 && (
          <ResponseChart
            points={points}
            from={to - hours * HOUR}
            to={to}
            normalMs={monitor.normalMs}
            limitMs={monitor.limitMs}
            color={states[monitor.state].color}
            label={`${monitor.name} response time, ${name}. ${states[monitor.state].word}. Latest: ${latest}, ${usual}.`}
          />
        )}
      </div>
    </Card>
  );
}
