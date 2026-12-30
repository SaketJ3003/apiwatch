import type { FormEvent, ReactNode } from 'react';
import type { MonitorInput } from '../lib/monitors';
import { TestNow } from './TestNow';
import { Card, ErrorText, Field } from './ui';

export const newMonitor: MonitorInput = {
  name: '',
  url: '',
  method: 'GET',
  expectedStatus: 200,
  intervalSeconds: 60,
  timeoutMs: 10_000,
  limitMs: 1000,
  isPublic: false,
};

const intervals = [
  [60, 'Every minute'],
  [300, 'Every 5 minutes'],
  [900, 'Every 15 minutes'],
  [3600, 'Every hour'],
  [86_400, 'Once a day'],
] as const;

const selectStyle = 'mt-1.5 block min-h-11 w-full rounded-button border border-line bg-card px-3';

/** Turns the form's text values into the shape the API expects. */
export function readMonitorForm(form: HTMLFormElement): MonitorInput {
  const data = new FormData(form);
  return {
    name: String(data.get('name')),
    url: String(data.get('url')),
    method: data.get('method') === 'HEAD' ? 'HEAD' : 'GET',
    expectedStatus: Number(data.get('expectedStatus')),
    intervalSeconds: Number(data.get('intervalSeconds')),
    timeoutMs: Number(data.get('timeoutSeconds')) * 1000,
    limitMs: Number(data.get('limitMs')),
    isPublic: data.get('isPublic') === 'on',
  };
}

type Props = { start: MonitorInput; error: Error | null; onSave: (input: MonitorInput) => void; children: ReactNode };

/** The fields for adding or editing a monitor. The page that uses it passes the buttons as children. */
export function MonitorForm({ start, error, onSave, children }: Props) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave(readMonitorForm(event.currentTarget));
  }

  // A demo monitor can have an interval that is not in the list. Keep it as a choice.
  const knownInterval = intervals.some(([seconds]) => seconds === start.intervalSeconds);

  return (
    <Card>
      <form onSubmit={handleSubmit} className="flex max-w-160 flex-col gap-5">
        <Field id="name" name="name" label="Name" defaultValue={start.name} placeholder="Payments API" required maxLength={80} />
        <Field
          id="url"
          name="url"
          type="url"
          label="URL to check"
          defaultValue={start.url}
          placeholder="https://api.example.com/health"
          required
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="method" className="font-medium">
              Method
            </label>
            <select id="method" name="method" defaultValue={start.method} className={selectStyle}>
              <option value="GET">GET</option>
              <option value="HEAD">HEAD (no response body)</option>
            </select>
          </div>
          <div>
            <label htmlFor="intervalSeconds" className="font-medium">
              How often
            </label>
            <select id="intervalSeconds" name="intervalSeconds" defaultValue={start.intervalSeconds} className={selectStyle}>
              {!knownInterval && <option value={start.intervalSeconds}>Every {start.intervalSeconds} seconds</option>}
              {intervals.map(([seconds, label]) => (
                <option key={seconds} value={seconds}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <Field
            id="expectedStatus"
            name="expectedStatus"
            type="number"
            label="Expected status code"
            hint="Any other code counts as a failure"
            defaultValue={start.expectedStatus}
            min={100}
            max={599}
            required
          />
          <Field
            id="timeoutSeconds"
            name="timeoutSeconds"
            type="number"
            label="Give up after (seconds)"
            defaultValue={start.timeoutMs / 1000}
            min={1}
            max={30}
            required
          />
          <Field
            id="limitMs"
            name="limitMs"
            type="number"
            label="Your limit (ms)"
            hint="The slowest response time you accept"
            defaultValue={start.limitMs}
            min={1}
            max={30_000}
            required
          />
        </div>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="isPublic" defaultChecked={start.isPublic} className="size-5 accent-primary" />
          <span>
            <span className="font-medium">Show on my public status page</span>
            <span className="block text-sm text-quiet">Visitors see the name and status, never the URL</span>
          </span>
        </label>
        <ErrorText error={error} />
        <div className="flex flex-wrap gap-3">
          {children}
          <TestNow />
        </div>
      </form>
    </Card>
  );
}
