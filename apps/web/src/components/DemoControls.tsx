import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { LIVE } from '../lib/monitors';
import { Button, Card } from './ui';

type Mode = 'ok' | 'slow' | 'down';

const buttons: { mode: Mode; label: string }[] = [
  { mode: 'slow', label: 'Make it slow' },
  { mode: 'down', label: 'Break it' },
  { mode: 'ok', label: 'Fix it' },
];
const explanations: Record<Mode, string> = {
  ok: 'The demo Payments API works normally. Slow it down or break it, and watch APIWatch notice.',
  slow: 'The Payments API is slow now. The warning takes about half a minute.',
  down: 'The Payments API is broken now. APIWatch needs 3 failed checks, about 15 seconds.',
};

/** Buttons that change the demo API. Only the demo account sees them. */
export function DemoControls() {
  const queryClient = useQueryClient();
  const { data, error } = useQuery({ queryKey: ['demo'], queryFn: () => api<{ mode: Mode }>('/demo'), ...LIVE });
  const change = useMutation({
    mutationFn: (mode: Mode) => api<{ mode: Mode }>(`/demo/${mode}`, { method: 'POST' }),
    onSuccess: (result) => queryClient.setQueryData(['demo'], result),
  });
  const problem = change.error ?? error;

  return (
    <Card className="flex flex-col justify-between gap-5">
      <div>
        <h2 className="text-[23px] leading-tight font-semibold tracking-[-0.025em]">Try it yourself</h2>
        <p role="status" className="mt-3 text-quiet">
          {problem ? problem.message : explanations[data?.mode ?? 'ok']}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        {buttons.map(({ mode, label }) => (
          <Button
            key={mode}
            kind={mode === 'ok' ? 'primary' : 'secondary'}
            className="flex-auto"
            disabled={change.isPending || data?.mode === mode}
            onClick={() => change.mutate(mode)}
          >
            {label}
          </Button>
        ))}
      </div>
    </Card>
  );
}
