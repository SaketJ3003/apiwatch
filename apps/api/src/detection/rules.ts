// Every number that decides when an API is down or slow.
export const rules = {
  down: {
    failuresToOpen: 3,
    successesToClose: 2,
  },
  slow: {
    /** `recent` is the median of this many successful checks. */
    recentChecks: 10,
    openAtTimesNormal: 2,
    /** Also needed to open, so 10 ms becoming 25 ms is not an alert. */
    openAtExtraMs: 100,
    /** Lower than the opening number, so an incident does not flicker on and off. */
    closeAtTimesNormal: 1.5,
    /** Where the slowdown began: the first check in a row above this. */
    beganAtTimesNormal: 1.2,
  },
  normal: {
    days: 7,
    minimumChecks: 100,
  },
  forecast: {
    checks: 20,
    minimumRSquared: 0.6,
    maximumMinutes: 24 * 60,
  },
};
