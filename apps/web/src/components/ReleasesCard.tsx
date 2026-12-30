import type { FormEvent } from 'react';
import { type Release, useAddRelease } from '../lib/ai';
import { dayAndTime } from '../lib/format';
import { Button, Card, ErrorText, Field } from './ui';

/** Releases are evidence: trouble often starts soon after one. */
export function ReleasesCard({ monitorId, releases, canEdit }: { monitorId: string; releases: Release[]; canEdit: boolean }) {
  const addRelease = useAddRelease(monitorId);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<'version' | 'releasedAt' | 'note', string>;
    // The browser gives the time in the viewer's time zone. The API wants UTC.
    const releasedAt = new Date(values.releasedAt).toISOString();
    addRelease.mutate({ ...values, releasedAt }, { onSuccess: () => form.reset() });
  }

  return (
    <Card>
      <h2 className="text-[19px] font-semibold tracking-[-0.02em]">Releases</h2>
      <p className="mt-1 text-quiet">Tell APIWatch when you release, so it can compare the time with any trouble.</p>
      <ul className="mt-3">
        {releases.map(({ id, version, releasedAt, note }) => (
          <li key={id} className="flex flex-wrap gap-x-4 py-1.5">
            <span className="font-medium break-all">{version}</span>
            <span className="text-quiet">{dayAndTime(releasedAt)}</span>
            <span className="min-w-0 break-words">{note}</span>
          </li>
        ))}
        {releases.length === 0 && <li className="text-quiet">None added yet.</li>}
      </ul>
      {canEdit && (
        <form onSubmit={handleSubmit} className="mt-4 grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_2fr_auto]">
          <Field id="version" name="version" label="Version" placeholder="v2.3" required maxLength={50} />
          <Field id="releasedAt" name="releasedAt" label="Released at" type="datetime-local" required />
          <Field id="note" name="note" label="What changed (optional)" maxLength={200} />
          <Button type="submit" disabled={addRelease.isPending}>
            Add release
          </Button>
          <div className="sm:col-span-full empty:hidden">
            <ErrorText error={addRelease.error} />
          </div>
        </form>
      )}
    </Card>
  );
}
