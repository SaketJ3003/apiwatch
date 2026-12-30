import type { Check } from './detect.js';
import { fitLine } from './math.js';
import { rules } from './rules.js';

/**
 * Minutes until the response time passes the limit, or null when we can't honestly say.
 * Call it only for an API that is slow. `checks` are successful checks, newest first.
 */
export function forecastMinutes(checks: Check[], limitMs: number): number | null {
  const { checks: needed, minimumRSquared, maximumMinutes } = rules.forecast;
  const newest = checks[0];
  if (!newest || checks.length < needed) return null;

  const minutesAgo = (check: Check) => (newest.checkedAt.getTime() - check.checkedAt.getTime()) / 60_000;
  const line = fitLine(checks.slice(0, needed).map((check) => ({ x: -minutesAgo(check), y: check.responseMs ?? 0 })));
  if (!line || line.slope <= 0 || line.rSquared < minimumRSquared) return null;

  // The newest check is at x = 0, so the line's height there is the intercept.
  const minutes = (limitMs - line.intercept) / line.slope;
  return minutes > 0 && minutes < maximumMinutes ? Math.max(1, Math.round(minutes)) : null;
}
