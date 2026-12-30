import { median } from './math.js';
import { rules } from './rules.js';

export type Check = { ok: boolean; responseMs: number | null; checkedAt: Date };

export type Situation = {
  /** The latest checks, newest first. */
  checks: Check[];
  /** The usual response time, or null while we are still learning it. */
  normalMs: number | null;
  isDown: boolean;
  /** The open slow incident, if there is one, with the normal speed from when it opened. */
  slow: { normalMs: number } | null;
};

export type Decision = {
  state: 'PENDING' | 'HEALTHY' | 'SLOW' | 'DOWN';
  /** What to do with each kind of incident, or null for nothing. */
  down: 'OPEN' | 'CLOSE' | null;
  slow: 'OPEN' | 'CLOSE' | null;
  recentMs: number | null;
};

/** Decides what the latest checks mean. It only looks at its input, so it is easy to test. */
export function detect({ checks, normalMs, isDown, slow }: Situation): Decision {
  const { failuresToOpen, successesToClose } = rules.down;
  const lastAll = (count: number, ok: boolean) =>
    checks.length >= count && checks.slice(0, count).every((check) => check.ok === ok);

  let downChange: Decision['down'] = null;
  if (!isDown && lastAll(failuresToOpen, false)) downChange = 'OPEN';
  if (isDown && lastAll(successesToClose, true)) downChange = 'CLOSE';

  const recent = successfulTimes(checks).slice(0, rules.slow.recentChecks);
  const recentMs = recent.length === rules.slow.recentChecks ? median(recent) : null;

  // While a slow incident is open, compare with the normal speed from when it opened.
  // Checks made during incidents don't count towards "normal", so after a week none would be left.
  const compareWith = slow?.normalMs ?? normalMs;
  let slowChange: Decision['slow'] = null;
  // A failed check says nothing new about speed, so only a successful one can change this.
  if (checks[0]?.ok && recentMs !== null && compareWith !== null) {
    const isSlow =
      recentMs > compareWith * rules.slow.openAtTimesNormal && recentMs - compareWith > rules.slow.openAtExtraMs;
    if (!slow && isSlow) slowChange = 'OPEN';
    if (slow && recentMs < compareWith * rules.slow.closeAtTimesNormal) slowChange = 'CLOSE';
  }

  const downNow = downChange ? downChange === 'OPEN' : isDown;
  const slowNow = slowChange ? slowChange === 'OPEN' : slow !== null;
  const everWorked = checks.some((check) => check.ok);
  const state = downNow ? 'DOWN' : slowNow ? 'SLOW' : everWorked ? 'HEALTHY' : 'PENDING';
  return { state, down: downChange, slow: slowChange, recentMs };
}

/** Finds when the trouble began, which is earlier than when we became sure of it. */
export function findStart(type: 'DOWN' | 'SLOW', checks: Check[], normalMs: number): Date {
  const isPartOfIt = (check: Check) =>
    type === 'DOWN' ? !check.ok : (check.responseMs ?? 0) > normalMs * rules.slow.beganAtTimesNormal;
  const usable = type === 'DOWN' ? checks : checks.filter((check) => check.ok);

  let start = usable[0]?.checkedAt ?? new Date();
  for (const check of usable) {
    if (!isPartOfIt(check)) break;
    start = check.checkedAt;
  }
  return start;
}

function successfulTimes(checks: Check[]): number[] {
  return checks.flatMap((check) => (check.ok && check.responseMs !== null ? [check.responseMs] : []));
}
