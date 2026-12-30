import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { chartTop, type Dot, toLines, toPath } from '../lib/chart';
import { clock, day, dayAndTime } from '../lib/format';
import type { ChartPoint } from '../lib/monitors';

type Props = {
  points: ChartPoint[];
  from: number;
  to: number;
  normalMs: number | null;
  limitMs: number;
  color: string;
  /** What the chart shows, for people who can't see it. */
  label: string;
};

const HEIGHT = 240;
const TOP = 24; // room for the limit's label
const BOTTOM = 26; // room for the times
const RIGHT = 56; // room for the word "normal"

/** Response times over a period, drawn as plain SVG. Positions come from lib/chart.ts. */
export function ResponseChart({ points, from, to, normalMs, limitMs, color, label }: Props) {
  const [boxRef, boxWidth] = useWidth();
  const [hovered, setHovered] = useState<Dot | null>(null);

  const width = Math.max(100, boxWidth - RIGHT);
  const height = HEIGHT - TOP - BOTTOM;
  const { top, showLimit } = chartTop(points, normalMs, limitMs);
  const toY = (ms: number) => height - (ms / top) * height;
  const lines = toLines(points, from, to, top, { width, height });
  const last = lines.at(-1)?.at(-1);
  const failures = points.filter((point) => point.failed > 0);
  const timeLabel = to - from > 2 * 24 * 60 * 60_000 ? day : clock;

  function handleMove(event: PointerEvent<SVGSVGElement>) {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const nearest = lines.flat().sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    setHovered(nearest ?? null);
  }

  return (
    <div ref={boxRef}>
      <svg
        role="img"
        aria-label={label}
        width="100%"
        height={HEIGHT}
        className="block text-[13px]"
        onPointerMove={handleMove}
        onPointerLeave={() => setHovered(null)}
      >
        <text y="13" fill="var(--quiet)">
          {showLimit ? 'Your limit' : 'Your limit is above this chart'}, {limitMs} ms
        </text>
        <g transform={`translate(0 ${TOP})`}>
          {showLimit && <path d={`M0 ${toY(limitMs)}H${width}`} stroke="var(--quiet)" strokeDasharray="3 6" />}

          {normalMs !== null && (
            <>
              <rect y={toY(normalMs) - 10} width={width} height="20" rx="8" fill="var(--band)" />
              <text x={width + 8} y={toY(normalMs) + 4} fill="var(--quiet)">
                normal
              </text>
            </>
          )}

          {lines.map((line) => {
            const [first, end] = [line[0], line.at(-1)];
            if (!first || !end) return null;
            return (
              <g key={first.x}>
                <path d={`${toPath(line)}L${end.x} ${height}L${first.x} ${height}Z`} fill={color} fillOpacity="0.13" />
                <path
                  d={toPath(line)}
                  fill="none"
                  stroke={color}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

          {failures.map((point) => (
            <rect
              key={point.time}
              x={((Date.parse(point.time) - from) / (to - from)) * width - 1.5}
              y={height - 14}
              width="4"
              height="14"
              rx="2"
              fill="var(--color-down-mark)"
            />
          ))}

          {last && !hovered && <circle cx={last.x} cy={last.y} r="7" fill={color} stroke="var(--card)" strokeWidth="3.5" />}
          {hovered && (
            <>
              <path d={`M${hovered.x} 0V${height}`} stroke="var(--quiet)" />
              <circle cx={hovered.x} cy={hovered.y} r="6" fill={color} stroke="var(--card)" strokeWidth="3" />
            </>
          )}
        </g>

        <g fill="var(--quiet)">
          <text y={HEIGHT - 4}>{timeLabel(from)}</text>
          <text x={width / 2} y={HEIGHT - 4} textAnchor="middle">
            {timeLabel((from + to) / 2)}
          </text>
          <text x={width} y={HEIGHT - 4} textAnchor="end">
            {timeLabel(to)}
          </text>
        </g>
      </svg>
      <p className="min-h-5 text-sm text-quiet" aria-hidden="true">
        {hovered && `${dayAndTime(hovered.point.time)}: ${hovered.point.medianMs} ms`}
        {!hovered && failures.length > 0 && 'Red marks show failed checks'}
      </p>
    </div>
  );
}

/** Measures the element's width and updates it when the window changes size. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}
