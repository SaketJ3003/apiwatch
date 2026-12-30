import { describe, expect, it } from 'vitest';
import { chartTop, toLines, toPath } from './chart';
import { duration } from './format';
import type { ChartPoint, MonitorState } from './monitors';
import { headline, mostUrgent } from './states';

const withStates = (...states: MonitorState[]) => states.map((state) => ({ state }));

describe('headline', () => {
  it.each([
    [['DOWN', 'SLOW', 'HEALTHY'], 'Two APIs need attention'],
    [['SLOW', 'HEALTHY'], 'One API needs attention'],
    [['HEALTHY', 'PAUSED', 'PENDING'], 'All APIs are healthy'],
    [['PENDING'], 'Waiting for the first checks'],
    [['PAUSED', 'PAUSED'], 'All monitors are paused'],
  ] as [MonitorState[], string][])('describes %s', (states, sentence) => {
    expect(headline(withStates(...states))).toBe(sentence);
  });
});

it('shows the worst monitor first', () => {
  expect(mostUrgent(withStates('HEALTHY', 'SLOW', 'DOWN'))?.state).toBe('DOWN');
});

it('writes durations in plain words', () => {
  expect([12_000, 7 * 60_000, 125 * 60_000, 72 * 3_600_000].map(duration)).toEqual(['12 sec', '7 min', '2 h 5 min', '3 days']);
});

describe('chart', () => {
  const point = (minute: number, medianMs: number | null): ChartPoint => ({
    time: new Date(minute * 60_000).toISOString(),
    medianMs,
    total: 1,
    failed: medianMs === null ? 1 : 0,
  });

  it('turns points into a path, with a gap where checks failed', () => {
    const points = [point(0, 100), point(1, 200), point(2, null), point(3, 100), point(4, 100)];
    const lines = toLines(points, 0, 4 * 60_000, 200, { width: 400, height: 100 });
    expect(lines.map(toPath)).toEqual(['M0.0 50.0L100.0 0.0', 'M300.0 50.0L400.0 50.0']);
  });

  it('leaves out a limit that is far above the data', () => {
    expect(chartTop([point(0, 200)], 200, 800)).toEqual({ top: 800, showLimit: true });
    expect(chartTop([point(0, 50)], 50, 1000).showLimit).toBe(false);
  });
});
