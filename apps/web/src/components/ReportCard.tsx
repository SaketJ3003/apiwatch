import { useState } from 'react';
import { useWriteReport } from '../lib/ai';
import { Button, Card, ErrorText } from './ui';

export function ReportCard({ incidentId }: { incidentId: string }) {
  const report = useWriteReport(incidentId);
  const [text, setText] = useState('');
  const [isCopied, setCopied] = useState(false);

  function change(newText: string) {
    setText(newText);
    setCopied(false);
  }

  return (
    <Card>
      <h2 className="text-[19px] font-semibold tracking-[-0.02em]">Incident report</h2>
      <p className="mt-1 mb-4 text-quiet">A first draft with the timeline and the cause. Edit it, then copy it to where you need it.</p>
      <ErrorText error={report.error} />
      {text && (
        <textarea
          aria-label="Report draft"
          value={text}
          onChange={(event) => change(event.target.value)}
          rows={14}
          className="mb-3 block w-full rounded-button border border-line bg-card px-3.5 py-2.5 font-mono text-sm"
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        {text ? (
          <Button onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}>Copy report</Button>
        ) : (
          <Button disabled={report.isPending} onClick={() => report.mutate(undefined, { onSuccess: (draft) => change(draft.text) })}>
            Write a draft
          </Button>
        )}
        <span role="status" className="text-quiet">
          {isCopied && 'Copied'}
        </span>
      </div>
    </Card>
  );
}
