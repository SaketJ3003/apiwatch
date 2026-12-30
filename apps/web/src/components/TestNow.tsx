import { useMutation } from '@tanstack/react-query';
import { api } from '../lib/api';
import { type CheckOutcome, describeOutcome } from '../lib/checks';
import type { MonitorInput } from '../lib/monitors';
import { readMonitorForm } from './MonitorForm';
import { Button } from './ui';

/** Runs one check with the values in the form, before anything is saved. */
export function TestNow() {
  const test = useMutation({
    mutationFn: (input: MonitorInput) => api<CheckOutcome>('/monitors/test', { method: 'POST', body: input }),
  });

  return (
    <>
      <Button
        disabled={test.isPending}
        onClick={(event) => {
          const form = event.currentTarget.form;
          if (form?.reportValidity()) test.mutate(readMonitorForm(form));
        }}
      >
        {test.isPending ? 'Testing...' : 'Test now'}
      </Button>
      <p role="status" className="basis-full empty:hidden">
        {test.data && (
          <>
            <strong className="font-semibold">{test.data.ok ? 'It works. ' : 'It failed. '}</strong>
            {describeOutcome(test.data)}
          </>
        )}
        {test.error?.message}
      </p>
    </>
  );
}
