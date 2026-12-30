import type { CheckError, IncidentType } from '../generated/prisma/client.js';
import { groupErrorLines, splitLines } from './log-groups.js';
import { redact } from './redact.js';

export type Evidence = { id: string; text: string };

export type IncidentFacts = {
  monitorName: string;
  type: IncidentType;
  startedAt: Date;
  normalMs: number | null;
  peakMs: number | null;
  failures: { reason: CheckError; count: number }[];
  releases: { version: string; releasedAt: Date; note: string }[];
  /** Already redacted. Null when the user gave no logs. */
  logs: string | null;
  otherMonitors: { total: number; inTrouble: string[] };
};

const MAX_LOG_GROUPS = 5;
const failureWords: Record<CheckError, string> = {
  TIMEOUT: 'no reply in time',
  DNS: 'host name not found',
  CONNECTION: 'connection failed',
  TLS: 'certificate problem',
  WRONG_STATUS: 'wrong status code',
  BLOCKED_URL: 'private address',
};

/** Turns the facts into short numbered lines. Every count and percentage the user sees is worked out here. */
export function buildEvidence(facts: IncidentFacts): Evidence[] {
  const lines = [
    describeStart(facts),
    ...facts.failures.map(({ reason, count }) => `${count} failed checks: ${failureWords[reason]}.`),
    ...describeReleases(facts),
    ...describeLogs(facts.logs),
    ...describeOthers(facts),
  ];
  return lines.map((text, i) => ({ id: `E${i + 1}`, text }));
}

function describeStart({ monitorName, type, startedAt, normalMs, peakMs }: IncidentFacts): string {
  const time = `${startedAt.toISOString().slice(11, 16)} UTC`;
  if (type === 'DOWN') return `${monitorName} stopped working at ${time}.`;
  return `${monitorName} began slowing at ${time}. It usually takes ${normalMs} ms and reached ${peakMs} ms.`;
}

function describeReleases({ releases, startedAt }: IncidentFacts): string[] {
  if (releases.length === 0) return ['No release was recorded in the 24 hours before the trouble began.'];
  return releases.map(({ version, releasedAt, note }) => {
    const minutes = Math.round((startedAt.getTime() - releasedAt.getTime()) / 60_000);
    const when = minutes >= 0 ? `${inWords(minutes)} before` : `${inWords(-minutes)} after`;
    return `Release ${redact(version)} came out ${when} the trouble began.${note ? ` Its note: "${redact(note)}"` : ''}`;
  });
}

function describeLogs(logs: string | null): string[] {
  if (logs === null) return ['No logs were given.'];
  const total = splitLines(logs).length;
  const groups = groupErrorLines(logs).slice(0, MAX_LOG_GROUPS);
  if (groups.length === 0) return [`None of the ${total} log lines looks like an error.`];
  return groups.map(({ example, count }) => {
    const percent = Math.round((count / total) * 100);
    return `${count} of ${total} log lines (${percent}%) say: "${example}"`;
  });
}

function describeOthers({ otherMonitors: { total, inTrouble } }: IncidentFacts): string[] {
  if (total === 0) return [];
  if (inTrouble.length === 0) return [`None of the ${total} other monitors had trouble at the same time.`];
  return [`${inTrouble.length} of the ${total} other monitors had trouble at the same time: ${inTrouble.join(', ')}.`];
}

function inWords(minutes: number): string {
  if (minutes < 90) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  return `${Math.round(minutes / 60)} hours`;
}
