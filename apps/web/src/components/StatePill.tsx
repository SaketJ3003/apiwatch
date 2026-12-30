import type { MonitorState } from '../lib/monitors';
import { states } from '../lib/states';

export function StateDot({ state }: { state: MonitorState }) {
  return <span aria-hidden="true" className="size-2.5 flex-none rounded-full" style={{ background: states[state].color }} />;
}

export function StatePill({ state }: { state: MonitorState }) {
  return (
    <span className="flex items-center gap-2 rounded-full bg-selected px-3.5 py-1.5 font-medium">
      <StateDot state={state} />
      {states[state].word}
    </span>
  );
}
