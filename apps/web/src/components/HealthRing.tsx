import type { Monitor, MonitorState } from '../lib/monitors';
import { states } from '../lib/states';
import { Card } from './ui';

const RADIUS = 46;
const order: MonitorState[] = ['HEALTHY', 'SLOW', 'DOWN', 'PENDING', 'PAUSED'];

/** A ring with one piece for each monitor. */
export function HealthRing({ monitors }: { monitors: Monitor[] }) {
  const sorted = [...monitors].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
  const healthy = monitors.filter((monitor) => monitor.state === 'HEALTHY').length;
  const others = order
    .slice(1)
    .map((state) => ({ state, count: monitors.filter((monitor) => monitor.state === state).length }))
    .filter(({ count }) => count > 0)
    .map(({ state, count }) => `${count} ${states[state].word.toLowerCase()}`);
  const summary = others.length > 0 ? others.join(', ') : 'nothing needs attention';

  // pathLength lets us measure around the circle in "pieces" instead of pixels.
  const total = sorted.length;
  const gap = total === 1 ? 0 : 0.4;

  return (
    <Card className="flex items-center gap-5">
      <svg role="img" aria-label={`${healthy} of ${total} healthy, ${summary}`} width="112" height="112" className="flex-none">
        <g transform="rotate(-85 56 56)" fill="none" strokeWidth="13" strokeLinecap={total <= 8 ? 'round' : 'butt'}>
          {sorted.map((monitor, i) => (
            <circle
              key={monitor.id}
              cx="56"
              cy="56"
              r={RADIUS}
              pathLength={total}
              stroke={states[monitor.state].color}
              strokeDasharray={`${1 - gap} ${total - 1 + gap}`}
              strokeDashoffset={-i}
            />
          ))}
        </g>
        <text x="56" y="65" textAnchor="middle" fill="var(--ink)" fontSize="26" fontWeight="600">
          {healthy}/{total}
        </text>
      </svg>
      <div>
        <div className="text-[19px] font-semibold tracking-[-0.02em]">Healthy</div>
        <div className="text-quiet">{summary}</div>
      </div>
    </Card>
  );
}
