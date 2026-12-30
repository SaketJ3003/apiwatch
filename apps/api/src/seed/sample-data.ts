import type { Prisma } from '../generated/prisma/client.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
export const SAMPLE_DAYS = 7;

/** The usual times match the demo API, so new checks continue the sample history smoothly. */
export const sampleMonitors = [
  { name: 'Orders API', path: '/orders', usualMs: 180 },
  { name: 'Payments API', path: '/payments', usualMs: 200, isControlled: true },
  { name: 'Login API', path: '/login', usualMs: 135 },
  { name: 'Search API', path: '/search', usualMs: 205 },
  { name: 'Email API', path: '/email', usualMs: 90 },
  { name: 'Product images', path: '/images', usualMs: 60 },
];

/** Trouble in the past, so the demo has incidents to look at. */
export const sampleIncidents = [
  { monitor: 'Orders API', type: 'DOWN' as const, daysAgo: 2, minutes: 7 },
  { monitor: 'Search API', type: 'SLOW' as const, daysAgo: 4, minutes: 45 },
];

/** Random-looking numbers from -1 to 1 that are the same on every run. */
function makeNoise(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 16_807) % 2_147_483_647;
    return (value / 2_147_483_647) * 2 - 1;
  };
}

export const incidentStart = (now: number, daysAgo: number) => new Date(now - daysAgo * DAY);

/** One check a minute for the past 7 days, ending now. */
export function sampleResults(
  monitorId: string,
  monitor: (typeof sampleMonitors)[number],
  now: number,
): Prisma.CheckResultCreateManyInput[] {
  const noise = makeNoise(monitor.usualMs);
  const incident = sampleIncidents.find((item) => item.monitor === monitor.name);
  const startsAt = incident ? incidentStart(now, incident.daysAgo).getTime() : Infinity;
  const minutes = SAMPLE_DAYS * 24 * 60;

  return Array.from({ length: minutes }, (_, i) => {
    const checkedAt = new Date(now - (minutes - i) * MINUTE);
    const minutesIn = (checkedAt.getTime() - startsAt) / MINUTE;
    const isInIncident = incident !== undefined && minutesIn >= 0 && minutesIn < incident.minutes;
    const base = { monitorId, scheduledFor: checkedAt, checkedAt };

    if (isInIncident && incident.type === 'DOWN') return { ...base, ok: false, errorType: 'TIMEOUT' };
    // A slow incident climbs to about 3 times the usual speed.
    const times = isInIncident ? 1.2 + (1.8 * minutesIn) / incident.minutes : 1;
    const responseMs = Math.round(monitor.usualMs * times * (1 + noise() * 0.05));
    return { ...base, ok: true, statusCode: 200, responseMs };
  });
}
