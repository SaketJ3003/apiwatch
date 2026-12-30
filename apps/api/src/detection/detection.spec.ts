import { describe, expect, it } from 'vitest';
import { type Check, detect, findStart, type Situation } from './detect.js';
import { forecastMinutes } from './forecast.js';
import { fitLine, median } from './math.js';
import { uptimePercent } from './uptime.js';

const start = new Date('2026-01-01T12:00:00Z').getTime();

/** Turns times into checks one minute apart. Write them oldest first; "x" is a failure. */
function checks(...times: (number | 'x')[]): Check[] {
  return times
    .map((time, minute) => ({
      ok: time !== 'x',
      responseMs: time === 'x' ? null : time,
      checkedAt: new Date(start + minute * 60_000),
    }))
    .reverse();
}
const times = (count: number, ms: number) => Array<number>(count).fill(ms);
const decide = (list: Check[], change: Partial<Situation> = {}) =>
  detect({ checks: list, normalMs: 200, isDown: false, slow: null, ...change });

describe('down', () => {
  it('opens after 3 failures in a row, not 2', () => {
    expect(decide(checks(200, 'x', 'x'))).toMatchObject({ down: null, state: 'HEALTHY' });
    expect(decide(checks(200, 'x', 'x', 'x'))).toMatchObject({ down: 'OPEN', state: 'DOWN' });
  });

  it('does not open when a success breaks the row', () => {
    expect(decide(checks('x', 'x', 200, 'x', 'x')).down).toBeNull();
  });

  it('closes after 2 successes in a row, not 1', () => {
    expect(decide(checks('x', 'x', 'x', 200), { isDown: true })).toMatchObject({ down: null, state: 'DOWN' });
    expect(decide(checks('x', 'x', 'x', 200, 200), { isDown: true })).toMatchObject({ down: 'CLOSE', state: 'HEALTHY' });
  });

  it('does not open twice', () => {
    expect(decide(checks('x', 'x', 'x', 'x'), { isDown: true })).toMatchObject({ down: null, state: 'DOWN' });
  });
});

describe('slow', () => {
  it('opens above 2 times normal, not at exactly 2 times', () => {
    expect(decide(checks(...times(10, 400))).slow).toBeNull();
    expect(decide(checks(...times(10, 401)))).toMatchObject({ slow: 'OPEN', state: 'SLOW', recentMs: 401 });
  });

  it('ignores a big change that is only a few milliseconds', () => {
    expect(decide(checks(...times(10, 25)), { normalMs: 10 }).slow).toBeNull();
    expect(decide(checks(...times(10, 110)), { normalMs: 10 }).slow).toBeNull();
    expect(decide(checks(...times(10, 111)), { normalMs: 10 }).slow).toBe('OPEN');
  });

  it('ignores a few slow checks', () => {
    expect(decide(checks(...times(6, 200), ...times(4, 5000))).slow).toBeNull();
  });

  it('does not flicker between 1.5 and 2 times normal', () => {
    const between = checks(...times(10, 350));
    expect(decide(between)).toMatchObject({ slow: null, state: 'HEALTHY' });
    expect(decide(between, { slow: { normalMs: 200 } })).toMatchObject({ slow: null, state: 'SLOW' });
  });

  it('closes below 1.5 times normal, not at exactly 1.5 times', () => {
    const slow = { normalMs: 200 };
    expect(decide(checks(...times(10, 300)), { slow }).slow).toBeNull();
    expect(decide(checks(...times(10, 299)), { slow })).toMatchObject({ slow: 'CLOSE', state: 'HEALTHY' });
  });

  it('waits until it has learned the normal speed', () => {
    expect(decide(checks(...times(10, 9000)), { normalMs: null })).toMatchObject({ slow: null, state: 'HEALTHY' });
  });

  it('needs 10 successful checks for the recent speed', () => {
    expect(decide(checks(...times(9, 9000)))).toMatchObject({ slow: null, recentMs: null });
  });

  it('keeps using the normal speed from when the incident opened', () => {
    const change = { normalMs: null, slow: { normalMs: 200 } };
    expect(decide(checks(...times(10, 500)), change).state).toBe('SLOW');
    expect(decide(checks(...times(10, 210)), change).slow).toBe('CLOSE');
  });
});

describe('down and slow together', () => {
  const slow = { normalMs: 200 };

  it('shows down and keeps the slow incident open', () => {
    const decision = decide(checks(...times(10, 500), 'x', 'x', 'x'), { slow });
    expect(decision).toMatchObject({ down: 'OPEN', slow: null, state: 'DOWN' });
  });

  it('goes back to slow when it replies again but is still slow', () => {
    const decision = decide(checks(...times(10, 500), 'x', 'x', 'x', 500, 500), { slow, isDown: true });
    expect(decision).toMatchObject({ down: 'CLOSE', slow: null, state: 'SLOW' });
  });
});

describe('state of a new monitor', () => {
  it('is pending until a check succeeds', () => {
    expect(decide([], { normalMs: null }).state).toBe('PENDING');
    expect(decide(checks('x'), { normalMs: null }).state).toBe('PENDING');
    expect(decide(checks('x', 200), { normalMs: null }).state).toBe('HEALTHY');
  });
});

describe('findStart', () => {
  const minute = (value: number) => new Date(start + value * 60_000);

  it('finds the first failure in the row', () => {
    expect(findStart('DOWN', checks(200, 'x', 200, 'x', 'x', 'x'), 200)).toEqual(minute(3));
  });

  it('finds where a slow climb began, skipping failed checks', () => {
    expect(findStart('SLOW', checks(200, 210, 250, 300, 'x', 400, 500), 200)).toEqual(minute(2));
  });
});

describe('forecast', () => {
  const climb = (step: number, noise = 0) =>
    checks(...Array.from({ length: 20 }, (_, i) => 300 + i * step + (i % 2 ? noise : -noise)));

  it('says when a steady climb passes the limit', () => {
    // The newest check is 490 ms and rises 10 ms a minute, so 800 ms is 31 minutes away.
    expect(forecastMinutes(climb(10), 800)).toBe(31);
  });

  it.each([
    ['the time is falling', climb(-10), 800],
    ['the time is flat', climb(0), 800],
    ['the points are too scattered', climb(1, 200), 800],
    ['there are fewer than 20 checks', climb(10).slice(0, 19), 800],
    ['the limit is more than 24 hours away', climb(0.1), 800],
    ['the limit is already passed', climb(10), 400],
  ])('says nothing when %s', (_, list, limit) => {
    expect(forecastMinutes(list, limit)).toBeNull();
  });
});

describe('uptime', () => {
  it('matches the example in the spec', () => expect(uptimePercent(1433, 1440)).toBe(99.51));
  it('is unknown without checks', () => expect(uptimePercent(0, 0)).toBeNull());
  it('is 100 only without failures', () => {
    expect(uptimePercent(1440, 1440)).toBe(100);
    expect(uptimePercent(99_999, 100_000)).toBe(99.99);
  });
});

describe('math', () => {
  it('finds the median of odd and even lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
  it('fits a perfect line', () => {
    expect(fitLine([1, 2, 3].map((x) => ({ x, y: 2 * x + 5 })))).toEqual({ slope: 2, intercept: 5, rSquared: 1 });
  });
});
