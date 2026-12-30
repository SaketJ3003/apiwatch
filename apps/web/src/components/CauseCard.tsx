import type { FormEvent } from 'react';
import { type Suggestion, useSetVerdict, useSuggestCause } from '../lib/ai';
import type { IncidentDetails } from '../lib/incidents';
import { Button, Card, ErrorText } from './ui';

/** The AI's suggestion, the evidence behind it, and a form to ask for one. */
export function CauseCard({ incident, canEdit }: { incident: IncidentDetails; canEdit: boolean }) {
  const suggestion = incident.suggestions[0];
  const canAsk = canEdit && incident.isAiAvailable;
  if (!suggestion && !canAsk) return null;

  return (
    <Card>
      <h2 className="text-quiet">Likely cause, suggested by AI</h2>
      {suggestion && <SuggestionView suggestion={suggestion} canEdit={canEdit} />}
      {canAsk && <AskForm incidentId={incident.id} isFirst={!suggestion} />}
    </Card>
  );
}

function SuggestionView({ suggestion, canEdit }: { suggestion: Suggestion; canEdit: boolean }) {
  const { cause, checkFirst, evidence } = suggestion;
  const used = evidence.filter((item) => item.used);
  const others = evidence.filter((item) => !item.used);

  return (
    <>
      <p className="mt-1 text-[23px] leading-tight font-semibold tracking-[-0.025em] break-words">
        {cause ?? 'Not enough evidence to name a cause'}
      </p>
      {!cause && <p className="mt-2 text-quiet">Error logs or a release time from around the start would help.</p>}
      {used.length > 0 && <EvidenceList title="Evidence it used" items={used} />}
      {checkFirst && (
        <div className="mt-5 rounded-button bg-selected px-4 py-3">
          <h3 className="font-semibold">Check first</h3>
          <p className="break-words">{checkFirst}</p>
        </div>
      )}
      {cause && canEdit && <VerdictButtons suggestion={suggestion} />}
      {others.length > 0 && <EvidenceList title={cause ? 'Other evidence it saw' : 'Evidence it saw'} items={others} />}
    </>
  );
}

function EvidenceList({ title, items }: { title: string; items: Suggestion['evidence'] }) {
  return (
    <>
      <h3 className="mt-5 font-semibold">{title}</h3>
      <ul className="mt-2 flex flex-col gap-2">
        {items.map(({ id, text }) => (
          <li key={id} className="flex gap-3">
            <span className="w-7 flex-none text-quiet">{id}</span>
            <span className="min-w-0 break-words">{text}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function VerdictButtons({ suggestion: { id, verdict } }: { suggestion: Suggestion }) {
  const setVerdict = useSetVerdict(id);
  const choices = [
    { value: 'RIGHT', label: 'This is the cause' },
    { value: 'WRONG', label: 'Not the cause' },
  ] as const;

  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      {choices.map(({ value, label }) => (
        <Button
          key={value}
          aria-pressed={verdict === value}
          disabled={setVerdict.isPending}
          onClick={() => setVerdict.mutate(verdict === value ? 'NONE' : value)} // a second press takes it back
          className="aria-pressed:border-ink aria-pressed:font-semibold"
        >
          {label}
        </Button>
      ))}
      <span role="status" className="text-quiet">
        {verdict !== 'NONE' && 'Saved'}
      </span>
      <ErrorText error={setVerdict.error} />
    </div>
  );
}

function AskForm({ incidentId, isFirst }: { incidentId: string; isFirst: boolean }) {
  const suggest = useSuggestCause(incidentId);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    suggest.mutate(String(new FormData(form).get('logs')), { onSuccess: () => form.reset() });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
      <div>
        <label htmlFor="logs" className="font-medium">
          Error logs from that time (optional)
        </label>
        <textarea
          id="logs"
          name="logs"
          maxLength={50_000}
          rows={4}
          aria-describedby="logs-hint"
          placeholder="ERROR database connection timeout"
          className="mt-1.5 block w-full rounded-button border border-line bg-card px-3.5 py-2.5 font-mono text-sm"
        />
        <p id="logs-hint" className="mt-1.5 text-sm text-quiet">
          We remove passwords, keys, emails and IP addresses that we recognise before saving. The AI provider, Groq, sees only
          the most common error lines.
        </p>
      </div>
      <ErrorText error={suggest.error} />
      <Button type="submit" kind={isFirst ? 'primary' : 'secondary'} className="self-start" disabled={suggest.isPending}>
        {suggest.isPending ? 'Asking the AI...' : isFirst ? 'Suggest a cause' : 'Ask again'}
      </Button>
    </form>
  );
}
