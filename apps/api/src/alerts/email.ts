import type { AlertType, IncidentType } from '../generated/prisma/client.js';

type EmailFacts = {
  type: AlertType;
  monitorName: string;
  link: string;
  incident: { type: IncidentType; startedAt: Date; resolvedAt: Date | null; normalMs: number | null; peakMs: number | null };
};

/** Writes the subject and text of an alert email. */
export function writeEmail({ type, monitorName, link, incident }: EmailFacts): { subject: string; text: string } {
  const began = `It began at ${formatTime(incident.startedAt)}.`;
  const more = `See the details: ${link}`;

  if (type === 'DOWN') {
    return {
      subject: `${monitorName} is down`,
      text: `${monitorName} failed several checks in a row.\n${began}\n\n${more}\n`,
    };
  }
  if (type === 'SLOW') {
    return {
      subject: `${monitorName} is slowing down`,
      text: `${monitorName} still works, but it now takes up to ${incident.peakMs} ms. It usually takes ${incident.normalMs} ms.\n${began}\n\n${more}\n`,
    };
  }
  const minutes = Math.max(1, Math.round((Number(incident.resolvedAt) - Number(incident.startedAt)) / 60_000));
  return {
    subject: `${monitorName} has recovered`,
    text: `${monitorName} was ${incident.type === 'DOWN' ? 'down' : 'slow'} for about ${minutes} min.\n${began}\n\n${more}\n`,
  };
}

/** Emails can't know the reader's time zone, so they use UTC and say so. */
function formatTime(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}
