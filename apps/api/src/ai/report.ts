import type { AiSuggestion, Incident, IncidentEvent } from '../generated/prisma/client.js';

type ReportFacts = Incident & {
  monitor: { name: string };
  events: IncidentEvent[];
  suggestions: AiSuggestion[];
};

const time = (date: Date) => `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;

/** Writes a first draft from saved facts. No AI writes here, so it can't add anything that did not happen. */
export function writeReport(incident: ReportFacts): string {
  const { monitor, type, startedAt, resolvedAt, normalMs, peakMs, events, suggestions } = incident;
  const minutes = resolvedAt ? Math.max(1, Math.round((resolvedAt.getTime() - startedAt.getTime()) / 60_000)) : null;
  const problem = type === 'DOWN' ? 'was down' : 'was slow';
  const speed = type === 'SLOW' && normalMs && peakMs ? ` Responses took up to ${peakMs} ms, and usually take ${normalMs} ms.` : '';

  return [
    `# Incident report: ${monitor.name} ${problem}`,
    '## Summary',
    `${monitor.name} ${problem} from ${time(startedAt)}${minutes ? ` for about ${minutes} min` : ', and the incident is still open'}.${speed}`,
    '## Timeline',
    events.map((event) => `- ${time(event.happenedAt)}: ${event.message}`).join('\n'),
    '## Cause',
    describeCause(suggestions[0]),
    '## What we will change',
    '- (to fill in)',
  ].join('\n\n');
}

function describeCause(suggestion?: AiSuggestion): string {
  if (!suggestion?.cause || suggestion.verdict === 'WRONG') return '(to fill in)';
  return suggestion.verdict === 'RIGHT' ? suggestion.cause : `Suggested by AI, not confirmed: ${suggestion.cause}`;
}
