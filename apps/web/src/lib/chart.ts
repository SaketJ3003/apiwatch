import type { ChartPoint } from './monitors';

export type Size = { width: number; height: number };
export type Dot = { x: number; y: number; point: ChartPoint };

/** The highest value the chart must show: the data, the normal range and, when it is close enough, the limit. */
export function chartTop(points: ChartPoint[], normalMs: number | null, limitMs: number): { top: number; showLimit: boolean } {
  const highest = Math.max(normalMs ?? 0, ...points.map((point) => point.medianMs ?? 0));
  // A far-away limit would squash the line flat, so then the chart leaves it out and says so.
  const showLimit = highest === 0 || limitMs <= highest * 5;
  return { top: Math.max(highest * 1.15, showLimit ? limitMs : 0), showLimit };
}

/**
 * Turns points into positions. It starts a new line after a part with no successful checks,
 * so a gap in the data shows as a gap in the chart.
 */
export function toLines(points: ChartPoint[], from: number, to: number, top: number, size: Size): Dot[][] {
  const lines: Dot[][] = [[]];
  for (const point of points) {
    if (point.medianMs === null) {
      lines.push([]);
      continue;
    }
    const x = ((Date.parse(point.time) - from) / (to - from)) * size.width;
    const y = size.height - (point.medianMs / top) * size.height;
    lines.at(-1)?.push({ x: Math.max(0, Math.min(size.width, x)), y, point });
  }
  return lines.filter((line) => line.length > 0);
}

export const toPath = (dots: { x: number; y: number }[]) =>
  dots.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
