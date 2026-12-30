import { toPath } from '../lib/chart';
import type { Monitor } from '../lib/monitors';
import { states } from '../lib/states';
import { StateDot } from './StatePill';

type Props = { monitors: Monitor[]; selectedId: string; onSelect: (id: string) => void };

/** Every monitor, one per row. Choosing a row changes the chart and the status card. */
export function MonitorList({ monitors, selectedId, onSelect }: Props) {
  return (
    <section aria-label="Monitors" className="min-w-0 rounded-card bg-card p-3">
      {monitors.map((monitor) => (
        <button
          key={monitor.id}
          type="button"
          aria-pressed={monitor.id === selectedId}
          onClick={() => onSelect(monitor.id)}
          className="flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-button px-3 py-1.5 text-left transition-colors hover:bg-selected aria-pressed:bg-selected sm:gap-4 sm:px-4"
        >
          <StateDot state={monitor.state} />
          <span className="min-w-0 flex-3 truncate font-medium">{monitor.name}</span>
          <Trend monitor={monitor} />
          <span className="flex-none text-right font-medium sm:flex-2">
            {monitor.state === 'DOWN' ? 'No reply' : monitor.latestMs === null ? 'No data' : `${monitor.latestMs} ms`}
          </span>
          <span className="w-16 flex-none text-right text-quiet sm:w-auto sm:flex-2">{states[monitor.state].word}</span>
        </button>
      ))}
    </section>
  );
}

/** The small line in each row. Hidden on phones, where there is no room for it. */
function Trend({ monitor: { trend, state } }: { monitor: Monitor }) {
  const values = trend.filter((value) => value !== null);
  const top = Math.max(...values, 1) * 1.6;
  const dots = values.map((value, i) => ({ x: (i / Math.max(1, values.length - 1)) * 200, y: 34 - (value / top) * 32 }));
  return (
    <svg aria-hidden="true" viewBox="0 0 200 36" preserveAspectRatio="none" className="hidden h-8 min-w-0 flex-4 sm:block">
      <path d={toPath(dots)} fill="none" stroke={states[state].color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
