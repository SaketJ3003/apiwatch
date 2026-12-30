import type { Monitor, MonitorState } from './monitors';

/** The word and colour for each state. The word is always shown, so colour is never the only sign. */
export const states: Record<MonitorState, { word: string; color: string }> = {
  HEALTHY: { word: 'Healthy', color: 'var(--healthy)' },
  SLOW: { word: 'Slowing', color: 'var(--color-slow)' },
  DOWN: { word: 'Down', color: 'var(--color-down-mark)' },
  PENDING: { word: 'Pending', color: 'var(--quiet)' },
  PAUSED: { word: 'Paused', color: 'var(--quiet)' },
};

const smallNumbers = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

/** The sentence at the top of the dashboard. */
export function headline(monitors: Pick<Monitor, 'state'>[]): string {
  const count = (state: MonitorState) => monitors.filter((monitor) => monitor.state === state).length;
  const trouble = count('DOWN') + count('SLOW');
  if (trouble === 1) return 'One API needs attention';
  if (trouble > 1) return `${smallNumbers[trouble] ?? trouble} APIs need attention`;
  if (count('PAUSED') === monitors.length) return 'All monitors are paused';
  if (count('HEALTHY') === 0) return 'Waiting for the first checks';
  return 'All APIs are healthy';
}

/** The monitor to show first: the worst one. */
export function mostUrgent<M extends Pick<Monitor, 'state'>>(monitors: M[]): M | undefined {
  const order: MonitorState[] = ['DOWN', 'SLOW', 'HEALTHY', 'PENDING', 'PAUSED'];
  return [...monitors].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state))[0];
}
